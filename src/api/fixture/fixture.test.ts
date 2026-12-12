import { afterEach, expect, test, vi } from "vitest";
import { restOperation } from "../operations/families";
import { NAMES } from "@/lib/names";
import { ApiProblem, sessionLost } from "../problem";
import { createQueries } from "../queries/client";
import { createRestClient } from "../rest/client";
import { OPERATIONS } from "../rest/operations";
import { createWorkspaceClient } from "../workspace/client";
import { restProjectId } from "../workspace/overview";
import { PROJECT_ID, sampleSeed } from "./seed";
import { createFixtureTransport } from "./transport";
import type { FixtureOptions } from "./transport";

const P = PROJECT_ID;

function setup(options: FixtureOptions = {}) {
  const fixture = createFixtureTransport(options);
  return { fixture, rest: createRestClient(fixture), world: fixture.world };
}

// What a call was refused with.
async function refused(promise: Promise<unknown>): Promise<ApiProblem> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiProblem) return error;
    throw error;
  }
  throw new Error("The call was answered.");
}

afterEach(() => {
  vi.useRealTimers();
});

// ---- The sample ----

test("the sample is one installation: everything it names is in it", () => {
  const seed = sampleSeed();
  const ids = [...seed.projects, ...seed.databases, ...seed.branches, ...seed.savedQueries].map((each) => each.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const database of seed.databases)
    expect(seed.branches.find((each) => each.id === database.default_branch_id)?.database_id).toBe(database.id);
  for (const branch of seed.branches) {
    expect(seed.databases.some((each) => each.id === branch.database_id), branch.name).toBe(true);
    if (branch.parent_id !== null)
      expect(seed.branches.find((each) => each.id === branch.parent_id)?.database_id).toBe(branch.database_id);
  }
  // Names the platform would hold: the prototype's sample had two it would not.
  for (const project of seed.projects) expect(NAMES.project.pattern.test(project.name), project.name).toBe(true);
  for (const database of seed.databases) expect(NAMES.database.pattern.test(database.name), database.name).toBe(true);
  for (const branch of seed.branches) expect(NAMES.branch.pattern.test(branch.name), branch.name).toBe(true);
  for (const saved of seed.savedQueries) expect(NAMES.savedQuery.pattern.test(saved.title), saved.title).toBe(true);
  for (const role of seed.roles) if (!role.managed) expect(NAMES.role.pattern.test(role.name), role.name).toBe(true);
  for (const table of seed.tables) {
    expect(table.row(0)).toHaveLength(table.detail.columns.length);
    expect(table.detail.columns.map((column) => column.name)).toEqual(expect.arrayContaining(table.detail.primary_key ?? []));
  }
});

test("the lists are the prototype's, and what is counted is what there is", async () => {
  const { rest, world } = setup();
  const databases = await rest.call("listDatabases", { path: { project: P } });
  expect(databases.data.items.map((each) => [each.name, each.state, each.branch_count])).toEqual([
    ["app", "running", 6],
    ["billing", "running", 2],
    ["scratch", "suspended", 1],
  ]);
  const project = await rest.call("getProject", { path: { project: P } });
  expect(project.data).toMatchObject({ name: "sales-analytics", counts: { databases: 3, branches: 9 } });
  const branches = await rest.call("listBranches", { path: { project: P, database: "db_app" } });
  expect(branches.data.items.find((each) => each.name === "main")?.child_count).toBe(4);
  expect(world.branches).toHaveLength(9);
  // Another project of the list is there, and has nothing in it.
  const other = world.projects[1]?.id ?? "";
  expect((await rest.call("listDatabases", { path: { project: other } })).data.items).toEqual([]);
  expect(await refused(rest.call("listDatabases", { path: { project: "prj_none" } }))).toMatchObject({
    status: 404,
    code: "not_found",
  });
});

test("the local overview is of the same project as /api/v1", async () => {
  const { fixture, world } = setup({ capabilities: { continuous_sync: false } });
  const overview = await createWorkspaceClient(fixture).overview();
  expect(restProjectId(overview)).toBe(world.projectId);
  expect(overview.project.name).toBe("sales-analytics");
  expect(overview.branches).toHaveLength(9);
  expect(overview.capabilities).toMatchObject({ continuous_sync: false, notebooks: true });
});

test("the same calls get the same answers", async () => {
  const run = async () => {
    const { rest } = setup();
    const made = await rest.call("createDatabase", { path: { project: P }, idempotencyKey: "k", body: { name: "x" } });
    const rows = await rest.call("listTableRows", {
      path: { project: P, database: "db_app", branch: "br_8f2a91c4", schema: "public", table: "orders" },
      query: { limit: 5 },
    });
    return JSON.stringify([made, rows]);
  };
  expect(await run()).toBe(await run());
});

// ---- Reading ----

test("a list comes a page at a time", async () => {
  const { rest } = setup();
  const path = { project: P, database: "db_app" };
  const first = await rest.call("listBranches", { path, query: { limit: 4 } });
  expect(first.data.items).toHaveLength(4);
  expect(first.data.next_cursor).not.toBeNull();
  const second = await rest.call("listBranches", { path, query: { limit: 4, cursor: first.data.next_cursor ?? "" } });
  expect(second.data.items.map((each) => each.name)).toEqual(["restore-oct-06", "agent-backfill-test"]);
  expect(second.data.next_cursor).toBeNull();
  expect(await refused(rest.call("listBranches", { path, query: { cursor: "nonsense" } }))).toMatchObject({
    status: 400,
    code: "invalid_request",
  });
});

test("rows are sorted, filtered and paged as the API says", async () => {
  const { rest } = setup();
  const path = { project: P, database: "db_app", branch: "br_8f2a91c4", schema: "public", table: "orders" };
  const plain = await rest.call("listTableRows", { path, query: { limit: 3 } });
  expect(plain.data.columns.map((column) => column.name).slice(0, 3)).toEqual(["id", "customer_id", "status"]);
  expect(plain.data.primary_key).toEqual(["id"]);
  expect(plain.data.items.map((row) => row[0])).toEqual(["184302", "184301", "184300"]);
  expect(plain.data.next_cursor).not.toBeNull();

  // By number, not by text.
  const cheapest = await rest.call("listTableRows", { path, query: { sort: "amount", limit: 120 } });
  const amounts = cheapest.data.items.map((row) => Number(row[3]));
  expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
  // Nulls last ascending, first descending.
  const up = await rest.call("listTableRows", { path, query: { sort: "coupon_code", limit: 200 } });
  expect(up.data.items.at(-1)?.[5]).toBeNull();
  const down = await rest.call("listTableRows", { path, query: { sort: "coupon_code", order: "desc", limit: 1 } });
  expect(down.data.items[0]?.[5]).toBeNull();

  const filter = JSON.stringify([
    { column: "status", op: "eq", value: "refunded" },
    { column: "amount", op: "gte", value: "100" },
    { column: "coupon_code", op: "is_null" },
  ]);
  const some = await rest.call("listTableRows", { path, query: { filter, limit: 200 } });
  expect(some.data.items.length).toBeGreaterThan(0);
  for (const row of some.data.items) {
    expect(row[2]).toBe("refunded");
    expect(Number(row[3])).toBeGreaterThanOrEqual(100);
    expect(row[5]).toBeNull();
  }
  expect(
    await refused(rest.call("listTableRows", { path, query: { filter: '[{"column":"nope","op":"eq","value":"1"}]' } })),
  ).toMatchObject({ status: 400 });
});

test("an answer is a copy: what a page does to it does not reach the backend", async () => {
  const { rest } = setup();
  const first = await rest.call("getDatabase", { path: { project: P, database: "db_app" } });
  first.data.name = "changed by the page";
  const second = await rest.call("getDatabase", { path: { project: P, database: "db_app" } });
  expect(second.data.name).toBe("app");
});

// ---- Changing ----

test("a change is made against a revision, and a stale one is refused", async () => {
  const { rest } = setup();
  const path = { project: P, database: "db_app" };
  const read = await rest.call("getDatabase", { path });
  expect(read.etag).toBe('"1"');
  const renamed = await rest.call("updateDatabase", { path, ifMatch: read.etag ?? "", body: { name: "shop" } });
  expect(renamed).toMatchObject({ etag: '"2"', data: { name: "shop", revision: 2 } });
  expect(
    await refused(rest.call("updateDatabase", { path, ifMatch: read.etag ?? "", body: { name: "store" } })),
  ).toMatchObject({ status: 412, code: "revision_mismatch" });
  expect(
    await refused(rest.call("updateDatabase", { path, ifMatch: '"2"', body: { name: "billing" } })),
  ).toMatchObject({ status: 409, code: "name_taken" });
});

test("a database that is created is being provisioned, then running, as its operation is read", async () => {
  const { rest, world } = setup();
  const made = await rest.call("createDatabase", { path: { project: P }, idempotencyKey: "k1", body: { name: "reporting" } });
  expect(made).toMatchObject({ status: 202, retryAfterMs: 1_000, data: { state: "running", kind: "database.create" } });
  const id = made.data.target?.id ?? "";
  const listed = async () =>
    (await rest.call("listDatabases", { path: { project: P } })).data.items.find((each) => each.id === id);
  expect(await listed()).toMatchObject({ name: "reporting", state: "provisioning", branch_count: 1 });

  const operation = { project: P, operation: made.data.id };
  expect((await rest.call("getOperation", { path: operation })).data.state).toBe("running");
  expect((await rest.call("getOperation", { path: operation })).data).toMatchObject({
    state: "succeeded",
    cancellable: false,
  });
  expect(await listed()).toMatchObject({ state: "running" });
  expect(world.branches.find((each) => each.database_id === id)).toMatchObject({ name: "main", state: "running" });
  expect((await rest.call("getProject", { path: { project: P } })).data.counts).toEqual({ databases: 4, branches: 10 });

  expect(
    await refused(rest.call("createDatabase", { path: { project: P }, idempotencyKey: "k2", body: { name: "reporting" } })),
  ).toMatchObject({ status: 409, code: "name_taken" });
});

test("a key sent again gets the same work, and a key sent with something else is refused", async () => {
  const { rest, world } = setup();
  const send = (name: string) =>
    rest.call("createDatabase", { path: { project: P }, idempotencyKey: "k1", body: { name } });
  const first = await send("reporting");
  await rest.call("getOperation", { path: { project: P, operation: first.data.id } });
  await rest.call("getOperation", { path: { project: P, operation: first.data.id } });
  const again = await send("reporting");
  // The same operation, as it is now.
  expect(again.data).toMatchObject({ id: first.data.id, state: "succeeded" });
  expect(world.databases).toHaveLength(4);
  expect(await refused(send("other"))).toMatchObject({ status: 409, code: "idempotency_key_reused" });
  const found = await rest.call("listOperations", { path: { project: P }, query: { idempotency_key: "k1" } });
  expect(found.data.items.map((each) => each.id)).toEqual([first.data.id]);
});

test("an operation that is stopped leaves things as they were", async () => {
  const { rest, world } = setup();
  const made = await rest.call("createBranch", {
    path: { project: P, database: "db_app" },
    idempotencyKey: "k1",
    body: { name: "try" },
  });
  expect(world.branches).toHaveLength(10);
  const operation = { project: P, operation: made.data.id };
  expect((await rest.call("cancelOperation", { path: operation })).data.state).toBe("cancelled");
  expect(world.branches).toHaveLength(9);
  expect(await refused(rest.call("cancelOperation", { path: operation }))).toMatchObject({
    status: 409,
    code: "not_cancellable",
  });

  const suspended = await rest.call("suspendBranch", {
    path: { project: P, database: "db_app", branch: "br_17c0d2aa" },
    idempotencyKey: "k2",
  });
  expect(world.branches.find((each) => each.id === "br_17c0d2aa")?.state).toBe("suspending");
  await rest.call("cancelOperation", { path: { project: P, operation: suspended.data.id } });
  expect(world.branches.find((each) => each.id === "br_17c0d2aa")?.state).toBe("running");
});

test("a delete needs the revision, and is refused for what others depend on", async () => {
  const { rest, world } = setup();
  const staging = { project: P, database: "db_app", branch: "br_17c0d2aa" };
  // Left out by going round the client, which requires it.
  const bare = createFixtureTransport();
  expect(
    await refused(bare.request({ surface: "rest", method: "DELETE", path: `/projects/${P}/databases/db_app/branches/br_17c0d2aa` })),
  ).toMatchObject({ status: 428, code: "precondition_required" });
  expect(await refused(rest.call("deleteBranch", { path: staging, ifMatch: '"1"', idempotencyKey: "k1" }))).toMatchObject({
    status: 409,
    code: "delete_blocked",
  });
  const leaf = { ...staging, branch: "br_c93e0b71" };
  const gone = await rest.call("deleteBranch", { path: leaf, ifMatch: '"1"', idempotencyKey: "k2" });
  expect(world.branches.find((each) => each.id === "br_c93e0b71")?.state).toBe("deleting");
  await rest.call("getOperation", { path: { project: P, operation: gone.data.id } });
  await rest.call("getOperation", { path: { project: P, operation: gone.data.id } });
  expect(world.branches.some((each) => each.id === "br_c93e0b71")).toBe(false);
  expect(world.branches.find((each) => each.id === "br_17c0d2aa")?.child_count).toBe(0);
});

test("a statement is answered by what it looks like, since the fixtures do not run SQL", async () => {
  const { rest } = setup();
  const run = async (sql: string, more: { read_only?: boolean; key?: string } = {}) => {
    const started = await rest.call("runStatement", {
      path: { project: P },
      idempotencyKey: more.key ?? sql,
      body: { branch_id: "br_8f2a91c4", sql, read_only: more.read_only ?? true, max_rows: 5, timeout_ms: 1_000 },
    });
    expect(started).toMatchObject({ status: 201, data: { state: "running", result: null } });
    return started.data.id;
  };
  const read = async (statement: string) => (await rest.call("getStatement", { path: { project: P, statement } })).data;

  const rows = await read(await run("select * from customers"));
  expect(rows).toMatchObject({ state: "succeeded", result: { row_count: 5 } });
  expect(rows.result?.columns[1]).toEqual({ name: "email", type: "text" });
  expect(rows.result?.rows[0]?.[2]).toBe("Grace Tanaka");
  expect(await read(await run("select 1"))).toMatchObject({ result: { rows: [["1"]] } });
  expect(await read(await run("select * from nowhere"))).toMatchObject({
    state: "failed",
    error: { sqlstate: "42P01" },
  });
  expect(await read(await run("delete from orders"))).toMatchObject({ state: "failed", error: { sqlstate: "25006" } });
  expect(await read(await run("delete from orders", { read_only: false, key: "w" }))).toMatchObject({
    state: "succeeded",
    result: { row_count: 0 },
  });

  // One that sleeps runs until it is stopped, and a key sent again is the same statement.
  const slow = await run("select pg_sleep(600)", { key: "s" });
  expect(await run("select pg_sleep(600)", { key: "s" }).catch(() => slow)).toBe(slow);
  expect((await read(slow)).state).toBe("running");
  expect((await rest.call("cancelStatement", { path: { project: P, statement: slow } })).data).toMatchObject({
    state: "cancelled",
    error: { sqlstate: "57014" },
  });
});

// ---- Misbehaving ----

test("a call can be made to fail, once or for as long as is said", async () => {
  const { fixture, rest } = setup();
  fixture.fail("listDatabases", { status: 503, code: "unavailable" });
  expect(await refused(rest.call("listDatabases", { path: { project: P } }))).toMatchObject({
    status: 503,
    code: "unavailable",
    retryable: true,
    surface: "rest",
  });
  expect((await rest.call("listDatabases", { path: { project: P } })).data.items).toHaveLength(3);

  fixture.fail((seen) => seen.call.surface === "workspace", { status: 503, code: "io_error", title: "The daemon is busy" }, 2);
  const workspace = createWorkspaceClient(fixture);
  for (let count = 0; count < 2; count++)
    expect(await refused(workspace.overview())).toMatchObject({ status: 503, surface: "workspace", origin: "io_error" });
  expect((await workspace.overview()).api_version).toBe(1);
});

test("an answer takes as long as it is told to, and a call that is given up stops waiting", async () => {
  vi.useFakeTimers();
  const { fixture, rest } = setup({ delayMs: 200 });
  let done = false;
  void rest.call("listDatabases", { path: { project: P } }).then(() => (done = true));
  await vi.advanceTimersByTimeAsync(199);
  expect(done).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toBe(true);

  // One slow call, on top of the rest.
  fixture.slow("listDatabases", 1_000);
  const slow = refused(rest.call("listDatabases", { path: { project: P }, deadlineMs: 500 }));
  await vi.advanceTimersByTimeAsync(500);
  expect(await slow).toMatchObject({ code: "timeout", status: 0 });

  const control = new AbortController();
  const given = rest.call("listDatabases", { path: { project: P }, signal: control.signal }).catch((error: unknown) => error);
  control.abort(new Error("the page has gone"));
  expect(await given).toEqual(new Error("the page has gone"));

  fixture.delay(0);
  expect((await rest.call("listDatabases", { path: { project: P } })).status).toBe(200);
});

test("a lost reply leaves the work done, and a request that never arrived leaves nothing", async () => {
  const { fixture, rest, world } = setup();
  const send = (name: string, key: string) =>
    rest.call("createDatabase", { path: { project: P }, idempotencyKey: key, body: { name } });

  fixture.lose("createDatabase", "after");
  expect(await refused(send("reporting", "k1"))).toMatchObject({ code: "timeout", status: 0 });
  expect(world.databases.map((each) => each.name)).toContain("reporting");
  const found = await rest.call("listOperations", { path: { project: P }, query: { idempotency_key: "k1" } });
  expect(found.data.items).toHaveLength(1);

  fixture.lose("createDatabase", "before");
  expect(await refused(send("ledger", "k2"))).toMatchObject({ code: "network", status: 0 });
  expect(world.databases.map((each) => each.name)).not.toContain("ledger");
  expect((await rest.call("listOperations", { path: { project: P }, query: { idempotency_key: "k2" } })).data.items).toEqual([]);
});

test("the operation tracker recovers from a reply the fixture loses, and makes one database", async () => {
  vi.useFakeTimers();
  const { fixture, rest, world } = setup();
  const queries = createQueries({ transport: fixture, onSessionLost: () => {} });
  const tracker = queries.operations;
  const create = restOperation(rest, P, (key, name: string) =>
    rest.call("createDatabase", { path: { project: P }, idempotencyKey: key, body: { name } }),
  );

  fixture.lose("createDatabase", "after");
  const lost = tracker.start(create, "reporting");
  await vi.advanceTimersByTimeAsync(0);
  expect(lost.get()).toMatchObject({ state: "running" });
  await vi.advanceTimersByTimeAsync(2_000);
  expect(lost.get().state).toBe("succeeded");
  expect(world.databases.filter((each) => each.name === "reporting")).toHaveLength(1);
  expect(fixture.calls.filter((seen) => seen.name === "createDatabase")).toHaveLength(1);

  fixture.lose("createDatabase", "before");
  const dropped = tracker.start(create, "ledger");
  await vi.advanceTimersByTimeAsync(2_000);
  expect(dropped.get()).toMatchObject({ state: "failed", uncertain: false });
  expect(world.databases.some((each) => each.name === "ledger")).toBe(false);
  queries.dispose();
});

test("a session that has ended answers 401 to everything, and says so to who listens", async () => {
  const { fixture, rest } = setup();
  const told: ApiProblem[] = [];
  const stop = fixture.onSessionLost((problem) => told.push(problem));
  fixture.endSession();
  const problem = await refused(rest.call("listDatabases", { path: { project: P } }));
  expect(problem).toMatchObject({ status: 401, code: "unauthorized" });
  expect(sessionLost(problem)).toBe(true);
  expect(sessionLost(await refused(createWorkspaceClient(fixture).overview()))).toBe(true);
  expect(told).toHaveLength(2);
  stop();
  fixture.resumeSession();
  expect((await rest.call("listDatabases", { path: { project: P } })).status).toBe(200);
  expect(told).toHaveLength(2);
});

// ---- What it does not have ----

test("the governed profile has what the specification offers it, and none of the older routes", async () => {
  const { fixture, rest } = setup({ profile: "governed" });
  expect(fixture.profile).toBe("governed");
  expect((await rest.call("getServerVersion")).data.profile).toBe("governed");
  expect((await rest.call("listDatabases", { path: { project: P } })).data.items).toHaveLength(3);
  expect(OPERATIONS.createDatabase.profiles).toEqual(["local"]);
  expect(
    await refused(rest.call("createDatabase", { path: { project: P }, idempotencyKey: "k", body: { name: "x" } })),
  ).toMatchObject({ status: 403, code: "unavailable_in_profile" });
  expect(await refused(createWorkspaceClient(fixture).overview())).toMatchObject({ code: "unavailable_in_profile" });
  // A local console has no control endpoint.
  expect(
    await refused(createFixtureTransport().request({ surface: "control", command: { action: "projects" } })),
  ).toMatchObject({ code: "unavailable_in_profile", surface: "control" });
});

test("what the fixtures have no answer for is refused by name, and never looks like a lost reply", async () => {
  const { fixture, rest } = setup();
  const missing = await refused(rest.call("listSyncPipelines", { path: { project: P } }));
  expect(missing).toMatchObject({ status: 501, title: "The fixtures have no answer for listSyncPipelines yet." });
  const older = await refused(createWorkspaceClient(fixture).environment.inspect());
  expect(older).toMatchObject({ status: 400, title: "The fixtures have no answer for workspace:environment yet." });
  expect(await refused(fixture.request({ surface: "rest", method: "GET", path: "/nowhere" }))).toMatchObject({ status: 404 });
  // Described by the platform and not served.
  expect(
    await refused(fixture.request({ surface: "rest", method: "GET", path: `/projects/${P}/map` })),
  ).toMatchObject({ status: 404, title: "The platform does not serve getProjectMap yet." });
  expect(fixture.calls.map((seen) => seen.name)).toEqual([
    "listSyncPipelines",
    "workspace:environment",
    "GET /nowhere",
    "getProjectMap",
  ]);
});

test("a test gives its own answers, in place of the fixtures' or where they have none", async () => {
  const { fixture, rest } = setup({
    rest: {
      listDatabases: () => ({ data: { items: [], next_cursor: null } }),
    },
    workspace: {
      "workspace:environment": (body) => ({ asked: body }),
    },
  });
  expect((await rest.call("listDatabases", { path: { project: P } })).data.items).toEqual([]);
  const reply = await fixture.request({
    surface: "workspace",
    method: "POST",
    route: "workspace",
    body: { action: "environment", command: { action: "inspect" } },
  });
  expect(reply.data).toEqual({ asked: { action: "environment", command: { action: "inspect" } } });
});
