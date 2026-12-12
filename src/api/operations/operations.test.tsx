import { focusManager } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { restProblem, unansweredProblem, workspaceProblem } from "../problem";
import type { ApiProblem } from "../problem";
import { createQueries } from "../queries/client";
import { invalidation } from "../queries/hooks";
import { ApiProvider } from "../queries/provider";
import { createRestClient } from "../rest/client";
import type { Call, Reply, Transport } from "../transport/transport";
import { createWorkspaceClient } from "../workspace/client";
import type { ProjectPlan } from "../workspace/project";
import { environmentOperation, projectApply, publication, restOperation, statementOperation } from "./families";
import type { OperationFamily, OperationReporter } from "./family";
import { createOperationTracker } from "./tracker";
import { useOperation } from "./use-operation";

// ---- A stand-in for the server ----
//
// It keeps what it was sent, does the work a request asks for, and can be
// told to lose the reply to a request: after doing the work ("lost"), or
// before the request arrived ("dropped").

type Fate = "answered" | "lost" | "dropped";

interface Work {
  id: string;
  key: string;
  polls: number;
  cancelled: boolean;
}

function server(options: { finishAfter?: number } = {}) {
  const finishAfter = options.finishAfter ?? 2;
  const calls: Call[] = [];
  const work = new Map<string, Work>();
  const fates: Fate[] = [];
  // What the next read of status, or the next look for a key, fails with.
  const failing: { status: ApiProblem[]; find: ApiProblem[] } = { status: [], find: [] };
  const listeners = new Set<(problem: ApiProblem) => void>();
  let made = 0;

  const begin = (key: string): Work => {
    const known = [...work.values()].find((each) => each.key === key);
    if (known) return known;
    const fresh = { id: `w${++made}`, key, polls: 0, cancelled: false };
    work.set(fresh.id, fresh);
    return fresh;
  };
  const stateOf = (each: Work) =>
    each.cancelled ? "cancelled" : each.polls >= finishAfter ? "done" : "running";
  // A request that starts work: what became of it and of its reply.
  const starting = (surface: "rest" | "workspace", key: string): Work => {
    const fate = fates.shift() ?? "answered";
    if (fate === "dropped") throw unansweredProblem(surface, "network");
    const started = begin(key);
    if (fate === "lost")
      throw surface === "rest"
        ? unansweredProblem("rest", "timeout")
        : workspaceProblem(503, { error: { code: "io_error", message: "timed out", retryable: false } });
    return started;
  };
  const read = (id: string): Work => {
    const problem = failing.status.shift();
    if (problem) throw problem;
    const each = work.get(id);
    if (!each) throw restProblem(404, { code: "not_found", title: "No such work" });
    each.polls++;
    return each;
  };
  const found = (key: string): Work | null => {
    const problem = failing.find.shift();
    if (problem) throw problem;
    return [...work.values()].find((each) => each.key === key) ?? null;
  };

  const operation = (each: Work) => ({
    id: each.id,
    kind: "database.create",
    state: { running: "running", done: "succeeded", cancelled: "cancelled" }[stateOf(each)],
    idempotency_key: each.key,
  });
  const statement = (each: Work) => ({
    id: each.id,
    state: { running: "running", done: "succeeded", cancelled: "cancelled" }[stateOf(each)],
    error: null,
  });
  const environment = (each: Work) => ({
    id: each.id,
    key: each.key,
    state: { running: "preparing", done: "ready", cancelled: "cancelled" }[stateOf(each)],
    error: null,
  });
  const apply = (each: Work) => ({
    id: each.id,
    key: each.key,
    state: { running: "activating", done: "succeeded", cancelled: "cancelled" }[stateOf(each)],
    error: null,
  });
  const published = (each: Work) => ({
    id: each.id,
    key: each.key,
    state: { running: "registering", done: "published", cancelled: "retired" }[stateOf(each)],
    error: null,
  });

  function rest(call: Extract<Call, { surface: "rest" }>): unknown {
    const [, , , collection, id, verb] = call.path.split("/");
    if (call.method === "POST" && !id)
      return collection === "statements"
        ? statement(starting("rest", call.idempotencyKey ?? ""))
        : operation(starting("rest", call.idempotencyKey ?? ""));
    if (collection === "operations" && !id) {
      const each = found(String(call.query?.idempotency_key));
      return { items: each ? [operation(each)] : [], next_cursor: null };
    }
    if (verb === "cancel") {
      const each = work.get(id ?? "");
      if (each) each.cancelled = true;
      return each ? (collection === "statements" ? statement(each) : operation(each)) : null;
    }
    const each = read(id ?? "");
    return collection === "statements" ? statement(each) : operation(each);
  }

  function workspace(call: Extract<Call, { surface: "workspace" }>): unknown {
    const body = call.body as { action: string; command: { action: string; command?: { action: string } } };
    const command = (body.action === "project" ? body.command.command : body.command) as {
      action: string;
      key?: string;
      id?: string;
    };
    const shape = body.action === "environment" ? environment : body.action === "project" ? apply : published;
    const wrap = (value: unknown) => (body.action === "catalog_publication" ? { publication: value } : value);
    if (["manage", "initialize", "prepare", "apply", "publish"].includes(command.action))
      return wrap(shape(starting("workspace", command.key ?? "")));
    if (command.action === "find") {
      const each = found(command.key ?? "");
      return { operation: each ? shape(each) : null };
    }
    if (command.action === "cancel") {
      const each = work.get(command.id ?? "");
      if (each) each.cancelled = true;
      return each ? shape(each) : null;
    }
    return wrap(shape(read(command.id ?? "")));
  }

  const transport: Transport = {
    profile: "local",
    request: async <T,>(call: Call) => {
      calls.push(call);
      const data = call.surface === "rest" ? rest(call) : call.surface === "workspace" ? workspace(call) : null;
      return { status: 200, data: data as T, etag: null, retryAfterMs: null } satisfies Reply<T>;
    },
    onSessionLost: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  // The requests that could change something, as "METHOD place".
  const changes = () =>
    calls.flatMap((call) => {
      if (call.surface === "rest") return call.method === "GET" ? [] : [`${call.method} ${call.path}`];
      if (call.surface !== "workspace") return [];
      const body = call.body as { action: string; command: { action: string; command?: { action: string } } };
      const action = body.command.command?.action ?? body.command.action;
      return ["find", "status"].includes(action) ? [] : [`${body.action} ${action}`];
    });
  return { calls, changes, failing, fates, listeners, transport, work };
}

function tracker(options: { reporter?: OperationReporter } = {}) {
  const made = server();
  const queries = createQueries({ transport: made.transport, onSessionLost: () => {}, reporter: options.reporter });
  return {
    ...made,
    queries,
    operations: queries.operations,
    rest: createRestClient(made.transport),
    workspace: createWorkspaceClient(made.transport),
  };
}

const createDatabase = (rest: ReturnType<typeof createRestClient>) =>
  restOperation(rest, "p", (key, name: string) =>
    rest.call("createDatabase", { path: { project: "p" }, idempotencyKey: key, body: { name } }),
  );

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
});
afterEach(() => {
  vi.useRealTimers();
  focusManager.setFocused(undefined);
});

// ---- The ordinary course ----

test("an operation is submitted with a key, polled until it ends, and what it touched is made stale", async () => {
  const said: string[] = [];
  const reporter: OperationReporter = {
    started: (on, message) => said.push(`started ${on.name}: ${message}`),
    finished: (on, message) => said.push(`finished ${on.name}: ${message}`),
    failed: (on, message, why) => said.push(`failed ${on.name}: ${message} (${why})`),
    cleared: (on) => said.push(`cleared ${on.name}`),
  };
  const { calls, changes, operations, queries, rest } = tracker({ reporter });
  queries.client.setQueryData(["rest", "databases", { project: "p" }, "listDatabases", {}], { data: [] });
  const other = ["rest", "databases", { project: "q" }, "listDatabases", {}];
  queries.client.setQueryData(other, { data: [] });

  const tracked = operations.start(createDatabase(rest), "reporting", {
    on: { kind: "database", name: "reporting" },
    started: "Creating reporting…",
    finished: "reporting created",
    failed: "reporting could not be created",
  });
  expect(tracked.get()).toMatchObject({ state: "submitting", handle: null });
  const { key } = tracked.get();
  expect(key).toMatch(/^[0-9a-f-]{36}$/);

  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { id: "w1" }, key });
  expect(calls[0]).toMatchObject({ method: "POST", idempotencyKey: key, body: { name: "reporting" } });

  // Every second at first.
  await tick(1_000);
  expect(tracked.get().state).toBe("running");
  await tick(1_000);
  expect(tracked.get()).toMatchObject({ state: "succeeded", handle: { state: "succeeded" } });
  expect(changes()).toEqual(["POST /projects/p/databases"]);
  expect(said).toEqual(["started reporting: Creating reporting…", "finished reporting: reporting created"]);
  expect(queries.client.getQueryState(["rest", "databases", { project: "p" }, "listDatabases", {}])?.isInvalidated).toBe(
    true,
  );
  expect(queries.client.getQueryState(other)?.isInvalidated).toBe(false);

  // Nothing is asked of work that is over.
  const asked = calls.length;
  await tick(60_000);
  expect(calls).toHaveLength(asked);
});

test("a request that is refused is a failure nothing is asked about: nothing happened", async () => {
  const { calls, operations, rest } = tracker();
  const refused = restOperation(rest, "p", () =>
    Promise.reject(restProblem(409, { code: "name_taken", title: "The name is in use" })),
  );
  const tracked = operations.start(refused, undefined);
  await tick(10_000);
  expect(tracked.get()).toMatchObject({ state: "failed", uncertain: false, problem: { code: "name_taken" } });
  expect(calls).toHaveLength(0);
});

test("the server's word on when to ask again is followed", async () => {
  const { calls, operations, rest } = tracker();
  const slow = restOperation(rest, "p", async (key) => {
    const reply = await rest.call("createDatabase", { path: { project: "p" }, idempotencyKey: key, body: { name: "a" } });
    return { ...reply, retryAfterMs: 4_000 };
  });
  operations.start(slow, undefined);
  await tick(0);
  await tick(3_999);
  expect(calls).toHaveLength(1);
  await tick(1);
  expect(calls).toHaveLength(2);
});

// ---- A lost reply, for each family ----

test("an operation of /api/v1 whose reply was lost is found by its key, and the request is not sent again", async () => {
  const { calls, changes, fates, operations, rest } = tracker();
  fates.push("lost");
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  // The work is found at the first look.
  expect(tracked.get()).toMatchObject({ state: "running", handle: { id: "w1" } });
  expect(calls[1]).toMatchObject({
    method: "GET",
    path: "/projects/p/operations",
    query: { idempotency_key: tracked.get().key },
  });
  await tick(2_000);
  expect(tracked.get().state).toBe("succeeded");
  expect(changes()).toEqual(["POST /projects/p/databases"]);
});

test("while what happened is not known the state says so, and a look that gets no answer is made again", async () => {
  const { changes, failing, fates, operations, rest } = tracker();
  fates.push("lost");
  failing.find.push(unansweredProblem("rest", "network"), unansweredProblem("rest", "network"));
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "unknown", handle: null, problem: { code: "timeout" } });
  await tick(1_000);
  expect(tracked.get().state).toBe("unknown");
  await tick(1_000);
  expect(tracked.get()).toMatchObject({ state: "running", problem: null });
  expect(changes()).toEqual(["POST /projects/p/databases"]);
});

test("a request that never arrived is a failure only after its key is looked for twice", async () => {
  const { calls, changes, fates, operations, rest } = tracker();
  fates.push("dropped");
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  expect(tracked.get().state).toBe("unknown");
  expect(calls.filter((call) => call.surface === "rest" && call.method === "GET")).toHaveLength(1);
  await tick(1_999);
  expect(tracked.get().state).toBe("unknown");
  await tick(1);
  expect(tracked.get()).toMatchObject({ state: "failed", uncertain: false, problem: { code: "network" } });
  expect(calls.filter((call) => call.surface === "rest" && call.method === "GET")).toHaveLength(2);
  // It was sent once, and it is the person who sends it again.
  expect(changes()).toEqual(["POST /projects/p/databases"]);
});

test("a look that is refused ends in a failure that says the outcome is not known", async () => {
  const { failing, fates, operations, rest } = tracker();
  fates.push("lost");
  failing.find.push(restProblem(403, { code: "not_permitted", title: "Not allowed" }));
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "failed", uncertain: true, problem: { code: "not_permitted" } });
});

test("a statement whose reply was lost is asked about by sending it again with its key, which makes no second statement", async () => {
  const { calls, fates, operations, rest, work } = tracker();
  fates.push("lost");
  const run = { branch_id: "br_1", sql: "select 1", read_only: true, max_rows: 100, timeout_ms: 1000 };
  const tracked = operations.start(statementOperation(rest, "p"), run);
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { id: "w1" } });
  const posts = calls.filter((call) => call.surface === "rest" && call.method === "POST");
  expect(posts).toHaveLength(2);
  expect(posts.map((call) => (call.surface === "rest" ? call.idempotencyKey : null))).toEqual([
    tracked.get().key,
    tracked.get().key,
  ]);
  expect(posts[1]).toMatchObject({ body: run });
  expect(work.size).toBe(1);
  await tick(2_000);
  expect(tracked.get().state).toBe("succeeded");
});

test("an environment change whose reply was lost is found by its key", async () => {
  const { changes, fates, operations, workspace } = tracker();
  fates.push("lost");
  const expected = { manifest: "m", lock: "l" };
  const tracked = operations.start(environmentOperation(workspace), {
    start: "manage",
    expected,
    change: { kind: "add", requirement: "polars" },
    offline: false,
  });
  await tick(0);
  // A 503 from the older routes: the daemon was late, and may have done it.
  expect(tracked.get()).toMatchObject({ state: "running", handle: { id: "w1", state: "preparing" } });
  await tick(2_000);
  expect(tracked.get()).toMatchObject({ state: "succeeded", handle: { state: "ready" } });
  expect(changes()).toEqual(["environment manage"]);
});

test("an apply whose reply was lost is found by its key, and one that never arrived is not applied behind the person's back", async () => {
  const { changes, fates, operations, workspace } = tracker();
  const plan = { digest: "d1" } as ProjectPlan;
  fates.push("lost");
  const first = operations.start(projectApply(workspace, { kind: "current" }), plan);
  await tick(0);
  expect(first.get()).toMatchObject({ state: "running", handle: { id: "w1" } });
  await tick(2_000);
  expect(first.get().state).toBe("succeeded");

  fates.push("dropped");
  const second = operations.start(projectApply(workspace, { kind: "current" }), plan);
  await tick(2_000);
  expect(second.get()).toMatchObject({ state: "failed", uncertain: false });
  expect(changes()).toEqual(["project apply", "project apply"]);
});

test("a publication whose reply was lost is asked about by publishing again with the same key and fields", async () => {
  const { calls, fates, operations, work, workspace } = tracker();
  fates.push("lost");
  const args = { epoch_id: "e1", expected_preview: "h", expected_source_revision: 7, expected_binding_revision: 2 };
  const tracked = operations.start(publication(workspace), args);
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { state: "registering" } });
  const sent = calls.map((call) => (call.surface === "workspace" ? (call.body as { command: object }).command : null));
  expect(sent).toEqual([
    { action: "publish", ...args, key: tracked.get().key },
    { action: "publish", ...args, key: tracked.get().key },
  ]);
  expect(work.size).toBe(1);
  await tick(2_000);
  expect(tracked.get()).toMatchObject({ state: "succeeded", handle: { state: "published" } });
});

// Work in two steps whose poll is what keeps it alive, as a governed
// execution's is. This is the tracker's rule, over a stand-in: the family
// itself is tested with the governed commands, in ../control.
function governed(lose: { start: boolean }) {
  const log: string[] = [];
  const executions = new Map<string, { id: string; key: string; started: boolean; polls: number }>();
  const family: OperationFamily<{ id: string; state: string }, { revision: string }> = {
    name: "execution",
    heartbeatMs: 30_000,
    submit: async (key, args) => {
      log.push(`admit ${args.revision}`);
      const execution = { id: "ex1", key, started: false, polls: 0 };
      executions.set(key, execution);
      log.push("start");
      execution.started = true;
      if (lose.start) throw unansweredProblem("control", "timeout");
      return { handle: { id: execution.id, state: "running" }, retryAfterMs: 120_000 };
    },
    id: (handle) => handle.id,
    phase: (handle) => (handle.state === "running" ? "running" : "succeeded"),
    status: async (id) => {
      log.push("poll");
      const execution = [...executions.values()].find((each) => each.id === id);
      if (!execution) throw new Error("no such execution");
      execution.polls++;
      // Long work, so that the heartbeat is what is seen.
      return { handle: { id, state: execution.polls >= 4 ? "finished" : "running" }, retryAfterMs: 120_000 };
    },
    find: async (key) => {
      log.push("executions");
      const execution = executions.get(key);
      return execution?.started ? { id: execution.id, state: "running" } : null;
    },
  };
  return { family, log };
}

test("work in two steps whose second was lost is looked for by its key, and its first is not sent twice", async () => {
  const { operations } = tracker();
  const { family, log } = governed({ start: true });
  const tracked = operations.start(family, { revision: "r1" });
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { id: "ex1" } });
  expect(log).toEqual(["admit r1", "start", "executions"]);
});

test("a poll that is a heartbeat is no slower than the family says, whatever the server asks, and is not stopped by a hidden tab", async () => {
  const { operations } = tracker();
  const { family, log } = governed({ start: false });
  const tracked = operations.start(family, { revision: "r1" });
  await tick(0);
  // The server asked for two minutes; the lease is 30 s.
  await tick(29_999);
  expect(log.filter((entry) => entry === "poll")).toHaveLength(0);
  await tick(1);
  expect(log.filter((entry) => entry === "poll")).toHaveLength(1);

  act(() => focusManager.setFocused(false));
  await tick(60_000);
  expect(log.filter((entry) => entry === "poll")).toHaveLength(3);
  await tick(30_000);
  expect(tracked.get().state).toBe("succeeded");
});

// ---- Following ----

test("an operation is not asked about while the tab is hidden, and is caught up on when it is shown", async () => {
  const { calls, operations, rest } = tracker();
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  act(() => focusManager.setFocused(false));
  await tick(60_000);
  expect(calls).toHaveLength(1);
  expect(tracked.get().state).toBe("running");
  act(() => focusManager.setFocused(true));
  await tick(0);
  expect(calls).toHaveLength(2);
  // A minute in, it is asked about every five seconds.
  await tick(4_999);
  expect(calls).toHaveLength(2);
  await tick(1);
  expect(tracked.get().state).toBe("succeeded");
});

test("a poll that gets no answer goes on; one that is refused ends in a failure of unknown outcome", async () => {
  const { failing, operations, rest } = tracker();
  failing.status.push(unansweredProblem("rest", "network"), unansweredProblem("rest", "timeout"));
  const patient = operations.start(createDatabase(rest), "a");
  await tick(2_000);
  expect(patient.get()).toMatchObject({ state: "running", handle: { id: "w1" } });
  await tick(2_000);
  expect(patient.get().state).toBe("succeeded");

  failing.status.push(restProblem(404, { code: "not_found", title: "No such operation" }));
  const forgotten = operations.start(createDatabase(rest), "b");
  await tick(1_000);
  expect(forgotten.get()).toMatchObject({ state: "failed", uncertain: true, problem: { code: "not_found" } });
});

test("work that is shown in two places has one poll, and work found already over is not asked about", async () => {
  const { calls, operations, rest } = tracker();
  const family = createDatabase(rest) as unknown as OperationFamily<{ id: string; state: string }, never>;
  const running = { id: "w1", state: "running" };
  const first = operations.attach(family, running);
  const second = operations.attach(family, running);
  await tick(1_000);
  // The stand-in has no such work: one poll said so, to both.
  expect(calls).toHaveLength(1);
  expect(first.get().state).toBe("failed");
  expect(second.get().state).toBe("failed");

  const over = operations.attach(family, { id: "w9", state: "succeeded" });
  await tick(10_000);
  expect(over.get()).toMatchObject({ state: "succeeded", key: null });
  expect(calls).toHaveLength(1);
});

test("a cancel is asked for and then the work is asked about; a cancelled operation is not said to have finished", async () => {
  const said: string[] = [];
  const reporter: OperationReporter = {
    started: () => said.push("started"),
    finished: () => said.push("finished"),
    failed: () => said.push("failed"),
    cleared: () => said.push("cleared"),
  };
  const { changes, operations, rest } = tracker({ reporter });
  const tracked = operations.start(createDatabase(rest), "reporting", {
    on: { kind: "database", name: "reporting" },
    started: "Creating…",
    finished: "Created",
    failed: "Could not create",
  });
  await tick(0);
  await tracked.cancel();
  expect(tracked.get().state).toBe("running");
  await tick(0);
  expect(tracked.get().state).toBe("cancelled");
  expect(changes()).toEqual(["POST /projects/p/databases", "POST /projects/p/operations/w1/cancel"]);
  expect(said).toEqual(["started", "cleared"]);
  // Nothing to cancel any more.
  await tracked.cancel();
  expect(changes()).toHaveLength(2);
});

test("a lost session stops every poll", async () => {
  const { calls, listeners, operations, rest } = tracker();
  const tracked = operations.start(createDatabase(rest), "reporting");
  await tick(0);
  for (const listener of listeners) listener(restProblem(401, null));
  await tick(60_000);
  expect(calls).toHaveLength(1);
  expect(tracked.get().state).toBe("running");
});

test("a tracker by itself needs only what makes stale", async () => {
  const made = server();
  const queries = createQueries({ transport: made.transport, onSessionLost: () => {} });
  const alone = createOperationTracker({ change: invalidation(queries.client), newKey: () => "fixed-key" });
  const tracked = alone.start(createDatabase(createRestClient(made.transport)), "a");
  expect(tracked.get().key).toBe("fixed-key");
  await tick(2_000);
  expect(tracked.get().state).toBe("succeeded");
  alone.dispose();
});

// ---- The hook ----

function hook(options: { finishAfter?: number } = {}) {
  const made = server(options);
  const queries = createQueries({ transport: made.transport, onSessionLost: () => {} });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider transport={made.transport} queries={queries}>
      {children}
    </ApiProvider>
  );
  return { ...made, queries, rest: createRestClient(made.transport), wrapper };
}

test("a page sees idle, then busy, then the end, and is told of the end once", async () => {
  const { changes, rest, wrapper } = hook();
  const settled: string[] = [];
  const family = createDatabase(rest);
  const { result } = renderHook(
    () => useOperation(family, { onSettled: (snapshot) => settled.push(snapshot.state) }),
    { wrapper },
  );
  expect(result.current).toMatchObject({ state: "idle", busy: false, handle: null });

  act(() => result.current.start("reporting"));
  expect(result.current).toMatchObject({ state: "submitting", busy: true });
  await act(() => tick(0));
  expect(result.current).toMatchObject({ state: "running", busy: true, handle: { id: "w1" } });
  await act(() => tick(2_000));
  expect(result.current).toMatchObject({ state: "succeeded", busy: false });
  expect(settled).toEqual(["succeeded"]);
  expect(changes()).toEqual(["POST /projects/p/databases"]);

  act(() => result.current.reset());
  expect(result.current.state).toBe("idle");
  expect(settled).toEqual(["succeeded"]);
});

test("a second click is the first one: nothing more is sent while the work is in hand", async () => {
  const { changes, fates, rest, wrapper } = hook();
  const family = createDatabase(rest);
  const { result } = renderHook(() => useOperation(family), { wrapper });
  act(() => {
    result.current.start("reporting");
    result.current.start("reporting");
  });
  await act(() => tick(0));
  act(() => result.current.start("reporting"));
  act(() => result.current.reset());
  expect(result.current.state).toBe("running");
  await act(() => tick(2_000));
  expect(changes()).toEqual(["POST /projects/p/databases"]);

  // Nor while what happened is being found out.
  fates.push("dropped");
  act(() => result.current.start("again"));
  await act(() => tick(0));
  expect(result.current).toMatchObject({ state: "unknown", busy: true });
  act(() => result.current.start("again"));
  await act(() => tick(2_000));
  expect(result.current).toMatchObject({ state: "failed", busy: false, uncertain: false });
  // The first, and the one that was dropped: each sent once.
  expect(changes()).toEqual(["POST /projects/p/databases", "POST /projects/p/databases"]);
});

test("work goes on when the page that started it has gone", async () => {
  const { queries, rest, wrapper, work } = hook();
  const family = createDatabase(rest);
  const { result, unmount } = renderHook(() => useOperation(family), { wrapper });
  act(() => result.current.start("reporting"));
  await act(() => tick(0));
  unmount();
  await tick(2_000);
  expect(work.get("w1")?.polls).toBe(2);

  // A page opened later, shown the work in a list, follows the same thing.
  const again = queries.operations.attach(family as unknown as OperationFamily<{ id: string; state: string }, never>, {
    id: "w1",
    state: "succeeded",
  });
  expect(again.get().state).toBe("succeeded");
});

test("a page shown work that is already running follows it", async () => {
  const { rest, wrapper, work } = hook({ finishAfter: 3 });
  const family = createDatabase(rest);
  // Started somewhere else.
  await rest.call("createDatabase", { path: { project: "p" }, idempotencyKey: "k-other", body: { name: "a" } });
  expect(work.size).toBe(1);
  const running = { id: "w1", kind: "database.create", state: "running" } as Parameters<typeof family.id>[0];
  const { result } = renderHook(() => useOperation(family, { running }), { wrapper });
  await act(() => tick(0));
  expect(result.current).toMatchObject({ state: "running", busy: true, handle: { id: "w1" } });
  await act(() => tick(3_000));
  expect(result.current.state).toBe("succeeded");
});
