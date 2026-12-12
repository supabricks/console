import type { Transport } from "../transport/transport";
import { command, post } from "./command";
import type { Options } from "./command";
import type { Target } from "./overview";

// Notebook files, the kernels that run them, and the analytical copy a
// kernel reads.
//
// The daemon refuses a command with a field it does not know, so every
// function here names the fields it sends and passes nothing else on.

// A notebook as nbformat 4 writes it. The API layer carries it and does not
// look inside; the editor has the full types.
export interface NotebookDocument {
  nbformat: number;
  nbformat_minor: number;
  metadata: Record<string, unknown>;
  cells: unknown[];
}

export interface NotebookFile {
  // Under the project's notebooks folder.
  path: string;
  document: NotebookDocument;
  // A digest of the file as it was read. Sent back with a save or a rename,
  // which is refused when the file has changed since.
  revision: string;
}

export interface NotebookSaved {
  path: string;
  revision: string;
}

export interface EnvironmentIdentity {
  id: string;
  inputs: { manifest: string; lock: string };
  contract: string;
  inventory: string;
}

export type KernelState =
  | "stopped"
  | "starting"
  | "ready"
  | "busy"
  | "interrupting"
  | "stopping"
  | "failed"
  | "lost"
  | "expired";

// What a kernel may use. Left out, the most the daemon allows.
export interface KernelLimits {
  // 10 s to 15 min.
  lifetime_ms?: number;
  // 10 s to 5 min.
  idle_ms?: number;
  // 64 MiB to 1 GiB.
  kernel_rss_bytes?: number;
}

// A kernel and what it is bound to. `generation` goes back with every
// command on it, and a command with a stale one is refused.
export interface NotebookContext {
  id: string;
  generation: number;
  daemon_generation: number;
  project_id: string;
  worktree: string;
  branch_id: string;
  epoch_id: string | null;
  catalog: boolean;
  environment: EnvironmentIdentity | null;
  environment_operation: string | null;
  environment_preparation_needed: boolean;
  prepared_environment_id: string | null;
  kernel_id: string | null;
  session_id: string | null;
  limits: Required<KernelLimits>;
  state: KernelState;
  error: string | null;
  expires_at_ms: number;
  epoch: Record<string, unknown> | null;
  protocol_version: number;
  execution_replayed: boolean;
}

export interface NotebookCreate {
  // Asking again with the same key and the same fields gives the same
  // kernel; the same key with other fields is a conflict.
  key: string;
  target: Target;
  catalog?: boolean;
  epoch?: string | null;
  environment?: string | null;
  limits?: KernelLimits;
}

// Which kernel, as it was last seen.
export interface KernelRef {
  id: string;
  generation: number;
}

export type NotebookRefreshState =
  | "preparing"
  | "exporting"
  | "cleaning"
  | "awaiting_publication"
  | "requested"
  | "files_complete"
  | "published"
  | "complete"
  | "failed"
  | "cancelled";

// A refresh of the analytical copy a notebook reads, started from the
// notebook: an export of the branch, then its publication as a version.
// It is done at "published", "failed" or "cancelled".
export interface NotebookRefresh {
  id: string;
  state: NotebookRefreshState;
  error: string | null;
  export: {
    id: string;
    project_id: string;
    source_id: string;
    child_id: string;
    limits: { max_bytes: number; timeout_ms: number };
    deadline_ms: number;
    state: "preparing" | "exporting" | "cleaning" | "complete" | "failed" | "cancelled";
    cancel_requested: boolean;
    outcome: unknown;
    cleanup_id: string | null;
  };
  publication: {
    ordinal: number;
    export_id: string;
    epoch_id: string;
    branch_id: string;
    source_revision: number;
    export_order: number;
    requested_at_ms: number;
    published_at_ms: number | null;
    state: "requested" | "files_complete" | "published" | "failed" | "cancelled";
    descriptor: unknown;
    error: string | null;
  } | null;
}

// What opens a kernel's channels: the two WebSocket subprotocols to offer.
// Good for one connection, within `expires_in_seconds`.
export interface NotebookTicket {
  protocol: string;
  authorization_protocol: string;
  expires_in_seconds: number;
}

const pick = (ref: KernelRef) => ({ id: ref.id, generation: ref.generation });
const pickTarget = (target: Target) => ({ branch: target.branch, revision: target.revision });

export function notebookCommands(transport: Transport) {
  // A file command through the workspace route, where a failure has the
  // daemon's code: a file that is not there is `not_found`, one that
  // changed is `conflict`.
  const files = <T>(body: object, options?: Options) =>
    command<T>(transport, { action: "notebook_files", command: body }, options);
  const kernel = (body: object, options?: Options) =>
    command<NotebookContext>(transport, { action: "notebook", command: body }, options);
  return {
    // The paths of the project's notebooks, in order.
    list: async (options?: Options): Promise<string[]> =>
      (await files<{ files: string[] }>({ action: "list" }, options)).files,
    get: (path: string, options?: Options) => files<NotebookFile>({ action: "get", path }, options),
    // A save goes to the route that takes a whole notebook: 8 MiB, where a
    // command is 60,000 bytes. `expected_revision` is null for a file that
    // must not exist yet.
    //
    // That route answers 409 to every failure, with a sentence and no code:
    // the file changed, the path is wrong, or the daemon was late. They
    // cannot be told apart, so after one the file is read again before
    // anything is said about it.
    save: async (file: {
      path: string;
      document: NotebookDocument;
      expected_revision: string | null;
    }): Promise<NotebookSaved> => {
      const saved = await post<NotebookSaved>(transport, "notebooks/contents", {
        action: "save",
        path: file.path,
        document: file.document,
        expected_revision: file.expected_revision,
      });
      return { path: saved.path, revision: saved.revision };
    },
    // Answers with the new path. The revision is the one that was sent: a
    // rename does not change the file.
    rename: (file: { path: string; destination: string; expected_revision: string }) =>
      files<NotebookSaved>({
        action: "rename",
        path: file.path,
        destination: file.destination,
        expected_revision: file.expected_revision,
      }),

    kernels: (options?: Options) =>
      command<NotebookContext[]>(transport, { action: "notebook", command: { action: "list" } }, options),
    kernelStatus: (ref: KernelRef, options?: Options) => kernel({ action: "status", ...pick(ref) }, options),
    createKernel: (create: NotebookCreate) =>
      kernel({
        action: "create",
        key: create.key,
        target: pickTarget(create.target),
        ...(create.catalog === undefined ? {} : { catalog: create.catalog }),
        ...(create.epoch === undefined ? {} : { epoch: create.epoch }),
        ...(create.environment === undefined ? {} : { environment: create.environment }),
        ...(create.limits === undefined ? {} : { limits: create.limits }),
      }),
    // Each takes a key. Asked again with the same one, it answers with the
    // kernel as it is and does nothing twice, also after the generation has
    // moved on.
    startKernel: (ref: KernelRef, key: string) => kernel({ action: "start", ...pick(ref), key }),
    restartKernel: (ref: KernelRef, key: string) => kernel({ action: "restart", ...pick(ref), key }),
    interruptKernel: (ref: KernelRef, key: string) => kernel({ action: "interrupt", ...pick(ref), key }),
    shutdownKernel: (ref: KernelRef, key: string) => kernel({ action: "shutdown", ...pick(ref), key }),
    // Moves a kernel to another prepared environment.
    adoptEnvironment: (ref: KernelRef, change: { key: string; environment: string }) =>
      kernel({ action: "adopt_environment", ...pick(ref), key: change.key, environment: change.environment }),
    // Refused, with a sentence and no code, for a kernel that is not ready
    // or not this console's.
    ticket: (ref: KernelRef) => post<NotebookTicket>(transport, "notebooks/ticket", pick(ref)),

    // One export runs at a time in the whole installation; a second is a
    // conflict.
    refresh: (start: { target: Target; key: string }) =>
      command<NotebookRefresh>(transport, {
        action: "notebook_refresh",
        target: pickTarget(start.target),
        key: start.key,
      }),
    refreshStatus: (id: string, options?: Options) =>
      command<NotebookRefresh>(transport, { action: "notebook_refresh_status", id }, options),
    cancelRefresh: (id: string) =>
      command<NotebookRefresh>(transport, { action: "notebook_cancel_refresh", id }),
  };
}
