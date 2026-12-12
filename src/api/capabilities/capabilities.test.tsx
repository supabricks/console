import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { createQueries } from "../queries/client";
import { ApiProvider } from "../queries/provider";
import { OPERATIONS } from "../rest/operations";
import type { Call, Profile, Reply, Transport } from "../transport/transport";
import type { Capabilities } from "../workspace/overview";
import { availability, leastRole, profilesOf } from "./availability";
import type { Asking, Feature } from "./availability";
import type { Access } from "./context";
import { useCapabilities, useCapability, useProfile } from "./hooks";
import { FEATURES } from "./registry";
import type { FeatureId } from "./registry";

const capabilities: Capabilities = {
  overview: true,
  workspace: true,
  sql: true,
  ingestion: true,
  notebooks: true,
  sync_controls: 1,
  managed_snapshot_scheduling: true,
  incremental_triggered: false,
  continuous_sync: false,
  sync_event_triggers: false,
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

const owner: Asking = { profile: "local", capabilities, role: "owner", installationAdmin: true };
const governed = (role: Asking["role"], installationAdmin = false): Asking => ({
  profile: "governed",
  capabilities: null,
  role,
  installationAdmin,
});

test("a feature's profiles and least role are the specification's, through the operations it names", () => {
  const read: Feature = { kind: "page", operations: ["listDatabases"] };
  expect(profilesOf(read)).toEqual(OPERATIONS.listDatabases.profiles);
  expect(leastRole(read)).toBe(OPERATIONS.listDatabases.role);
  // The greatest of several, and what the feature itself names when that is more.
  const mixed: Feature = { kind: "action", operations: ["listBranches", "createBranch", "setDefaultBranch"] };
  expect(leastRole(mixed)).toBe("administrator");
  expect(leastRole({ kind: "page", operations: ["listDatabases"], role: "installation-admin" })).toBe(
    "installation-admin",
  );
  expect(leastRole({ kind: "page" })).toBe("any");
  // In a profile only when every operation is.
  expect(profilesOf({ kind: "action", operations: ["listBranches", "createBranch"] })).toEqual(["local"]);
  expect(profilesOf({ kind: "page", profiles: ["local"] })).toEqual(["local"]);
  expect(profilesOf({ kind: "page", operations: ["listBranches"], profiles: ["governed"] })).toEqual(["governed"]);
});

test("the local owner has everything the installation has", () => {
  for (const id of Object.keys(FEATURES) as FeatureId[]) {
    const found = availability(FEATURES[id], owner);
    if (id === "sync.triggered" || id === "sync.continuous") continue;
    expect(found, id).toEqual({ status: "available" });
  }
});

test("what the installation lacks is shown as missing, by name, and not hidden", () => {
  expect(availability(FEATURES["sync.continuous"], owner)).toEqual({
    status: "unavailable",
    reason: "capability",
    capability: "continuous_sync",
  });
  const withWorkers = { ...owner, capabilities: { ...capabilities, continuous_sync: true } };
  expect(availability(FEATURES["sync.continuous"], withWorkers)).toEqual({ status: "available" });
  // A group of commands at version 0 is off.
  const home = { ...owner, capabilities: { ...capabilities, catalog_workspace: 0, notebooks: false } };
  expect(availability(FEATURES["catalog.tables"], home)).toMatchObject({
    status: "unavailable",
    capability: "catalog_workspace",
  });
  expect(availability(FEATURES.notebooks, home)).toMatchObject({ status: "unavailable", capability: "notebooks" });
});

test("until the installation has said what it has, nothing that depends on it is shown", () => {
  const unread = { ...owner, capabilities: null };
  expect(availability(FEATURES.notebooks, unread)).toEqual({ status: "hidden", reason: "capability" });
  // What depends on no capability does not wait.
  expect(availability(FEATURES.databases, unread)).toEqual({ status: "available" });
});

test("a profile that does not have a feature does not show it", () => {
  for (const id of ["notebooks", "definition", "catalog.publications", "definition.create"] as const)
    expect(availability(FEATURES[id], governed("administrator", true)), id).toEqual({
      status: "hidden",
      reason: "profile",
    });
  // Offered to the local profile only by the platform, at the pinned commit.
  expect(OPERATIONS.listTables.profiles).toEqual(["local"]);
  expect(availability(FEATURES.tables, governed("administrator"))).toEqual({ status: "hidden", reason: "profile" });
});

test("a governed person sees the pages their role can read, and an action they cannot take with who can", () => {
  expect(availability(FEATURES.databases, governed("viewer"))).toEqual({ status: "available" });
  expect(availability(FEATURES.branches, governed("viewer"))).toEqual({ status: "available" });
  expect(availability(FEATURES["project.activity"], governed("editor"))).toEqual({ status: "available" });
  // No role in the project: the page is not there.
  expect(availability(FEATURES.databases, governed(null))).toEqual({ status: "hidden", reason: "permission" });
  // The installation's administrator is not thereby a project's.
  expect(availability(FEATURES.databases, governed(null, true))).toEqual({ status: "hidden", reason: "permission" });

  const settings = FEATURES["project.settings"];
  expect(leastRole(settings)).toBe("administrator");
  expect(availability(settings, governed("editor"))).toEqual({
    status: "unavailable",
    reason: "permission",
    least: "administrator",
  });
  expect(availability(settings, governed("administrator"))).toEqual({ status: "available" });

  const create = FEATURES["projects.create"];
  expect(leastRole(create)).toBe("installation-admin");
  expect(availability(create, governed("administrator"))).toMatchObject({ least: "installation-admin" });
  expect(availability(create, governed(null, true))).toEqual({ status: "available" });
});

test("a feature the platform describes and does not serve is not shown to anyone", () => {
  expect(OPERATIONS.getProjectMap.served).toBe(false);
  const map: Feature = { kind: "page", operations: ["getProject", "getProjectMap"] };
  expect(availability(map, owner)).toEqual({ status: "hidden", reason: "not_served" });
});

test("everything in the registry is something the pinned platform serves, in some profile", () => {
  for (const [id, feature] of Object.entries(FEATURES) as [FeatureId, Feature][]) {
    for (const operation of feature.operations ?? []) expect(OPERATIONS[operation].served, `${id}: ${operation}`).toBe(true);
    expect(profilesOf(feature).length, id).toBeGreaterThan(0);
  }
});

// ---- The hooks ----

function setup(profile: Profile, options: { access?: Access; capabilities?: Capabilities } = {}) {
  const calls: Call[] = [];
  const transport: Transport = {
    profile,
    request: async <T,>(call: Call) => {
      calls.push(call);
      const data = {
        api_version: 1,
        project: { id: "p", name: "sales" },
        deployment: { deployment_id: "d" },
        branches: [],
        capabilities: options.capabilities ?? capabilities,
      };
      return { status: 200, data: data as T, etag: null, retryAfterMs: null } satisfies Reply<T>;
    },
    onSessionLost: () => () => {},
  };
  const queries = createQueries({ transport, onSessionLost: () => {} });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider transport={transport} queries={queries} access={options.access}>
      {children}
    </ApiProvider>
  );
  return { calls, wrapper };
}

test("in the local profile a capability follows the overview", async () => {
  const { calls, wrapper } = setup("local");
  const { result } = renderHook(
    () => ({
      profile: useProfile(),
      notebooks: useCapability("notebooks"),
      continuous: useCapability("sync.continuous"),
      databases: useCapability("databases"),
    }),
    { wrapper },
  );
  expect(result.current.profile).toBe("local");
  // Before the overview is read.
  expect(result.current.notebooks).toEqual({ status: "hidden", reason: "capability" });
  expect(result.current.databases).toEqual({ status: "available" });
  await waitFor(() => expect(result.current.notebooks).toEqual({ status: "available" }));
  expect(result.current.continuous).toMatchObject({ status: "unavailable", capability: "continuous_sync" });
  // One read of the overview, for all of them.
  expect(calls).toHaveLength(1);
});

test("in the governed profile a capability follows the person's role, and no overview is asked for", () => {
  const { calls, wrapper } = setup("governed", { access: { role: "viewer", installationAdmin: false } });
  const { result } = renderHook(
    () => ({
      profile: useProfile(),
      of: useCapabilities(),
    }),
    { wrapper },
  );
  expect(result.current.profile).toBe("governed");
  expect(result.current.of("databases")).toEqual({ status: "available" });
  expect(result.current.of("project.settings")).toMatchObject({ status: "unavailable", reason: "permission" });
  expect(result.current.of("notebooks")).toEqual({ status: "hidden", reason: "profile" });
  expect(calls).toHaveLength(0);
});

test("a governed console that has not been told who is asking shows nothing that needs a role", () => {
  const { wrapper } = setup("governed");
  const { result } = renderHook(() => useCapabilities(), { wrapper });
  expect(result.current("databases")).toEqual({ status: "hidden", reason: "permission" });
  expect(result.current("server")).toEqual({ status: "available" });
});
