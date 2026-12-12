import type { Transport } from "../transport/transport";
import { PROJECT_DEADLINE_MS, command } from "./command";
import type { Options } from "./command";

// The project's Python environment: what it declares, what is prepared, and
// the operations that change it.

// The two files that declare an environment, by their digests. A change is
// made against the pair it was reviewed with.
export interface EnvironmentInputs {
  manifest: string;
  lock: string;
}

export type EnvironmentChange =
  | { kind: "add"; requirement: string }
  | { kind: "remove"; package: string }
  | { kind: "sync" | "lock" }
  // `path` is a folder of the project. A stale `expected` is not refused
  // when the change is taken: it fails the operation later.
  | { kind: "adopt"; path: string; expected: EnvironmentInputs }
  // `path` is absolute.
  | { kind: "import_bundle" | "export_bundle"; path: string };

export interface PackageChange {
  package: string;
  before: string | null;
  after: string | null;
}

export type EnvironmentOperationState =
  | "queued"
  | "initializing"
  | "preparing"
  | "verifying"
  | "ready"
  | "failed"
  | "cancelled";

// Done at "ready", "failed" or "cancelled".
export interface EnvironmentOperation {
  id: string;
  key: string;
  kind: "initialize" | "prepare" | "manage";
  state: EnvironmentOperationState;
  inputs: EnvironmentInputs;
  generation: string | null;
  created_at_ms: number;
  error: string | null;
  // A cancel is asked for, and happens a little later.
  cancel_requested: boolean;
  workflow: { change: EnvironmentChange; offline: boolean } | null;
  result: {
    packages: Record<string, string>;
    changes: PackageChange[];
    network: string;
    adoption_required: boolean;
    bundle: string | null;
  } | null;
  published_inputs: EnvironmentInputs | null;
}

export interface PreparedEnvironment {
  id: string;
  inputs: EnvironmentInputs;
  python_version: string | null;
  packages: Record<string, string> | null;
  compatible: boolean;
}

export interface EnvironmentStatus {
  version: 1;
  inputs: EnvironmentInputs | null;
  active_generation: string | null;
  preparation_needed: boolean;
  python_version: string;
  target: string;
  declaration: {
    state: "absent" | "present" | "missing_lock" | "invalid";
    requirements: string[];
    inputs: EnvironmentInputs | null;
    error: string | null;
  };
  // Packages the platform needs at the versions given, which a change may
  // not move.
  protected_packages: Record<string, string>;
  environments: PreparedEnvironment[];
  // The 20 latest.
  operations: EnvironmentOperation[];
  package_mutation: boolean;
  // Where packages come from, and what kinds.
  index: string;
  supported_sources: string;
}

// Every command that starts an operation takes a key. Asked again with the
// same key and the same fields, it answers with the same operation; the
// same key with other fields is a conflict, and so is a new key while the
// project has an operation running.
export function environmentCommands(transport: Transport) {
  const run = <T>(body: object, options?: Options) =>
    command<T>(transport, { action: "environment", command: body }, options);
  const inputs = (expected: EnvironmentInputs) => ({ manifest: expected.manifest, lock: expected.lock });
  return {
    inspect: (options?: Options) => run<EnvironmentStatus>({ action: "inspect" }, options),
    // Declares an environment where the project has none.
    initialize: (key: string) => run<EnvironmentOperation>({ action: "initialize", template: "base", key }),
    // Builds the environment the declaration describes as it stands.
    prepare: (prepare: { key: string; expected: EnvironmentInputs }) =>
      run<EnvironmentOperation>({ action: "prepare", key: prepare.key, expected: inputs(prepare.expected) }),
    manage: (manage: { key: string; expected: EnvironmentInputs; change: EnvironmentChange; offline: boolean }) =>
      run<EnvironmentOperation>({
        action: "manage",
        key: manage.key,
        expected: inputs(manage.expected),
        change: manage.change,
        offline: manage.offline,
      }),
    // The operation a key started, or null when the daemon never took it.
    find: async (key: string, options?: Options): Promise<EnvironmentOperation | null> =>
      (await run<{ operation: EnvironmentOperation | null }>({ action: "find", key }, options)).operation,
    // The digests of an environment declared in a folder of the project, to
    // adopt it.
    declaration: (path: string, options?: Options) =>
      run<{ inputs: EnvironmentInputs }>({ action: "declaration", path }, options),
    status: (id: string, options?: Options) => run<EnvironmentOperation>({ action: "status", id }, options),
    // Asks for the cancel. The state follows on a later poll.
    cancel: (id: string) => run<EnvironmentOperation>({ action: "cancel", id }),
    // Removes the prepared environments nothing uses, and answers when it
    // is done, which the daemon is given two minutes for.
    collect: (options: Options = {}) =>
      run<{ collected: string[] }>(
        { action: "collect" },
        { signal: options.signal, deadlineMs: options.deadlineMs ?? PROJECT_DEADLINE_MS },
      ),
  };
}
