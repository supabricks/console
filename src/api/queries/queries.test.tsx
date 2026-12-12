import { focusManager, onlineManager, useMutation } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { ApiProblem, restProblem, unansweredProblem } from "../problem";
import type { Call, Reply, Transport } from "../transport/transport";
import { createQueries, retryRead } from "./client";
import { useApi } from "./context";
import { invalidation, useOverview, useRest, useServerVersion, useWorkspace } from "./hooks";
import { isUnder, keys } from "./keys";
import { POLL, operationPollMs } from "./polling";
import { ApiProvider } from "./provider";

type Answer = (call: Call) => unknown;

// A transport that answers each call from a function, keeps what it was
// asked, and can be told that the session is gone.
function backend(answer: Answer) {
  const calls: Call[] = [];
  const listeners = new Set<(problem: ApiProblem) => void>();
  const transport: Transport = {
    profile: "local",
    request: async <T,>(call: Call) => {
      calls.push(call);
      const value = await answer(call);
      if (value instanceof ApiProblem) throw value;
      const reply = value as Partial<Reply<T>> & { data: T };
      return { status: 200, etag: null, retryAfterMs: null, ...reply };
    },
    onSessionLost: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { calls, listeners, transport };
}

function setup(answer: Answer) {
  const made = backend(answer);
  const lost: ApiProblem[] = [];
  const queries = createQueries({ transport: made.transport, onSessionLost: (problem) => lost.push(problem) });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider transport={made.transport} queries={queries}>
      {children}
    </ApiProvider>
  );
  return { ...made, lost, queries, wrapper };
}

const paths = (calls: Call[]) => calls.map((call) => (call.surface === "rest" ? call.path : call.surface));

afterEach(() => {
  vi.useRealTimers();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

test("a key is its surface, its domain, its path values, then the operation and its query", () => {
  expect(keys.restRead("listBranches", { path: { project: "prj_1", database: "db_1" }, query: { limit: 20 } })).toEqual(
    ["rest", "branches", { project: "prj_1", database: "db_1" }, "listBranches", { limit: 20 }],
  );
  expect(keys.restRead("getServerVersion", {})).toEqual(["rest", "server", {}, "getServerVersion", {}]);
  expect(keys.restDomain("branches", { project: "prj_1" })).toEqual(["rest", "branches", { project: "prj_1" }]);
  expect(keys.workspaceDomain("catalog", "datasets", "owned")).toEqual(["workspace", "catalog", "datasets", "owned"]);
  // A path value is text in a key, however it was given.
  expect(keys.restDomain("tables", { project: "p", branch: 7, schema: undefined })).toEqual([
    "rest",
    "tables",
    { project: "p", branch: "7" },
  ]);
  const key = keys.restRead("getBranch", { path: { project: "p", database: "d", branch: "b" } });
  expect(isUnder(key, { database: "d" })).toBe(true);
  expect(isUnder(key, { database: "other" })).toBe(false);
  expect(isUnder(keys.workspaceDomain("project"), {})).toBe(false);
});

test("a read gives the data and the revision it came with", async () => {
  const { calls, wrapper } = setup(() => ({ data: { id: "db_1", name: "main" }, etag: '"3"' }));
  const { result } = renderHook(
    () => useRest("getDatabase", { path: { project: "prj_1", database: "db_1" } }),
    { wrapper },
  );
  expect(result.current.isPending).toBe(true);
  expect(result.current.etag).toBeNull();
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toMatchObject({ name: "main" });
  expect(result.current.etag).toBe('"3"');
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ surface: "rest", method: "GET", path: "/projects/prj_1/databases/db_1" });
});

test("two readers of the same thing ask once, and a reader of another asks for its own", async () => {
  const { calls, wrapper } = setup((call) => ({ data: { path: call.surface === "rest" ? call.path : "" } }));
  const { result } = renderHook(
    () => [
      useRest("listDatabases", { path: { project: "prj_1" } }),
      useRest("listDatabases", { path: { project: "prj_1" } }),
      useRest("listDatabases", { path: { project: "prj_2" } }),
    ],
    { wrapper },
  );
  await waitFor(() => expect(result.current.every((query) => query.isSuccess)).toBe(true));
  expect(paths(calls).sort()).toEqual(["/projects/prj_1/databases", "/projects/prj_2/databases"]);
});

test("a read nothing waits for any more is given up", async () => {
  let signal: AbortSignal | undefined;
  const { wrapper } = setup((call) => {
    signal = call.signal;
    return new Promise(() => {});
  });
  const { unmount } = renderHook(() => useRest("listProjects", {}), { wrapper });
  await waitFor(() => expect(signal).toBeDefined());
  expect(signal?.aborted).toBe(false);
  unmount();
  expect(signal?.aborted).toBe(true);
});

test("a read that is not enabled asks nothing", async () => {
  const { calls, wrapper } = setup(() => ({ data: {} }));
  const { result, rerender } = renderHook(
    ({ project }: { project: string | undefined }) =>
      useRest("listDatabases", { path: { project: project ?? "" } }, { enabled: project !== undefined }),
    { wrapper, initialProps: { project: undefined as string | undefined } },
  );
  expect(result.current.fetchStatus).toBe("idle");
  expect(calls).toHaveLength(0);
  rerender({ project: "prj_1" });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(paths(calls)).toEqual(["/projects/prj_1/databases"]);
});

test("a poll asks again at its interval, stops while the tab is hidden, and catches up when it is shown", async () => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
  const { calls, wrapper } = setup(() => ({ data: { ready: true } }));
  renderHook(() => useOverviewLike(), { wrapper });
  await vi.advanceTimersByTimeAsync(0);
  expect(calls).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(POLL.runtime);
  expect(calls).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(POLL.runtime);
  expect(calls).toHaveLength(3);

  act(() => focusManager.setFocused(false));
  await vi.advanceTimersByTimeAsync(POLL.runtime * 6);
  expect(calls).toHaveLength(3);

  act(() => focusManager.setFocused(true));
  await vi.advanceTimersByTimeAsync(0);
  expect(calls).toHaveLength(4);
  await vi.advanceTimersByTimeAsync(POLL.runtime);
  expect(calls).toHaveLength(5);
});

// A poll of an older command, as the overview's is.
function useOverviewLike() {
  return useWorkspace(["environment", "inspect"], (workspace, options) => workspace.environment.inspect(options), {
    pollMs: POLL.runtime,
  });
}

test("a poll that is a function of what was read stops when it says so, and no poll runs with nothing on screen", async () => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
  let state = "running";
  const { calls, wrapper } = setup(() => ({ data: { state } }));
  const { unmount } = renderHook(
    () =>
      useRest(
        "getOperation",
        { path: { project: "prj_1", operation: "op_1" } },
        { pollMs: (data) => (data?.state === "running" ? 1_000 : false), staleMs: 0 },
      ),
    { wrapper },
  );
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(calls).toHaveLength(2);
  state = "succeeded";
  await vi.advanceTimersByTimeAsync(1_000);
  expect(calls).toHaveLength(3);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(calls).toHaveLength(3);

  state = "running";
  unmount();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(calls).toHaveLength(3);
});

test("the overview is the shared poll of the runtime, and the server's version is read once", async () => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
  const overview = {
    api_version: 1,
    project: { id: "p", name: "sales" },
    deployment: { deployment_id: "d" },
    branches: [],
    capabilities: { overview: true },
  };
  const { calls, wrapper } = setup((call) =>
    call.surface === "workspace" ? { data: overview } : { data: { version: "0.1.0", profile: "local" } },
  );
  const { result } = renderHook(() => ({ overview: useOverview(), version: useServerVersion() }), { wrapper });
  await vi.advanceTimersByTimeAsync(0);
  expect(result.current.overview.data?.project.name).toBe("sales");
  expect(result.current.version.data?.profile).toBe("local");
  await vi.advanceTimersByTimeAsync(POLL.runtime * 3);
  expect(paths(calls).filter((path) => path === "workspace")).toHaveLength(4);
  expect(paths(calls).filter((path) => path === "/server/version")).toHaveLength(1);
});

test("a read that got no answer is asked once more; one that was answered is not", async () => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
  const answers: unknown[] = [unansweredProblem("rest", "network"), { data: { items: [] } }];
  const first = setup(() => answers.shift());
  const read = renderHook(() => useRest("listProjects", {}), { wrapper: first.wrapper });
  await vi.advanceTimersByTimeAsync(0);
  expect(first.calls).toHaveLength(1);
  expect(read.result.current.isPending).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(1_000));
  expect(first.calls).toHaveLength(2);
  // The cache tells its readers a turn later.
  await act(() => vi.advanceTimersByTimeAsync(10));
  expect(read.result.current.isSuccess).toBe(true);

  const refused = setup(() => restProblem(404, { code: "not_found", title: "No such database" }));
  const missing = renderHook(
    () => useRest("getDatabase", { path: { project: "prj_1", database: "db_9" } }),
    { wrapper: refused.wrapper },
  );
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  expect(refused.calls).toHaveLength(1);
  expect(missing.result.current.error).toMatchObject({ code: "not_found", status: 404 });

  expect(retryRead(0, unansweredProblem("rest", "timeout"))).toBe(true);
  expect(retryRead(1, unansweredProblem("rest", "timeout"))).toBe(false);
  expect(retryRead(0, restProblem(503, { code: "unavailable" }))).toBe(false);
  expect(retryRead(0, restProblem(401, null))).toBe(false);
  expect(retryRead(0, new Error("a fault in the page"))).toBe(false);
});

test("a change is never sent again, whatever went wrong", async () => {
  vi.useFakeTimers();
  const { calls, wrapper } = setup(() => unansweredProblem("rest", "network"));
  const { result } = renderHook(
    () => {
      const { rest } = useApi();
      return useMutation({
        mutationFn: (name: string) =>
          rest.call("createDatabase", { path: { project: "prj_1" }, idempotencyKey: "key-1", body: { name } }),
      });
    },
    { wrapper },
  );
  act(() => result.current.mutate("reporting"));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(result.current.isError).toBe(true);
  expect(result.current.error).toMatchObject({ code: "network" });
  expect(calls).toHaveLength(1);
});

test("a browser that says it is offline still reaches the console", async () => {
  onlineManager.setOnline(false);
  const { calls, wrapper } = setup(() => ({ data: { items: [] } }));
  const { result } = renderHook(() => useRest("listProjects", {}), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(calls).toHaveLength(1);
});

test("a session found gone by a read empties the cache and is told once", async () => {
  let answer: unknown = { data: { items: [] } };
  const { lost, queries, wrapper } = setup(() => answer);
  const { result } = renderHook(
    () => [useRest("listProjects", {}), useRest("listDatabases", { path: { project: "prj_1" } })],
    { wrapper },
  );
  await waitFor(() => expect(result.current.every((query) => query.isSuccess)).toBe(true));
  expect(queries.client.getQueryCache().getAll()).toHaveLength(2);

  answer = restProblem(401, { code: "unauthorized", title: "The session has ended" });
  await act(() => queries.client.invalidateQueries());
  await waitFor(() => expect(lost).toHaveLength(1));
  expect(lost[0]).toMatchObject({ status: 401 });
  // What was read is not kept for whoever signs in next.
  expect(queries.client.getQueryData(keys.restRead("listProjects", {}))).toBeUndefined();
});

test("a session the transport finds gone is the same loss, and a session opened again can be lost again", () => {
  const { listeners, lost, queries } = setup(() => ({ data: null }));
  const gone = restProblem(401, null);
  queries.client.setQueryData(keys.restRead("listProjects", {}), { data: { items: [] } });
  for (const listener of listeners) listener(gone);
  for (const listener of listeners) listener(gone);
  expect(lost).toEqual([gone]);
  expect(queries.client.getQueryCache().getAll()).toHaveLength(0);

  queries.resume();
  for (const listener of listeners) listener(gone);
  expect(lost).toHaveLength(2);

  queries.dispose();
  expect(listeners.size).toBe(0);
});

test("an overview this console cannot read is a lost session too, though the transport saw nothing wrong", async () => {
  const { lost, wrapper } = setup(() => ({ data: { api_version: 1, capabilities: {} } }));
  renderHook(() => useOverview(), { wrapper });
  await waitFor(() => expect(lost).toHaveLength(1));
  expect(lost[0]).toMatchObject({ code: "version_mismatch" });
});

test("a failure that is not a lost session is the page's to show", async () => {
  const { lost, wrapper } = setup(() => restProblem(403, { code: "not_permitted", title: "Not allowed" }));
  const { result } = renderHook(() => useRest("listProjects", {}), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.error?.code).toBe("not_permitted");
  expect(lost).toHaveLength(0);
});

test("a change makes stale what it names: a domain, a domain under a path, everything under a path, an older command", async () => {
  const { queries } = setup(() => ({ data: null }));
  const { client } = queries;
  const all = {
    branchesOfDb1: keys.restRead("listBranches", { path: { project: "p", database: "db_1" } }),
    branchOfDb1: keys.restRead("getBranch", { path: { project: "p", database: "db_1", branch: "br_1" } }),
    branchesOfDb2: keys.restRead("listBranches", { path: { project: "p", database: "db_2" } }),
    databases: keys.restRead("listDatabases", { path: { project: "p" } }),
    tablesOfDb1: keys.restRead("listTables", { path: { project: "p", database: "db_1", branch: "br_1" } }),
    environment: keys.workspaceDomain("environment", "inspect"),
    owned: keys.workspaceDomain("catalog", "datasets", "owned"),
    assets: keys.workspaceDomain("catalog", "metadata", "list"),
  };
  const fresh = () => {
    for (const key of Object.values(all)) client.setQueryData(key, { data: 1 });
  };
  const stale = () =>
    Object.entries(all)
      .filter(([, key]) => client.getQueryState(key)?.isInvalidated)
      .map(([name]) => name);
  const change = invalidation(client);

  fresh();
  await change.domain("branches");
  expect(stale()).toEqual(["branchesOfDb1", "branchOfDb1", "branchesOfDb2"]);

  fresh();
  await change.domain("branches", { database: "db_1" });
  expect(stale()).toEqual(["branchesOfDb1", "branchOfDb1"]);

  fresh();
  await change.under({ project: "p", database: "db_1" });
  expect(stale()).toEqual(["branchesOfDb1", "branchOfDb1", "tablesOfDb1"]);

  fresh();
  await change.workspace("catalog", "datasets");
  expect(stale()).toEqual(["owned"]);

  fresh();
  await change.workspace("catalog");
  expect(stale()).toEqual(["owned", "assets"]);

  fresh();
  await change.everything();
  expect(stale()).toHaveLength(8);
});

test("a running operation is asked about every second at first, then less often, or when the server says", () => {
  expect(operationPollMs(0)).toBe(1_000);
  expect(operationPollMs(9_999)).toBe(1_000);
  expect(operationPollMs(10_000)).toBe(2_000);
  expect(operationPollMs(59_999)).toBe(2_000);
  expect(operationPollMs(60_000)).toBe(5_000);
  expect(operationPollMs(0, 3_000)).toBe(3_000);
  // The server's word is kept within reason.
  expect(operationPollMs(0, 0)).toBe(500);
  expect(operationPollMs(0, 3_600_000)).toBe(30_000);
});

test("a hook outside the provider says what is missing", () => {
  expect(() => renderHook(() => useApi())).toThrow("useApi needs an ApiProvider above it");
});
