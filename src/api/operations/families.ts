import type { ControlClient } from "../control/client";
import type { Execution, RunDataset, RunResult } from "../control/executions";
import { ApiProblem } from "../problem";
import type { RestClient, Schema } from "../rest/client";
import type { Reply } from "../transport/transport";
import type { Publication, Publish } from "../workspace/catalog";
import type { WorkspaceClient } from "../workspace/client";
import type { EnvironmentChange, EnvironmentInputs, EnvironmentOperation } from "../workspace/environment";
import type { ProjectOperation, ProjectPlan, ProjectSource } from "../workspace/project";
import type { OperationFamily } from "./family";

// The kinds of long work the platform has, each as a family. A page whose
// work is none of these writes its own: the shape is all the tracker needs.

type Operation = Schema<"Operation">;

// An operation of /api/v1: what any request answered with 202 starts.
//
//   restOperation(rest, project, (key, name: string) =>
//     rest.call("createDatabase", { path: { project }, idempotencyKey: key, body: { name } }))
//
// After a lost reply it is looked for by its key, in the project's
// operations, and the request is not sent again.
export function restOperation<Args = void>(
  rest: RestClient,
  project: string,
  submit: (key: string, args: Args) => Promise<Reply<Operation>>,
): OperationFamily<Operation, Args> {
  const told = (reply: Reply<Operation>) => ({ handle: reply.data, retryAfterMs: reply.retryAfterMs });
  return {
    name: `operation:${project}`,
    submit: async (key, args) => told(await submit(key, args)),
    id: (operation) => operation.id,
    phase: (operation) => {
      if (operation.state === "pending" || operation.state === "running") return "running";
      // Replaced by a later operation on the same thing before it ran.
      if (operation.state === "superseded") return "cancelled";
      return operation.state;
    },
    status: async (id) => told(await rest.call("getOperation", { path: { project, operation: id } })),
    find: async (key) => {
      const page = await rest.call("listOperations", {
        path: { project },
        query: { idempotency_key: key, limit: 1 },
      });
      return page.data.items[0] ?? null;
    },
    cancel: (id) => rest.call("cancelOperation", { path: { project, operation: id } }),
    failure: (operation) => operation.error?.detail ?? operation.error?.title,
    // An operation can touch anything of its project.
    invalidate: (_, change) => change.under({ project }),
  };
}

type Statement = Schema<"Statement">;

// A statement on PostgreSQL. The server answers the same key with the same
// statement for ten minutes, so after a lost reply the request is sent
// again with its key: that is how this kind is asked about.
export function statementOperation(
  rest: RestClient,
  project: string,
): OperationFamily<Statement, Schema<"StatementRun">> {
  const run = async (key: string, body: Schema<"StatementRun">) =>
    (await rest.call("runStatement", { path: { project }, idempotencyKey: key, body })).data;
  return {
    name: `statement:${project}`,
    submit: async (key, body) => ({ handle: await run(key, body) }),
    id: (statement) => statement.id,
    phase: (statement) => (statement.state === "cancelling" ? "running" : statement.state),
    status: async (id) => {
      const reply = await rest.call("getStatement", { path: { project, statement: id } });
      return { handle: reply.data, retryAfterMs: reply.retryAfterMs };
    },
    find: run,
    cancel: (id) => rest.call("cancelStatement", { path: { project, statement: id } }),
    failure: (statement) => statement.error?.message,
  };
}

export type EnvironmentStart =
  | { start: "initialize" }
  | { start: "prepare"; expected: EnvironmentInputs }
  | { start: "manage"; expected: EnvironmentInputs; change: EnvironmentChange; offline: boolean };

// A change to the Python environment.
export function environmentOperation(
  workspace: WorkspaceClient,
): OperationFamily<EnvironmentOperation, EnvironmentStart> {
  const { environment } = workspace;
  return {
    name: "environment",
    submit: async (key, args) => {
      if (args.start === "initialize") return { handle: await environment.initialize(key) };
      if (args.start === "prepare") return { handle: await environment.prepare({ key, expected: args.expected }) };
      return {
        handle: await environment.manage({
          key,
          expected: args.expected,
          change: args.change,
          offline: args.offline,
        }),
      };
    },
    id: (operation) => operation.id,
    phase: (operation) => {
      if (operation.state === "ready") return "succeeded";
      if (operation.state === "failed" || operation.state === "cancelled") return operation.state;
      return "running";
    },
    status: async (id) => ({ handle: await environment.status(id) }),
    find: (key) => environment.find(key),
    cancel: (id) => environment.cancel(id),
    failure: (operation) => operation.error ?? undefined,
    invalidate: (_, change) =>
      Promise.all([change.workspace("environment"), change.workspace("notebooks"), change.workspace("project")]),
  };
}

// An apply of the project's definition, from a plan that was reviewed.
export function projectApply(
  workspace: WorkspaceClient,
  source: ProjectSource,
): OperationFamily<ProjectOperation, ProjectPlan> {
  const { apply } = workspace.project;
  return {
    name: "apply",
    submit: async (key, plan) => ({ handle: await apply.apply(source, { plan, key }) }),
    id: (operation) => operation.id,
    phase: (operation) =>
      operation.state === "succeeded" || operation.state === "failed" || operation.state === "cancelled"
        ? operation.state
        : "running",
    status: async (id) => ({ handle: await apply.status(source, id) }),
    find: (key) => apply.find(source, key),
    cancel: (id) => apply.cancel(source, id),
    failure: (operation) => operation.error ?? undefined,
    // An apply makes databases, branches, environments and bindings.
    invalidate: (_, change) => change.everything(),
  };
}

// A publication of an analytical version to the catalog. The daemon answers
// the same key and the same fields with the publication they made, before
// it looks at anything else, so after a lost reply the publish is sent
// again as it was.
//
// A publication that has failed keeps its state and gains an error, and
// does nothing more until it is resumed.
export function publication(workspace: WorkspaceClient): OperationFamily<Publication, Omit<Publish, "key">> {
  const { publication: commands } = workspace.catalog;
  const publish = (key: string, args: Omit<Publish, "key">) =>
    commands.publish({
      epoch_id: args.epoch_id,
      key,
      expected_preview: args.expected_preview,
      expected_source_revision: args.expected_source_revision,
      expected_binding_revision: args.expected_binding_revision,
    });
  return {
    name: "publication",
    submit: async (key, args) => ({ handle: await publish(key, args) }),
    id: (published) => published.id,
    phase: (published) => {
      if (published.error !== null) return "failed";
      if (published.state === "published") return "succeeded";
      // Unpublished while it was registering.
      if (published.state === "retired") return "cancelled";
      return "running";
    },
    status: async (id) => ({ handle: await commands.status(id) }),
    find: publish,
    failure: (published) => published.error ?? undefined,
    invalidate: (_, change) => change.workspace("catalog"),
  };
}

// A run of a governed project's code, as this console follows it.
export interface GovernedRun {
  readonly execution: Execution;
  // What it was started with. Not known of a run found in a list.
  readonly datasets: readonly RunDataset[];
  // What it printed and how it ended, once it has finished.
  readonly result: RunResult | null;
  // The server would not start it, or will not say how it is going.
  readonly refused: boolean;
}

export interface GovernedRunArgs {
  readonly source_revision: string;
  // A service to run as, or null for the person.
  readonly effective_principal: string | null;
  // The project's policy revision as the page last read it.
  readonly expected_policy: number;
  readonly datasets: readonly RunDataset[];
}

// The server stops a run that has not been polled for 30 seconds. Asking
// three times in that leaves room for one poll to be lost.
export const RUN_HEARTBEAT_MS = 10_000;

// A governed execution: admitted, then started, then kept alive by being
// asked about.
//
// The server refuses to answer about a run it has stopped, in the same
// words as any other refusal. So when a start or a poll is refused, the run
// is read as a record, which says whether it failed, was cancelled, or is
// only not ready yet.
//
// After a lost reply the admission is sent again as it was: the same key
// and fields answer with the run they admitted, and admit no other. If the
// first never arrived this admits it; a run that is admitted and not
// started does nothing.
export function governedExecution(
  control: ControlClient,
  deployment: string,
  newKey: () => string = () => crypto.randomUUID(),
): OperationFamily<GovernedRun, GovernedRunArgs> {
  const { executions, projects } = control;
  const refusal = (error: unknown) =>
    error instanceof ApiProblem && error.surface === "control" && error.status === 403;

  // Starts a run that has not been, or asks how one that has is going.
  async function step(run: GovernedRun): Promise<GovernedRun> {
    const { id } = run.execution;
    try {
      const runtime =
        run.execution.runtime_state === null
          ? await executions.start(deployment, id, run.datasets)
          : await executions.poll(deployment, id);
      return {
        execution: { ...run.execution, runtime_started: true, runtime_state: runtime.state },
        datasets: runtime.datasets,
        result: runtime.result,
        refused: false,
      };
    } catch (error) {
      if (!refusal(error)) throw error;
      return { ...run, execution: await executions.get(deployment, id), refused: true };
    }
  }

  const admit = (key: string, args: GovernedRunArgs) =>
    executions.admit(deployment, {
      source_revision: args.source_revision,
      effective_principal: args.effective_principal,
      expected_policy: args.expected_policy,
      key,
    });

  return {
    name: `execution:${deployment}`,
    async submit(key, args) {
      const run: GovernedRun = {
        execution: await admit(key, args),
        datasets: args.datasets,
        result: null,
        refused: false,
      };
      try {
        return { handle: await step(run) };
      } catch (error) {
        // It is admitted, and whether it started is not known. Starting it
        // again with the same datasets only asks, so the next poll does.
        if (error instanceof ApiProblem && error.status === 0) return { handle: run };
        throw error;
      }
    },
    id: (run) => run.execution.id,
    phase: ({ execution, result, refused }) => {
      // The run finished. Whether the code in it worked is its exit status.
      if (result !== null) return result.exit_code === 0 ? "succeeded" : "failed";
      if (execution.state === "cancelled") return "cancelled";
      if (execution.runtime_state === "failed") return "failed";
      // Refused, and not because it is still being prepared or is running
      // in a session that cannot ask about it: it was never started, or it
      // finished and its result can no longer be read.
      if (refused && (execution.runtime_state === null || execution.runtime_state === "finished")) return "failed";
      return "running";
    },
    status: async (_, last) => ({ handle: await step(last) }),
    find: async (key, args) => {
      const admitted = await admit(key, args);
      // What the key answers with is the run as it was when it was admitted.
      const execution = await executions.get(deployment, admitted.id);
      return { execution, datasets: args.datasets, result: null, refused: false };
    },
    // A stop is fenced by the policy as it is now, not as it was when the
    // run was admitted, and is a change of its own, with its own key.
    cancel: async (id) => {
      const project = await projects.get(deployment);
      return executions.stop(deployment, id, { expected_policy: project.policy_revision, key: newKey() });
    },
    failure: ({ execution, result }) => {
      if (result !== null) return `The code ended with exit status ${result.exit_code}.`;
      // The server gives no reason for any of these.
      if (execution.runtime_state === "failed") return "The run failed, or the server stopped it.";
      if (execution.runtime_state === "finished") return "The run finished, and its result can no longer be read.";
      return "The server refused to start the run.";
    },
    invalidate: (_, change) => change.control("executions", deployment),
    heartbeatMs: RUN_HEARTBEAT_MS,
  };
}
