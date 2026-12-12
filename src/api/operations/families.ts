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
