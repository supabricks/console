import { LIMITS } from "@/lib/limits";
import type { Capabilities, Overview } from "../workspace/overview";
import { DEFINITION_ID, DEPLOYMENT_ID } from "./seed";
import type { World } from "./world";

// What the fixtures answer on the older local routes. A handler is named
// as a call is: "workspace:overview" for a route, "workspace:project" for
// an action of /api/workspace. One with no handler is refused, by name.
export type WorkspaceHandlers = Readonly<Record<string, (body: unknown, world: World) => unknown>>;

const RUNTIME_PROJECT_ID = "6d2f0a94-1c7e-4b35-a8d0-93e1f5b7c264";

// An installation with everything installed.
export const ALL_CAPABILITIES: Capabilities = {
  overview: true,
  workspace: true,
  sql: true,
  ingestion: true,
  notebooks: true,
  sync_controls: 1,
  managed_snapshot_scheduling: true,
  incremental_triggered: true,
  continuous_sync: true,
  sync_event_triggers: true,
  catalog_workspace: 1,
  analytical_workspace: 1,
  project_creation: 1,
  project_packaging: 1,
  notebook_runtime: 1,
  notebook_environments: 1,
  notebook_packages: 1,
  notebook_environment_controls: 1,
  notebook_environment_adoption: true,
};

export function overviewOf(world: World, capabilities: Capabilities): Overview {
  const open = world.projects.find((each) => each.id === world.projectId);
  return {
    api_version: 1,
    project: { id: RUNTIME_PROJECT_ID, name: open?.name ?? "" },
    definition_id: DEFINITION_ID,
    deployment: {
      api_version: 1,
      definition_id: DEFINITION_ID,
      deployment_id: DEPLOYMENT_ID,
      runtime_project_id: RUNTIME_PROJECT_ID,
      workspace_id: "workspace-local",
      realm_id: "realm-local",
      target: "local",
      legacy: false,
      revision: 1,
      actor_id: "local-owner",
      effective_principal_id: "local-owner",
      identity_provider: "local",
    },
    worktree: open?.path ?? "",
    data_dir: `${open?.path ?? ""}/.supabricks`,
    console_home: false,
    branches: world.branches.map((branch) => ({
      id: branch.id,
      name: branch.name,
      parent_id: branch.parent_id,
      desired_state: branch.state === "suspended" || branch.state === "suspending" ? "suspended" : "running",
      revision: branch.revision,
      observed_revision: branch.revision,
      is_default: branch.is_default,
      expired: branch.expires_at !== null && branch.expires_at < world.now(),
    })),
    runtime: { ready: true, engine_enabled: true, generation: 1, postgres_major: 17, needs_attention: false },
    capabilities,
    limits: { active_branches: LIMITS.branches.active },
  };
}
