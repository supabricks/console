import type { Transport } from "../transport/transport";
import type { Dataset, DatasetTarget } from "./catalog";
import { PROJECT_DEADLINE_MS, command } from "./command";
import type { Options } from "./command";
import type { DeploymentContext } from "./overview";

// The project as files: what its definition declares, the reviewed plan that
// applies it, and packages that carry it between installations. The types
// are the platform's source graph, deployment identity and plan, unchanged.
//
// The daemon refuses a command with a field it does not know, so every
// function here names the fields it sends.

// Which definition a command is about: the one this console was opened on,
// or one that was imported or created from it and is not open.
export type ProjectSource = { kind: "current" } | { kind: "imported" | "created"; id: string };

export const CURRENT: ProjectSource = { kind: "current" };

// A failure the daemon describes without failing the command.
export interface Diagnostic {
  code: "invalid_input" | "not_found" | "conflict" | "unavailable" | "sql_error" | "io_error";
  message: string;
  hint: string;
  retryable: boolean;
  exit_code: number;
}

// What a resource of the definition declares.
export type ResourceDeclaration = { depends_on: string[] } & (
  | { kind: "postgres_database"; lifecycle: string }
  | {
      kind: "catalog_dataset";
      requirement: string;
      expected_schema_sha256?: string;
      expected_content_sha256?: string;
      provenance?: DatasetTarget;
    }
  | { kind: "migration"; file: string; database: string; sequence: number }
  | { kind: "fixture"; file: string; database: string; schema: string; table: string; mapping: unknown }
  | { kind: "sql"; engine: "postgres" | "spark"; file: string; database: string }
  | { kind: "notebook"; file: string; environment: string; database: string }
);

export interface ProjectInspection {
  api_version: number;
  schema_version: number;
  preview: boolean;
  valid: boolean;
  execution_supported: boolean;
  definition: { id: string; name: string; format_version: number };
  source_sha256: string;
  // The target this inspection is for, of those the definition has.
  target: string;
  targets: Record<string, { mode: "development" | "production"; default: boolean }>;
  package: { version: string; include: string[]; notebook_outputs: string } | null;
  capabilities: string[];
  // The resources, in the order an apply takes them.
  order: string[];
  resources: Record<string, { declaration: ResourceDeclaration; dependencies: string[] }>;
  environments: Record<
    string,
    {
      pyproject: string;
      lock: string;
      pyproject_sha256: string;
      lock_sha256: string;
      // By platform: "linux-x86_64", "macos-arm64".
      bundles?: Record<
        string,
        { path: string; sha256: string; kernel_contract: string; wheels: number; status: string }
      >;
    }
  >;
  files: Record<string, { sha256: string; bytes: number }>;
  unresolved_bindings: { resource: string; kind: string }[];
  limitations: string[];
}

export type ResourceKind =
  | "environment"
  | "database"
  | "catalog_dataset"
  | "migration"
  | "fixture"
  | "postgres_query"
  | "spark_query"
  | "notebook";

export interface ProjectResource {
  kind: ResourceKind;
  origin: string;
  branch: string | null;
  file: string | null;
  database: string | null;
  environment: string | null;
  generation: string | null;
  // For a shared dataset, the Dataset it was bound to.
  receipt?: unknown;
}

export type StepAction =
  | "prepare_offline"
  | "create"
  | "adopt"
  | "retain"
  | "bind"
  | "update_binding"
  | "unresolved"
  | "unbind"
  | "transactional_migration"
  | "load_new_table"
  | "install";

export interface ProjectStep {
  logical: string;
  kind: ResourceKind;
  action: StepAction;
  branch: string | null;
  expected_revision: number | null;
  file: string | null;
  database: string | null;
  environment: string | null;
  // What the step would start from. Its shape is the step's kind's.
  initialization?: unknown;
}

// What a step of a shared dataset would start from, by its action.
export interface DatasetStep {
  requirement: string;
  selected: Dataset;
  previous: Dataset | null;
  schema_changed: boolean;
  content_changed: boolean;
}

export interface PlanOptions {
  // Branches that exist, to take over, by the logical name that takes each.
  adopt: Record<string, string>;
  // The publication each shared dataset reads.
  datasets?: Record<string, DatasetTarget>;
}

// What applying the definition would do. It is sent back whole to apply, so
// that what runs is what was reviewed: a plan with a field added, removed
// or changed is refused.
export interface ProjectPlan {
  api_version: number;
  digest: string;
  context: DeploymentContext;
  worktree: string;
  source_sha256: string;
  archive_sha256: string;
  content_sha256: string;
  installation: string | null;
  options: PlanOptions;
  previous: string | null;
  steps: ProjectStep[];
  retained: string[];
  dependency_closure?: Record<string, unknown>;
}

export type ProjectOperationState = "queued" | "preparing" | "activating" | "succeeded" | "failed" | "cancelled";

// An apply. Done at "succeeded", "failed" or "cancelled".
export interface ProjectOperation {
  api_version: number;
  id: string;
  key: string;
  plan: ProjectPlan;
  state: ProjectOperationState;
  next_step: number;
  // A cancel is asked for, and happens a little later.
  cancel_requested: boolean;
  resources: Record<string, ProjectResource>;
  error: string | null;
}

// What of the definition is installed.
export interface Installed {
  api_version: number;
  context: DeploymentContext;
  active_revision: string | null;
  resources: Record<string, ProjectResource>;
  preparation_needed: boolean;
  // Where each environment's files are, by "environment.<name>".
  environment_worktrees: Record<string, string>;
}

export interface ProjectView {
  // The latest apply, running or not.
  operation: ProjectOperation | null;
  worktree: string;
  inspection: ProjectInspection | null;
  source_error: Diagnostic | null;
  binding_error: Diagnostic | null;
  context: DeploymentContext | null;
  deployments: DeploymentContext[];
  installed_source_sha256: string | null;
  installed: Installed | null;
}

// A definition the installation knows.
export interface ProjectEntry {
  source: ProjectSource;
  name: string;
  definition_id: string;
  worktree: string;
}

export interface ProjectList {
  projects: ProjectEntry[];
  imports: ProjectEntry[];
}

export interface ProjectCreated {
  source: ProjectSource;
  // As the daemon wrote it, which may not be as it was typed.
  name: string;
  worktree: string;
  operation: ProjectOperation;
}

export interface PackageReport {
  api_version: number;
  package_format_version: number;
  verified: boolean;
  archive_sha256: string;
  content_sha256: string;
  inspection: ProjectInspection;
  exclusions: string[];
}

// A package the server holds for this console: one being uploaded, or one
// exported and waiting to be downloaded. A console has two at most, and one
// left alone for 15 minutes is dropped.
export interface PackageSlot {
  id: string;
  // The package's whole size.
  bytes: number;
  // The most bytes one part may carry.
  chunk_bytes: number;
}

// Another console for the project, or for one of its environments. While it
// starts, ask again; when it is ready, `url` is its launch link, on this
// machine.
export type Reopened =
  | { state: "starting" }
  | {
      state: "ready";
      url: string;
      project_id: string;
      worktree: string;
      api_version: number;
      launch_expires_in_seconds: number;
    };

// An installed resource's file, as it was applied.
export interface InstalledAsset {
  api_version: number;
  logical: string;
  revision: string;
  read_only: boolean;
  resource: ProjectResource;
  content: string;
}

export function projectCommands(transport: Transport) {
  const run = <T>(source: ProjectSource, body: object, options: Options = {}) =>
    command<T>(
      transport,
      {
        action: "project",
        source: source.kind === "current" ? { kind: "current" } : { kind: source.kind, id: source.id },
        command: body,
      },
      { signal: options.signal, deadlineMs: options.deadlineMs ?? PROJECT_DEADLINE_MS },
    );
  const apply = <T>(source: ProjectSource, body: object, options?: Options) =>
    run<T>(source, { action: "apply", command: body }, options);
  return {
    definition: {
      list: (options?: Options) => run<ProjectList>(CURRENT, { action: "list" }, options),
      // `id` is what makes the project one project: the same id and name
      // give the same answer, and a new `attempt` starts again after one
      // that failed. Both are UUIDs the caller makes.
      create: (project: { id: string; name: string; attempt: string }) =>
        run<ProjectCreated>(CURRENT, {
          action: "create",
          id: project.id,
          name: project.name,
          attempt: project.attempt,
        }),
      view: (source: ProjectSource, target: string | null, options?: Options) =>
        run<ProjectView>(source, { action: "view", target }, options),
      // Makes this installation's deployment of the definition. `name` is
      // the new project's, where it is not to be the definition's.
      bind: (source: ProjectSource, binding: { key: string; target: string | null; name?: string }) =>
        run<DeploymentContext>(source, {
          action: "bind",
          key: binding.key,
          target: binding.target,
          ...(binding.name === undefined ? {} : { name: binding.name }),
        }),
      // Takes a deployment that exists as this definition's.
      attach: (source: ProjectSource, deployment: string) =>
        run<DeploymentContext>(source, { action: "attach", deployment }),
      // `environment` is one of the keys of `environment_worktrees`, or
      // null for the project itself.
      reopen: (source: ProjectSource, environment: string | null) =>
        run<Reopened>(source, { action: "reopen", environment }),
    },
    apply: {
      plan: (source: ProjectSource, options: PlanOptions) =>
        apply<ProjectPlan>(source, { action: "plan", options }),
      // The same key with the same plan gives the same apply, also when it
      // has finished; with another plan it is a conflict, and so is a new
      // key while an apply runs.
      apply: (source: ProjectSource, reviewed: { plan: ProjectPlan; key: string }) =>
        apply<ProjectOperation>(source, { action: "apply", plan: reviewed.plan, key: reviewed.key }),
      // The apply a key started, or null when the daemon never took it.
      find: async (source: ProjectSource, key: string, options?: Options): Promise<ProjectOperation | null> =>
        (await apply<{ operation: ProjectOperation | null }>(source, { action: "find", key }, options))
          .operation,
      status: (source: ProjectSource, id: string, options?: Options) =>
        apply<ProjectOperation>(source, { action: "status", id }, options),
      // Asks for the cancel. The state follows on a later poll.
      cancel: (source: ProjectSource, id: string) => apply<ProjectOperation>(source, { action: "cancel", id }),
      installed: (source: ProjectSource, options?: Options) =>
        apply<Installed>(source, { action: "installed" }, options),
      asset: (source: ProjectSource, logical: string, options?: Options) =>
        apply<InstalledAsset>(source, { action: "asset", logical }, options),
      // Writes an installed resource back into the definition's files.
      draft: (source: ProjectSource, asset: { logical: string; path: string }) =>
        apply<{ api_version: number; path: string; draft: boolean; origin_revision: string; logical: string }>(
          source,
          { action: "draft", logical: asset.logical, path: asset.path },
        ),
      // Declares a shared dataset in the definition, or removes it with a
      // null requirement. Refused when the manifest has changed since. It
      // changes the files only: a plan and an apply make it so.
      datasetDraft: (
        source: ProjectSource,
        dataset: { logical: string; requirement: string | null; expected_manifest_sha256: string },
      ) =>
        apply<{ api_version: number; logical: string; manifest_sha256: string; applied: boolean }>(source, {
          action: "dataset_draft",
          logical: dataset.logical,
          requirement: dataset.requirement,
          expected_manifest_sha256: dataset.expected_manifest_sha256,
        }),
    },
    packages: {
      export: (source: ProjectSource, target: string | null) =>
        run<PackageSlot & { report: PackageReport }>(source, { action: "export", target }),
      // An exported package is read in parts, each as hexadecimal. `bytes`
      // is the whole package's size.
      download: (part: { id: string; offset: number }, options?: Options) =>
        run<{ hex: string; bytes: number }>(CURRENT, { action: "download", id: part.id, offset: part.offset }, options),
      // An upload: begin, a part at a time, then verify. A part's offset is
      // the bytes received so far, and any other is a conflict: a part
      // whose answer was lost is not sent again without asking.
      begin: (bytes: number) => run<PackageSlot>(CURRENT, { action: "begin", bytes }),
      chunk: (part: { id: string; offset: number; hex: string }) =>
        run<{ received: number }>(CURRENT, { action: "chunk", id: part.id, offset: part.offset, hex: part.hex }),
      verify: (upload: { id: string; target: string | null }) =>
        run<PackageReport>(CURRENT, { action: "verify", id: upload.id, target: upload.target }),
      // `destination` is a UUID the caller makes, and is what makes the
      // unpacked definition one definition: asked again, the same answer.
      unpack: (upload: { id: string; destination: string; target: string | null }) =>
        run<{ source: ProjectSource; worktree: string; report: PackageReport }>(CURRENT, {
          action: "unpack",
          id: upload.id,
          destination: upload.destination,
          target: upload.target,
        }),
      dispose: (id: string) => run<{ disposed: boolean }>(CURRENT, { action: "dispose", id }),
    },
  };
}
