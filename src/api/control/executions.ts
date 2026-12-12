import type { Transport } from "../transport/transport";
import { control } from "./command";
import type { Fence, Options } from "./command";

// A run of one source revision in the isolated runtime. It is admitted
// (the server checks the person may run it, and records that), then
// started, and from then on lives only as long as it is asked about: a run
// that is not polled for 30 seconds is stopped by the server.
//
// Two states say where it is. `state` is the permission: "admitted", or
// "cancelled", which is final. `runtime_state` is the work: null until it
// is started, then "preparing", "running", and "finished" or "failed",
// which are final. A run that failed or was cancelled is not started
// again: a new one is admitted, with a new key.

export interface Execution {
  id: string;
  deployment_id: string;
  // Who asked, and who it runs as: the same unless it runs as a service.
  actor_id: string;
  effective_principal_id: string;
  source_revision: string;
  // The policy revision it was admitted under. It is stopped when the
  // project's policy moves from this.
  policy_revision: number;
  state: "admitted" | "cancelled";
  runtime_started: boolean;
  runtime_state: null | "preparing" | "running" | "finished" | "failed";
}

// A table of the catalog a run may read, at one revision of its
// publication.
export interface RunDataset {
  publication: string;
  publication_revision: number;
  table: string;
}

export interface RunResult {
  // Of the person's code. A run can finish and the code have failed.
  exit_code: number;
  // At most 32 KiB: lines of JSON, each `{type, content}` where the type
  // is "stream", "execute_result", "display_data" or "error" and the
  // content is that Jupyter message's.
  output: string;
}

// What starting and polling answer with. A run that is preparing, has
// failed, was cancelled, or whose project's policy has moved is not
// answered about: the command is refused, and `get` says which it is.
export interface Runtime {
  id: string;
  state: "running" | "finished";
  // How long the run lives without being polled.
  lease_ms: number;
  datasets: RunDataset[];
  // Null while it runs.
  result: RunResult | null;
}

export interface Admit extends Fence {
  source_revision: string;
  // A service to run as, where the person has been granted that for this
  // revision. Null runs as the person.
  effective_principal: string | null;
}

const datasetsOf = (datasets: readonly RunDataset[]) =>
  datasets.map((dataset) => ({
    publication: dataset.publication,
    publication_revision: dataset.publication_revision,
    table: dataset.table,
  }));

export function executionCommands(transport: Transport) {
  return {
    // Needs the grant to execute. The same key and fields answer with the
    // run they admitted the first time, as it was then, and admit nothing
    // more: that is how a run is found again after a lost reply, since no
    // list says which key made which run.
    admit: (deployment: string, admit: Admit, options?: Options) =>
      control<Execution>(
        transport,
        {
          action: "admit_execution",
          deployment,
          source_revision: admit.source_revision,
          effective_principal: admit.effective_principal,
          expected_policy: admit.expected_policy,
          key: admit.key,
        },
        options,
      ),
    // The person's own runs, or everyone's for someone who may stop any.
    // In no order of time, and with no times.
    async list(deployment: string, options?: Options): Promise<Execution[]> {
      const reply = await control<{ executions: Execution[] }>(transport, { action: "executions", deployment }, options);
      return reply.executions;
    },
    get: (deployment: string, id: string, options?: Options) =>
      control<Execution>(transport, { action: "execution", deployment, id }, options),
    // Answers with the run as cancelled, whatever it was: stopping one that
    // has finished is not refused.
    stop: (deployment: string, id: string, fence: Fence, options?: Options) =>
      control<Execution>(
        transport,
        { action: "stop_execution", deployment, id, expected_policy: fence.expected_policy, key: fence.key },
        options,
      ),
    // Only the person who was admitted starts a run, and only in the
    // session it was admitted in. At most `LIMITS.governed.runDatasets`. Sent again with the
    // same datasets, it is a poll.
    start: (deployment: string, id: string, datasets: readonly RunDataset[], options?: Options) =>
      control<Runtime>(
        transport,
        { action: "runtime", deployment, command: { action: "start", id, datasets: datasetsOf(datasets) } },
        options,
      ),
    // Also what keeps the run alive, and the session with it.
    poll: (deployment: string, id: string, options?: Options) =>
      control<Runtime>(transport, { action: "runtime", deployment, command: { action: "poll", id } }, options),
  };
}
