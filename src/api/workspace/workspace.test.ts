import { expect, test } from "vitest";
import { ApiProblem, sessionLost } from "../problem";
import type { Call, Reply, Transport } from "../transport/transport";
import { catalogCommands } from "./catalog";
import type { MetadataJob, MetadataResults } from "./catalog";
import { createWorkspaceClient } from "./client";
import { PROJECT_DEADLINE_MS } from "./command";
import { environmentCommands } from "./environment";
import { notebookCommands } from "./notebooks";
import type { NotebookContext } from "./notebooks";
import { getOverview, restProjectId, targetOf } from "./overview";
import type { Overview } from "./overview";
import { CURRENT, projectCommands } from "./project";
import type { ProjectPlan, ProjectSource } from "./project";

// A transport that keeps what it was asked and answers from a list.
function recording(...answers: unknown[]) {
  const calls: Call[] = [];
  const transport: Transport = {
    profile: "local",
    request: async <T>(call: Call) => {
      calls.push(call);
      return { status: 200, data: answers.shift() as T, etag: null, retryAfterMs: null } satisfies Reply<T>;
    },
    onSessionLost: () => () => {},
  };
  // What went to the server, without the fields that were left out.
  const sent = () => calls.map((call) => JSON.parse(JSON.stringify(call)) as Record<string, unknown>);
  return { calls, sent, transport };
}

const overview: Overview = {
  api_version: 1,
  project: { id: "0b7e4d1c-9a2f-4e6d-8c3b-5a7f1e2d4c6b", name: "sales" },
  definition_id: "9d2c7b1e-3f4a-4b5c-8d6e-7f8091a2b3c4",
  deployment: {
    api_version: 1,
    definition_id: "9d2c7b1e-3f4a-4b5c-8d6e-7f8091a2b3c4",
    deployment_id: "5f0c2a9e-7b1d-4c3f-a8e6-d2b4c1a09f73",
    runtime_project_id: "0b7e4d1c-9a2f-4e6d-8c3b-5a7f1e2d4c6b",
    workspace_id: "w1",
    realm_id: "r1",
    target: "development",
    legacy: false,
    revision: 1,
    actor_id: "a1",
    effective_principal_id: "a1",
    identity_provider: "local",
  },
  worktree: "/work/sales",
  data_dir: "/data",
  console_home: false,
  limits: { active_branches: 32 },
  branches: [
    {
      id: "br_1",
      name: "main",
      parent_id: null,
      desired_state: "running",
      revision: 7,
      observed_revision: 7,
      is_default: true,
      expired: false,
    },
  ],
  runtime: { ready: true, engine_enabled: true, generation: 3, postgres_major: 17, needs_attention: false },
  capabilities: {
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
  },
};

test("the overview is read with a GET and given back as it is", async () => {
  const { sent, transport } = recording(overview);
  expect(await getOverview(transport)).toEqual(overview);
  expect(sent()).toEqual([{ surface: "workspace", method: "GET", route: "overview" }]);
});

test.each([
  ["nothing", null],
  ["no capabilities", { ...overview, capabilities: undefined }],
  ["an overview that is switched off", { ...overview, capabilities: { ...overview.capabilities, overview: false } }],
  ["no branches", { ...overview, branches: undefined }],
  ["no project", { ...overview, project: {} }],
  ["no deployment", { ...overview, deployment: undefined }],
])("an overview with %s is a runtime of another version", async (_, answer) => {
  const { transport } = recording(answer);
  const problem = await getOverview(transport).catch((caught: unknown) => caught);
  expect(problem).toBeInstanceOf(ApiProblem);
  expect(problem).toMatchObject({ code: "version_mismatch", surface: "workspace" });
  expect(sessionLost(problem as ApiProblem)).toBe(true);
});

test("a target is a branch's ID with the revision it was last seen at, and nothing else of the branch", () => {
  expect(targetOf(overview.branches[0]!)).toEqual({ branch: "br_1", revision: 7 });
});

test("the project as /api/v1 names it is the deployment, prefixed and without hyphens", () => {
  expect(restProjectId(overview)).toBe("prj_5f0c2a9e7b1d4c3fa8e6d2b4c1a09f73");
});

test("notebook files are commands with the daemon's codes; a save goes to the route that takes a whole notebook", async () => {
  const document = { nbformat: 4, nbformat_minor: 5, metadata: {}, cells: [] };
  const { sent, transport } = recording(
    { files: ["a.ipynb", "reports/b.ipynb"] },
    { path: "a.ipynb", document, revision: "r1" },
    { path: "a.ipynb", saved: true, revision: "r2" },
    { path: "c.ipynb", revision: "r2" },
  );
  const notebooks = notebookCommands(transport);
  expect(await notebooks.list()).toEqual(["a.ipynb", "reports/b.ipynb"]);
  expect((await notebooks.get("a.ipynb")).revision).toBe("r1");
  expect(await notebooks.save({ path: "a.ipynb", document, expected_revision: "r1" })).toEqual({
    path: "a.ipynb",
    revision: "r2",
  });
  await notebooks.rename({ path: "a.ipynb", destination: "c.ipynb", expected_revision: "r2" });
  const files = (body: object) => ({
    surface: "workspace",
    method: "POST",
    route: "workspace",
    body: { action: "notebook_files", command: body },
  });
  expect(sent()).toEqual([
    files({ action: "list" }),
    files({ action: "get", path: "a.ipynb" }),
    {
      surface: "workspace",
      method: "POST",
      route: "notebooks/contents",
      body: { action: "save", path: "a.ipynb", document, expected_revision: "r1" },
    },
    files({ action: "rename", path: "a.ipynb", destination: "c.ipynb", expected_revision: "r2" }),
  ]);
});

test("a new file is saved with a null revision, which is sent and not left out", async () => {
  const { calls, transport } = recording({ path: "new.ipynb", revision: "r1" });
  const document = { nbformat: 4, nbformat_minor: 5, metadata: {}, cells: [] };
  await notebookCommands(transport).save({ path: "new.ipynb", document, expected_revision: null });
  expect(calls[0]).toMatchObject({ body: { expected_revision: null } });
});

test("every kernel command is the notebook command of the workspace route", async () => {
  const { sent, transport } = recording();
  const notebooks = notebookCommands(transport);
  const ref = { id: "ctx_1", generation: 4 };
  await notebooks.kernels();
  await notebooks.createKernel({ key: "k1", target: { branch: "br_1", revision: 7 }, epoch: null });
  await notebooks.kernelStatus(ref);
  await notebooks.startKernel(ref, "k2");
  await notebooks.restartKernel(ref, "k3");
  await notebooks.interruptKernel(ref, "k4");
  await notebooks.shutdownKernel(ref, "k5");
  await notebooks.adoptEnvironment(ref, { key: "k6", environment: "env_2" });
  const commands = sent().map((call) => {
    expect(call).toMatchObject({ surface: "workspace", method: "POST", route: "workspace" });
    const body = call.body as { action: string; command: unknown };
    expect(body.action).toBe("notebook");
    return body.command;
  });
  expect(commands).toEqual([
    { action: "list" },
    { action: "create", key: "k1", target: { branch: "br_1", revision: 7 }, epoch: null },
    { action: "status", id: "ctx_1", generation: 4 },
    { action: "start", id: "ctx_1", generation: 4, key: "k2" },
    { action: "restart", id: "ctx_1", generation: 4, key: "k3" },
    { action: "interrupt", id: "ctx_1", generation: 4, key: "k4" },
    { action: "shutdown", id: "ctx_1", generation: 4, key: "k5" },
    { action: "adopt_environment", id: "ctx_1", generation: 4, key: "k6", environment: "env_2" },
  ]);
});

test("a command sends the fields it names and nothing else of what it was given", async () => {
  // The daemon refuses a field it does not know, and a kernel as it was
  // read has many more than the two that say which kernel it is.
  const { sent, transport } = recording();
  const notebooks = notebookCommands(transport);
  const context = { id: "ctx_1", generation: 4, state: "ready", branch_id: "br_1" } as NotebookContext;
  const branch = overview.branches[0]!;
  await notebooks.kernelStatus(context);
  await notebooks.startKernel(context, "k1");
  await notebooks.ticket(context);
  await notebooks.createKernel({ key: "k2", target: { ...branch, branch: branch.id } });
  await notebooks.refresh({ key: "k3", target: { ...branch, branch: branch.id } });
  const imported = { kind: "imported", id: "imp_1", name: "sales", worktree: "/w" } as ProjectSource;
  await projectCommands(transport).definition.view(imported, null);
  expect(sent().map((call) => call.body)).toEqual([
    { action: "notebook", command: { action: "status", id: "ctx_1", generation: 4 } },
    { action: "notebook", command: { action: "start", id: "ctx_1", generation: 4, key: "k1" } },
    { id: "ctx_1", generation: 4 },
    { action: "notebook", command: { action: "create", key: "k2", target: { branch: "br_1", revision: 7 } } },
    { action: "notebook_refresh", target: { branch: "br_1", revision: 7 }, key: "k3" },
    { action: "project", source: { kind: "imported", id: "imp_1" }, command: { action: "view", target: null } },
  ]);
});

test("a ticket and a notebook's refresh have their own shapes", async () => {
  const { sent, transport } = recording({ api_version: 1, protocol: "p", authorization_protocol: "a" });
  const notebooks = notebookCommands(transport);
  expect(await notebooks.ticket({ id: "ctx_1", generation: 4 })).toMatchObject({ protocol: "p" });
  await notebooks.refresh({ target: { branch: "br_1", revision: 7 }, key: "k1" });
  await notebooks.refreshStatus("rf_1");
  await notebooks.cancelRefresh("rf_1");
  expect(sent().map((call) => [call.route, call.body])).toEqual([
    ["notebooks/ticket", { id: "ctx_1", generation: 4 }],
    ["workspace", { action: "notebook_refresh", target: { branch: "br_1", revision: 7 }, key: "k1" }],
    ["workspace", { action: "notebook_refresh_status", id: "rf_1" }],
    ["workspace", { action: "notebook_cancel_refresh", id: "rf_1" }],
  ]);
});

test("every environment command is wrapped once, and find gives the operation or null", async () => {
  const operation = { id: "op_1", key: "k1", state: "running" };
  const { sent, transport } = recording({}, operation, operation, operation, { operation }, { operation: null });
  const environment = environmentCommands(transport);
  const expected = { manifest: "m1", lock: "l1" };
  await environment.inspect();
  await environment.initialize("k1");
  await environment.prepare({ key: "k0", expected });
  await environment.manage({ key: "k2", expected, change: { kind: "add", requirement: "polars>=1" }, offline: false });
  expect(await environment.find("k2")).toEqual(operation);
  expect(await environment.find("k9")).toBeNull();
  await environment.declaration("../other");
  await environment.status("op_1");
  await environment.cancel("op_1");
  const commands = sent().map((call) => {
    expect(call).toMatchObject({ surface: "workspace", method: "POST", route: "workspace" });
    expect(call).not.toHaveProperty("deadlineMs");
    const body = call.body as { action: string; command: unknown };
    expect(body.action).toBe("environment");
    return body.command;
  });
  expect(commands).toEqual([
    { action: "inspect" },
    { action: "initialize", template: "base", key: "k1" },
    { action: "prepare", key: "k0", expected },
    { action: "manage", key: "k2", expected, change: { kind: "add", requirement: "polars>=1" }, offline: false },
    { action: "find", key: "k2" },
    { action: "find", key: "k9" },
    { action: "declaration", path: "../other" },
    { action: "status", id: "op_1" },
    { action: "cancel", id: "op_1" },
  ]);
});

test("collecting unused environments is given the daemon's long deadline", async () => {
  const { sent, transport } = recording({ collected: ["env_1"] });
  expect(await environmentCommands(transport).collect()).toEqual({ collected: ["env_1"] });
  expect(sent()).toEqual([
    {
      surface: "workspace",
      method: "POST",
      route: "workspace",
      body: { action: "environment", command: { action: "collect" } },
      deadlineMs: PROJECT_DEADLINE_MS,
    },
  ]);
});

test("every project command names its source and is given the daemon's long deadline", async () => {
  const { sent, transport } = recording();
  const project = projectCommands(transport);
  const imported: ProjectSource = { kind: "imported", id: "imp_1" };
  const plan = { digest: "d1", steps: [] } as unknown as ProjectPlan;

  await project.definition.list();
  await project.definition.create({ id: "p1", name: "sales", attempt: "a1" });
  await project.definition.view(imported, "production");
  await project.definition.bind(imported, { key: "k1", target: null });
  await project.definition.bind(CURRENT, { key: "k1", target: "production", name: "sales-prod" });
  await project.definition.attach(imported, "dep_1");
  await project.definition.reopen(imported, null);
  await project.apply.plan(CURRENT, { adopt: {} });
  await project.apply.apply(CURRENT, { plan, key: "k2" });
  await project.apply.status(CURRENT, "op_1");
  await project.apply.cancel(CURRENT, "op_1");
  await project.apply.installed(CURRENT);
  await project.apply.asset(CURRENT, "orders");
  await project.apply.draft(CURRENT, { logical: "orders", path: "sql/orders.sql" });
  await project.apply.datasetDraft(CURRENT, { logical: "shared", requirement: null, expected_manifest_sha256: "h" });
  await project.packages.export(imported, null);
  await project.packages.download({ id: "pk_1", offset: 0 });
  await project.packages.begin(1024);
  await project.packages.chunk({ id: "pk_2", offset: 0, hex: "00ff" });
  await project.packages.verify({ id: "pk_2", target: null });
  await project.packages.unpack({ id: "pk_2", destination: "../copy", target: "production" });
  await project.packages.dispose("pk_2");

  const current = { kind: "current" };
  const commands = sent().map((call) => {
    expect(call).toMatchObject({
      surface: "workspace",
      method: "POST",
      route: "workspace",
      deadlineMs: PROJECT_DEADLINE_MS,
    });
    const body = call.body as { action: string; source: unknown; command: unknown };
    expect(body.action).toBe("project");
    return [body.source, body.command];
  });
  expect(commands).toEqual([
    [current, { action: "list" }],
    [current, { action: "create", id: "p1", name: "sales", attempt: "a1" }],
    [imported, { action: "view", target: "production" }],
    [imported, { action: "bind", key: "k1", target: null }],
    [current, { action: "bind", key: "k1", target: "production", name: "sales-prod" }],
    [imported, { action: "attach", deployment: "dep_1" }],
    [imported, { action: "reopen", environment: null }],
    [current, { action: "apply", command: { action: "plan", options: { adopt: {} } } }],
    [current, { action: "apply", command: { action: "apply", plan: { digest: "d1", steps: [] }, key: "k2" } }],
    [current, { action: "apply", command: { action: "status", id: "op_1" } }],
    [current, { action: "apply", command: { action: "cancel", id: "op_1" } }],
    [current, { action: "apply", command: { action: "installed" } }],
    [current, { action: "apply", command: { action: "asset", logical: "orders" } }],
    [current, { action: "apply", command: { action: "draft", logical: "orders", path: "sql/orders.sql" } }],
    [
      current,
      {
        action: "apply",
        command: { action: "dataset_draft", logical: "shared", requirement: null, expected_manifest_sha256: "h" },
      },
    ],
    [imported, { action: "export", target: null }],
    [current, { action: "download", id: "pk_1", offset: 0 }],
    [current, { action: "begin", bytes: 1024 }],
    [current, { action: "chunk", id: "pk_2", offset: 0, hex: "00ff" }],
    [current, { action: "verify", id: "pk_2", target: null }],
    [current, { action: "unpack", id: "pk_2", destination: "../copy", target: "production" }],
    [current, { action: "dispose", id: "pk_2" }],
  ]);
});

test("the apply a key started is found, or is null when the daemon never took it", async () => {
  const { transport } = recording({ operation: { id: "op_1" } }, { operation: null });
  const project = projectCommands(transport);
  expect(await project.apply.find(CURRENT, "k1")).toEqual({ id: "op_1" });
  expect(await project.apply.find(CURRENT, "k2")).toBeNull();
});

test("a call given up, or given its own time, is passed on so", async () => {
  const { calls, transport } = recording({}, {});
  const gone = new AbortController();
  await environmentCommands(transport).inspect({ signal: gone.signal });
  await projectCommands(transport).definition.view(CURRENT, null, { signal: gone.signal, deadlineMs: 5000 });
  expect(calls[0]).toMatchObject({ signal: gone.signal });
  expect(calls[1]).toMatchObject({ signal: gone.signal, deadlineMs: 5000 });
});

// What a domain's commands sent, each inside its own wrapper.
function inside(sent: Record<string, unknown>[], action: string) {
  return sent.map((call) => {
    expect(call).toMatchObject({ surface: "workspace", method: "POST", route: "workspace" });
    const body = call.body as { action: string; command: unknown };
    expect(body.action).toBe(action);
    return body.command;
  });
}

test("catalog metadata commands, with a page's fields left out when they are not given", async () => {
  const { sent, transport } = recording();
  const { metadata } = catalogCommands(transport);
  await metadata.capabilities();
  await metadata.health();
  await metadata.namespace();
  await metadata.ensureNamespace();
  await metadata.list();
  await metadata.list({ branch: "main", after: "c1", limit: 100 });
  await metadata.describe("a1");
  await metadata.resolve({ id: "a1", expected_version: "v1" });
  await metadata.validateSource({ id: "a1", expected_version: "v1" });
  await metadata.poll("list", "h1");
  expect(inside(sent(), "catalog_metadata")).toEqual([
    { action: "capabilities" },
    { action: "health" },
    { action: "namespace" },
    { action: "ensure_namespace" },
    { action: "list" },
    { action: "list", branch: "main", after: "c1", limit: 100 },
    { action: "describe", id: "a1" },
    { action: "resolve", id: "a1", expected_version: "v1" },
    { action: "validate_source", id: "a1", expected_version: "v1" },
    // Which request the handle is of is for the type only.
    { action: "poll", id: "h1" },
  ]);
});

test("a metadata request is running, complete with its result, or failed with a fault", async () => {
  const jobs: MetadataJob<MetadataResults["list"]>[] = [
    { api_version: 1, id: "h1", state: "running" },
    {
      api_version: 1,
      id: "h1",
      state: "complete",
      result: { assets: [], next: null, revision: "r1" },
      catalog: { mode: "local", state: "ready", ready: true },
    },
    {
      api_version: 1,
      id: "h1",
      state: "failed",
      error: { code: "stale_version", retryable: false, message: "The tables changed." },
    },
  ];
  const { transport } = recording(...jobs);
  const { metadata } = catalogCommands(transport);
  const seen: string[] = [];
  for (let poll = 0; poll < 3; poll++) {
    const job = await metadata.poll("list", "h1");
    if (job.state === "complete") seen.push(`complete ${job.result.assets.length} ${job.result.next}`);
    else if (job.state === "failed") seen.push(`failed ${job.error.code}`);
    else seen.push(job.state);
  }
  expect(seen).toEqual(["running", "complete 0 null", "failed stale_version"]);
});

test("catalog publication commands give the publication, and a publish carries its three fences", async () => {
  const publication = { id: "p1", state: "registering", error: null };
  const { sent, transport } = recording(
    {},
    { publication },
    { publication: { ...publication, state: "published" } },
    { api_version: 1, binding_revision: 2, publication: null },
    {},
    { publication },
    { publication: { ...publication, state: "retiring" } },
  );
  const commands = catalogCommands(transport).publication;
  await commands.preview("e1");
  const publish = {
    epoch_id: "e1",
    key: "k1",
    expected_preview: "h1",
    expected_source_revision: 7,
    expected_binding_revision: 2,
  };
  expect(await commands.publish(publish)).toEqual(publication);
  expect((await commands.status("p1")).state).toBe("published");
  expect(await commands.resolve()).toEqual({ api_version: 1, binding_revision: 2, publication: null });
  await commands.resolve("main");
  expect(await commands.resume("p1")).toEqual(publication);
  expect((await commands.unpublish({ id: "p1", key: "k2", expected_binding_revision: 3 })).state).toBe("retiring");
  expect(inside(sent(), "catalog_publication")).toEqual([
    { action: "preview", epoch_id: "e1" },
    { action: "publish", ...publish },
    { action: "status", id: "p1" },
    { action: "resolve" },
    { action: "resolve", branch: "main" },
    { action: "resume", id: "p1" },
    { action: "unpublish", id: "p1", key: "k2", expected_binding_revision: 3 },
  ]);
});

test("shared dataset commands, with a page asked for by the last one's cursor", async () => {
  const target = { deployment_id: "d1", provider_id: "pr1", publication_id: "p1" };
  const dataset = { target, revision: 3 };
  const { sent, transport } = recording({}, {}, {}, {}, {}, {}, { dataset }, {});
  const { datasets } = catalogCommands(transport);
  await datasets.list();
  await datasets.owned();
  await datasets.owned("p9");
  await datasets.discover();
  await datasets.discover("p9");
  await datasets.references(target);
  expect(await datasets.describe(target)).toEqual(dataset);
  await datasets.updates("shared");
  expect(inside(sent(), "catalog_datasets")).toEqual([
    { action: "list" },
    { action: "owned" },
    { action: "owned", after: "p9" },
    { action: "discover" },
    { action: "discover", after: "p9" },
    { action: "references", target },
    { action: "describe", target },
    { action: "updates", logical: "shared" },
  ]);
});

test("one client has every domain, over one transport", async () => {
  const { sent, transport } = recording(overview, { files: [] }, {}, {}, {});
  const workspace = createWorkspaceClient(transport);
  expect((await workspace.overview()).project.name).toBe("sales");
  await workspace.notebooks.list();
  await workspace.environment.inspect();
  await workspace.catalog.datasets.list();
  await workspace.project.definition.list();
  expect(sent().map((call) => (call.body as { action?: string } | undefined)?.action)).toEqual([
    undefined,
    "notebook_files",
    "environment",
    "catalog_datasets",
    "project",
  ]);
});
