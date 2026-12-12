import { unansweredProblem } from "../problem";
import type { Transport } from "../transport/transport";
import type { Options } from "./command";

// What the local console knows of its project when it starts, and what the
// shell asks again to follow the runtime's state.

export interface Branch {
  id: string;
  name: string;
  parent_id: string | null;
  desired_state: "running" | "suspended";
  revision: number;
  observed_revision: number;
  is_default: boolean;
  expired: boolean;
}

// What this installation can do. A number is the version of a group of
// commands; a flag is on or off. The daemon sends every one of them; a
// console opened without a project has the per-project ones off, or at 0.
export interface Capabilities {
  overview: boolean;
  workspace: boolean;
  sql: boolean;
  ingestion: boolean;
  notebooks: boolean;
  // The browser's commands for sync. The four flags after it say what the
  // installation can run: the last three need the capture workers.
  sync_controls: number;
  managed_snapshot_scheduling: boolean;
  incremental_triggered: boolean;
  continuous_sync: boolean;
  sync_event_triggers: boolean;
  catalog_workspace: number;
  analytical_workspace: number;
  project_creation: number;
  project_packaging: number;
  notebook_runtime: number;
  notebook_environments: number;
  notebook_packages: number;
  // The browser's environment commands. Without it, none is sent.
  notebook_environment_controls: number;
  notebook_environment_adoption: boolean;
}

// Which deployment of which definition the console is open on, and as whom.
export interface DeploymentContext {
  api_version: number;
  definition_id: string;
  deployment_id: string;
  runtime_project_id: string;
  workspace_id: string;
  realm_id: string;
  target: string;
  legacy: boolean;
  revision: number;
  actor_id: string;
  effective_principal_id: string;
  identity_provider: string;
}

export interface Overview {
  api_version: 1;
  // The runtime's ID for the project, and the name its definition gives it.
  project: { id: string; name: string };
  definition_id: string;
  deployment: DeploymentContext;
  worktree: string;
  data_dir: string;
  // The console was opened without a project: only project commands work.
  console_home: boolean;
  branches: Branch[];
  runtime: {
    ready: boolean;
    engine_enabled: boolean;
    // The daemon's. A command from a console of an earlier one is refused.
    generation: number;
    postgres_major: number;
    needs_attention: boolean;
  };
  capabilities: Capabilities;
  limits: { active_branches: number };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

// A runtime that does not answer with an overview this console can read is
// one of another version, whatever version it says it is.
export async function getOverview(transport: Transport, options: Options = {}): Promise<Overview> {
  const reply = await transport.request<unknown>({
    surface: "workspace",
    method: "GET",
    route: "overview",
    signal: options.signal,
    deadlineMs: options.deadlineMs,
  });
  const value = reply.data;
  if (
    !isRecord(value) ||
    !isRecord(value.capabilities) ||
    value.capabilities.overview !== true ||
    !Array.isArray(value.branches) ||
    !isRecord(value.project) ||
    typeof value.project.id !== "string" ||
    value.project.id === "" ||
    !isRecord(value.deployment) ||
    typeof value.deployment.deployment_id !== "string"
  )
    throw unansweredProblem("workspace", "version_mismatch", reply.status);
  return value as unknown as Overview;
}

// An ID as /api/v1 writes it: a prefix, and the UUID without its hyphens.
export function publicId(prefix: "prj" | "src", uuid: string): string {
  return `${prefix}_${uuid.replaceAll("-", "")}`;
}

// The project this console is open on, as /api/v1 names it. There a project
// is a deployment, and its `source_id` is the definition.
export function restProjectId(overview: Pick<Overview, "deployment">): string {
  return publicId("prj", overview.deployment.deployment_id);
}

// How the older commands name a branch: its ID with the revision the
// console last saw. The daemon refuses a command whose revision is stale, so
// a target is always made from the overview in the cache, never kept.
export interface Target {
  branch: string;
  revision: number;
}

export function targetOf(branch: Pick<Branch, "id" | "revision">): Target {
  return { branch: branch.id, revision: branch.revision };
}
