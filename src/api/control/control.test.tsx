import { focusManager } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { governedAccess } from "../capabilities/context";
import { RUN_HEARTBEAT_MS, governedExecution } from "../operations/families";
import type { GovernedRunArgs } from "../operations/families";
import { ApiProblem, outcomeUnknown } from "../problem";
import { createQueries } from "../queries/client";
import { useControl, useInvalidate } from "../queries/hooks";
import { ApiProvider } from "../queries/provider";
import { createGovernedTransport } from "../transport/governed";
import { createLocalTransport } from "../transport/local";
import { createControlClient } from "./client";
import type { Execution, RunDataset } from "./executions";

// ---- A stand-in for a governed server ----
//
// It is written from the platform's source: one endpoint, a command refused
// when it has a field the server does not read, every refusal the same
// sentence, a change answered from its key when the key and fields are the
// same, and a run that is stopped when it is not asked about for 30 s.

const REFUSED =
  "Action denied or state changed. Refresh and ask an administrator to review the project role, data grant, source revision and execution permission.";
const DEPLOYMENT = "0f0e0d0c-0b0a-4908-8706-050403020100";
const CSRF = "c".repeat(64);
const LEASE_MS = 30_000;

type Fate = "lost" | "dropped" | "refused";
type Command = Record<string, unknown> & { action: string };

interface Run {
  record: Execution;
  datasets: RunDataset[] | null;
  asked: number;
  polls: number;
  ready: number;
}

class Refusal extends Error {}

function governed(options: { finishAfter?: number; exitCode?: number; preparingMs?: number } = {}) {
  const finishAfter = options.finishAfter ?? 2;
  const state = {
    policy: 4,
    roles: [{ subject: "principal:alice", role: "administrator" }],
    heads: new Map([["daily.sql", "rev-1"]]),
    revisions: new Map([["rev-1", { asset: "daily.sql", kind: "sql", contents: "select 1" }]]),
    runs: new Map<string, Run>(),
    receipts: new Map<string, { digest: string; reply: unknown }>(),
    // No room for another run.
    full: false,
  };
  // The commands as they arrived, by name, and the times of every start
  // and poll that was answered.
  const seen: { name: string; command: Command }[] = [];
  const asked: number[] = [];
  const fates = new Map<string, Fate[]>();

  const only = (command: Record<string, unknown>, ...fields: string[]) => {
    const has = Object.keys(command).sort().join();
    if (has !== [...fields].sort().join()) throw new Refusal(`fields: ${has}`);
  };
  const project = () => ({
    deployment_id: DEPLOYMENT,
    name: "sales",
    target: "local",
    policy_revision: state.policy,
    workload_launch_enabled: false,
    isolated_execution: "operator_opt_in",
  });
  const policy = () => ({
    deployment_id: DEPLOYMENT,
    policy_revision: state.policy,
    roles: state.roles,
    grants: [],
    data_grants: [],
  });
  // What the daemon does every 200 ms: a run nobody asks about is stopped,
  // and so is one whose policy has moved or that was cancelled.
  const tick = (run: Run) => {
    const { record } = run;
    if (record.runtime_state === "preparing" && Date.now() >= run.ready) record.runtime_state = "running";
    if (record.runtime_state !== "running") return;
    if (Date.now() - run.asked > LEASE_MS || record.state === "cancelled" || record.policy_revision !== state.policy)
      record.runtime_state = "failed";
  };
  const runOf = (id: unknown): Run => {
    const run = state.runs.get(String(id));
    if (!run) throw new Refusal("no such run");
    tick(run);
    return run;
  };
  const recordOf = (run: Run): Execution => ({
    ...run.record,
    runtime_started: run.record.runtime_state === "running" || run.record.runtime_state === "finished",
  });
  const live = (run: Run) => {
    const { record } = run;
    if (record.state !== "admitted" || record.policy_revision !== state.policy) throw new Refusal("not live");
  };
  const answer = (run: Run) => {
    live(run);
    if (run.record.runtime_state !== "running" && run.record.runtime_state !== "finished") throw new Refusal("not running");
    if (run.record.runtime_state === "running") {
      run.asked = Date.now();
      asked.push(run.asked);
      if (++run.polls >= finishAfter) run.record.runtime_state = "finished";
    }
    const finished = run.record.runtime_state === "finished";
    return {
      id: run.record.id,
      state: run.record.runtime_state,
      lease_ms: LEASE_MS,
      datasets: run.datasets,
      result: finished ? { exit_code: options.exitCode ?? 0, output: '{"type":"stream","content":{"text":"1"}}\n' } : null,
    };
  };

  // A change: answered from its key when the key and fields are the same,
  // refused when the key was used for other fields or the policy has moved.
  const change = (command: Command, effect: () => unknown) => {
    const digest = JSON.stringify(Object.entries(command).sort(([a], [b]) => a.localeCompare(b)));
    const before = state.receipts.get(String(command.key));
    if (before) {
      if (before.digest !== digest) throw new Refusal("key reused");
      return before.reply;
    }
    if (command.expected_policy !== state.policy) throw new Refusal("policy moved");
    const reply = structuredClone(effect());
    state.receipts.set(String(command.key), { digest, reply });
    return reply;
  };

  function perform(command: Command): unknown {
    switch (command.action) {
      case "projects":
        only(command, "action");
        return { api_version: 1, projects: [project()] };
      case "project":
        only(command, "action", "deployment");
        return project();
      case "policy":
        only(command, "action", "deployment");
        return policy();
      case "set_role":
        only(command, "action", "deployment", "subject", "role", "expected_policy", "key");
        only(command.subject as Record<string, unknown>, "kind", "id");
        return change(command, () => {
          const subject = command.subject as { kind: string; id: string };
          const text = `${subject.kind}:${subject.id}`;
          state.roles = state.roles.filter((each) => each.subject !== text);
          if (command.role !== null) state.roles.push({ subject: text, role: String(command.role) });
          state.policy++;
          return policy();
        });
      case "sources":
        only(command, "action", "deployment");
        return {
          sources: [...state.heads].map(([asset, revision]) => ({ asset, revision, kind: state.revisions.get(revision)!.kind })),
          policy_revision: state.policy,
        };
      case "source": {
        only(command, "action", "deployment", "revision");
        const source = state.revisions.get(String(command.revision));
        if (!source) throw new Refusal("no such revision");
        return { revision: command.revision, ...source };
      }
      case "save_source":
        only(command, "action", "deployment", "asset", "kind", "contents", "expected_head", "expected_policy", "key");
        return change(command, () => {
          const asset = String(command.asset);
          if ((state.heads.get(asset) ?? null) !== command.expected_head) throw new Refusal("head moved");
          const revision = `rev-${state.revisions.size + 1}`;
          state.revisions.set(revision, { asset, kind: String(command.kind), contents: String(command.contents) });
          state.heads.set(asset, revision);
          return { revision, asset, policy_revision: state.policy };
        });
      case "admit_execution":
        only(command, "action", "deployment", "source_revision", "effective_principal", "expected_policy", "key");
        return change(command, () => {
          if (!state.revisions.has(String(command.source_revision))) throw new Refusal("no such revision");
          const record: Execution = {
            id: `ex-${state.runs.size + 1}`,
            deployment_id: DEPLOYMENT,
            actor_id: "alice",
            effective_principal_id: String(command.effective_principal ?? "alice"),
            source_revision: String(command.source_revision),
            policy_revision: state.policy,
            state: "admitted",
            runtime_started: false,
            runtime_state: null,
          };
          state.runs.set(record.id, { record, datasets: null, asked: 0, polls: 0, ready: 0 });
          return recordOf(state.runs.get(record.id)!);
        });
      case "executions":
        only(command, "action", "deployment");
        return { executions: [...state.runs.keys()].map((id) => recordOf(runOf(id))) };
      case "execution":
        only(command, "action", "deployment", "id");
        return recordOf(runOf(command.id));
      case "stop_execution":
        only(command, "action", "deployment", "id", "expected_policy", "key");
        return change(command, () => {
          const stopped = runOf(command.id);
          stopped.record.state = "cancelled";
          return recordOf(stopped);
        });
      case "runtime": {
        only(command, "action", "deployment", "command");
        const inner = command.command as Command;
        const started = runOf(inner.id);
        if (inner.action === "poll") {
          only(inner, "action", "id");
          return answer(started);
        }
        only(inner, "action", "id", "datasets");
        const datasets = inner.datasets as RunDataset[];
        for (const dataset of datasets) only({ ...dataset }, "publication", "publication_revision", "table");
        live(started);
        if (started.record.runtime_state !== null) {
          // Sent again: a poll, when it is the same start.
          if (JSON.stringify(started.datasets) !== JSON.stringify(datasets)) throw new Refusal("another start");
          return answer(started);
        }
        if (state.full) throw new Refusal("no room");
        started.datasets = datasets;
        started.asked = Date.now();
        asked.push(started.asked);
        started.ready = Date.now() + (options.preparingMs ?? 0);
        started.record.runtime_state = options.preparingMs === undefined ? "running" : "preparing";
        return answer(started);
      }
      case "workspace":
        only(command, "action", "command");
        only(command.command as Record<string, unknown>, "action");
        return {
          identity: { api_version: 1, realm_id: "r", actor_id: "alice", effective_principal_id: "alice", channel: "browser", scopes: ["project:control"], expires_ms: 1_800_000_000_000 },
          label: "Alice Example",
          realm_administrator: true,
          authorization: "governed",
        };
      default:
        throw new Refusal(`unknown action ${command.action}`);
    }
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  const fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (String(input) === "/auth/v1/context")
      return json({ authenticated: true, context: { actor_id: "alice", expires_ms: 1_800_000_000_000 }, csrf: CSRF, transport: "tls" });
    const headers = init.headers as Record<string, string>;
    if (String(input) !== "/auth/v1/control" || init.method !== "POST" || headers["Content-Type"] !== "application/json")
      return json({ error: "Request refused" }, 403);
    const command = JSON.parse(String(init.body)) as Command;
    const inner = command.command as Command | undefined;
    const name = command.action === "runtime" ? `runtime.${inner!.action}` : command.action;
    seen.push({ name, command });
    const fate = fates.get(name)?.shift();
    if (fate === "dropped") throw new TypeError("Failed to fetch");
    if (fate === "refused" || headers["X-CSRF-Token"] !== CSRF) return json({ error: REFUSED }, 403);
    try {
      const reply = perform(command);
      if (fate === "lost") throw new TypeError("Failed to fetch");
      return json(reply);
    } catch (error) {
      if (error instanceof Refusal) return json({ error: REFUSED }, 403);
      throw error;
    }
  };

  const transport = createGovernedTransport({ fetch: fetch as typeof globalThis.fetch });
  return {
    state,
    seen,
    asked,
    transport,
    control: createControlClient(transport),
    names: () => seen.map((each) => each.name),
    // What becomes of the next command of this name.
    fate: (name: string, ...next: Fate[]) => fates.set(name, [...(fates.get(name) ?? []), ...next]),
  };
}

async function opened(options?: Parameters<typeof governed>[0]) {
  const made = governed(options);
  await made.transport.open();
  const queries = createQueries({ transport: made.transport, onSessionLost: () => {} });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider transport={made.transport} queries={queries}>
      {children}
    </ApiProvider>
  );
  return { ...made, queries, operations: queries.operations, wrapper };
}

const problem = async (promise: Promise<unknown>): Promise<ApiProblem> => {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(ApiProblem);
  return error as ApiProblem;
};

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
});
afterEach(() => {
  vi.useRealTimers();
  focusManager.setFocused(undefined);
});

// ---- The commands ----

test("every command is sent with the fields the server reads and no other", async () => {
  // The stand-in refuses a command with any other set of fields, as the
  // server does.
  const { control, names } = await opened();
  const projects = await control.projects.list();
  expect(projects).toMatchObject([{ deployment_id: DEPLOYMENT, name: "sales", policy_revision: 4 }]);
  expect(await control.projects.get(DEPLOYMENT)).toEqual(projects[0]);
  expect((await control.projects.policy(DEPLOYMENT)).roles).toEqual([{ subject: "principal:alice", role: "administrator" }]);
  expect(await control.identity()).toMatchObject({ label: "Alice Example", realm_administrator: true });
  expect((await control.sources.list(DEPLOYMENT)).sources).toEqual([{ asset: "daily.sql", revision: "rev-1", kind: "sql" }]);
  expect(await control.sources.get(DEPLOYMENT, "rev-1")).toMatchObject({ asset: "daily.sql", contents: "select 1" });
  const saved = await control.sources.save(DEPLOYMENT, {
    asset: "weekly.sql",
    kind: "sql",
    contents: "select 7",
    expected_head: null,
    expected_policy: 4,
    key: "save-1",
  });
  expect(saved).toEqual({ revision: "rev-2", asset: "weekly.sql", policy_revision: 4 });
  const admitted = await control.executions.admit(DEPLOYMENT, {
    source_revision: "rev-2",
    effective_principal: null,
    expected_policy: 4,
    key: "run-1",
  });
  expect(admitted).toMatchObject({ id: "ex-1", state: "admitted", runtime_state: null });
  const datasets = [{ publication: "pub", publication_revision: 2, table: "t" }];
  expect(await control.executions.start(DEPLOYMENT, "ex-1", datasets)).toMatchObject({ state: "running", datasets, lease_ms: 30_000 });
  expect(await control.executions.poll(DEPLOYMENT, "ex-1")).toMatchObject({ state: "finished", result: { exit_code: 0 } });
  expect(await control.executions.list(DEPLOYMENT)).toMatchObject([{ id: "ex-1", runtime_state: "finished" }]);
  expect(await control.executions.get(DEPLOYMENT, "ex-1")).toMatchObject({ runtime_started: true });
  expect(await control.executions.stop(DEPLOYMENT, "ex-1", { expected_policy: 4, key: "stop-1" })).toMatchObject({
    state: "cancelled",
    runtime_state: "finished",
  });
  const changed = await control.projects.setRole(DEPLOYMENT, {
    subject: { kind: "group", id: "analysts" },
    role: "viewer",
    expected_policy: 4,
    key: "role-1",
  });
  expect(changed).toMatchObject({ policy_revision: 5 });
  expect(changed.roles).toContainEqual({ subject: "group:analysts", role: "viewer" });
  expect(names()).toEqual([
    "projects", "project", "policy", "workspace", "sources", "source", "save_source", "admit_execution",
    "runtime.start", "runtime.poll", "executions", "execution", "stop_execution", "set_role",
  ]);
});

test("what a caller passes beyond a command's fields does not travel", async () => {
  const { control, seen } = await opened();
  // A row of a table, say, given as the change.
  const more = { subject: { kind: "principal", id: "bob", label: "Bob" }, role: null, expected_policy: 4, key: "k-000001", note: "x" };
  await control.projects.setRole(DEPLOYMENT, more as never);
  expect(seen.at(-1)!.command).toEqual({
    action: "set_role",
    deployment: DEPLOYMENT,
    subject: { kind: "principal", id: "bob" },
    role: null,
    expected_policy: 4,
    key: "k-000001",
  });
  const datasets = [{ publication: "pub", publication_revision: 1, table: "t", name: "orders" }];
  await control.executions.admit(DEPLOYMENT, { source_revision: "rev-1", effective_principal: null, expected_policy: 5, key: "k-000002" });
  await control.executions.start(DEPLOYMENT, "ex-1", datasets);
  expect(seen.at(-1)!.command.command).toEqual({
    action: "start",
    id: "ex-1",
    datasets: [{ publication: "pub", publication_revision: 1, table: "t" }],
  });
});

test("a refusal is the server's one sentence, whatever its cause, and is an answer", async () => {
  const { control } = await opened();
  const stale = await problem(
    control.sources.save(DEPLOYMENT, { asset: "daily.sql", kind: "sql", contents: "select 2", expected_head: null, expected_policy: 4, key: "save-2" }),
  );
  const moved = await problem(
    control.projects.setRole(DEPLOYMENT, { subject: { kind: "group", id: "g" }, role: "editor", expected_policy: 3, key: "role-2" }),
  );
  const missing = await problem(control.executions.get(DEPLOYMENT, "ex-404"));
  for (const refused of [stale, moved, missing]) {
    expect(refused).toMatchObject({ status: 403, code: "not_permitted", title: REFUSED, surface: "control" });
    expect(outcomeUnknown(refused)).toBe(false);
  }
});

test("a change sent again with its key is answered as it was the first time, and made once", async () => {
  const { control, state } = await opened();
  const save = { asset: "daily.sql", kind: "sql", contents: "select 2", expected_head: "rev-1", expected_policy: 4, key: "save-3" } as const;
  const first = await control.sources.save(DEPLOYMENT, save);
  expect(await control.sources.save(DEPLOYMENT, save)).toEqual(first);
  expect(state.revisions.size).toBe(2);
});

test("a local console has the commands and no server for them", async () => {
  const fetch = vi.fn();
  const control = createControlClient(createLocalTransport({ fetch: fetch as unknown as typeof globalThis.fetch }));
  expect(await problem(control.projects.list())).toMatchObject({ code: "unavailable_in_profile", surface: "control" });
  expect(fetch).not.toHaveBeenCalled();
});

test("the person's role is the project's, and administering the installation is their identity's", () => {
  expect(governedAccess({ my_role: "editor" }, { realm_administrator: false })).toEqual({ role: "editor", installationAdmin: false });
  expect(governedAccess({ my_role: null }, { realm_administrator: true })).toEqual({ role: null, installationAdmin: true });
});

// ---- Reading ----

test("a read of a governed command is kept under its domain and project, and asked again when that is made stale", async () => {
  const { names, wrapper } = await opened();
  const { result } = renderHook(
    () => ({
      sources: useControl(["sources", DEPLOYMENT], (control, call) => control.sources.list(DEPLOYMENT, call)),
      policy: useControl(["policy", DEPLOYMENT], (control, call) => control.projects.policy(DEPLOYMENT, call)),
      invalidate: useInvalidate(),
    }),
    { wrapper },
  );
  await act(() => tick(0));
  expect(result.current.sources.data?.sources).toHaveLength(1);
  expect(result.current.policy.data?.policy_revision).toBe(4);
  expect(names()).toEqual(["sources", "policy"]);
  await act(async () => {
    await result.current.invalidate.control("sources", DEPLOYMENT);
  });
  expect(names()).toEqual(["sources", "policy", "sources"]);
  await act(async () => {
    await result.current.invalidate.control("sources", "another-project");
  });
  expect(names()).toHaveLength(3);
});

// ---- A run ----

const ARGS: GovernedRunArgs = {
  source_revision: "rev-1",
  effective_principal: null,
  expected_policy: 4,
  datasets: [{ publication: "pub", publication_revision: 2, table: "t" }],
};

test("a run is admitted with the key, started, and polled until it finishes", async () => {
  const { control, names, operations, queries, seen } = await opened();
  const stale = vi.spyOn(queries.client, "invalidateQueries");
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(0);
  expect(names()).toEqual(["admit_execution", "runtime.start"]);
  expect(seen[0]!.command.key).toBe(tracked.get().key);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { execution: { id: "ex-1", runtime_state: "running" }, result: null } });
  await tick(1_000);
  expect(names()).toEqual(["admit_execution", "runtime.start", "runtime.poll"]);
  const { state, handle } = tracked.get();
  expect(state).toBe("succeeded");
  expect(handle).toMatchObject({ execution: { runtime_state: "finished" }, result: { exit_code: 0 }, datasets: ARGS.datasets });
  expect(stale).toHaveBeenCalledWith({ queryKey: ["control", "executions", DEPLOYMENT] });
  await tick(60_000);
  expect(names()).toHaveLength(3);
});

test("a run that finishes with the code having failed is a failure, with its output", async () => {
  const { control, operations } = await opened({ exitCode: 3 });
  const family = governedExecution(control, DEPLOYMENT);
  const tracked = operations.start(family, ARGS);
  await tick(1_000);
  const { state, handle } = tracked.get();
  expect(state).toBe("failed");
  expect(handle!.result).toMatchObject({ exit_code: 3 });
  expect(family.failure!(handle!)).toBe("The code ended with exit status 3.");
});

test("an admission that is refused is a failure nothing more is sent after", async () => {
  const { control, names, operations } = await opened();
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), { ...ARGS, expected_policy: 3 });
  await tick(10_000);
  expect(tracked.get()).toMatchObject({ state: "failed", uncertain: false, problem: { status: 403, title: REFUSED } });
  expect(names()).toEqual(["admit_execution"]);
});

test("an admission whose reply was lost is asked about by sending it again as it was, and admits one run", async () => {
  const { control, fate, names, operations, seen, state } = await opened({ finishAfter: 3 });
  fate("admit_execution", "lost");
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(0);
  expect(names()).toEqual(["admit_execution", "admit_execution", "execution"]);
  expect(seen[1]!.command).toEqual(seen[0]!.command);
  expect(state.runs.size).toBe(1);
  expect(tracked.get()).toMatchObject({ state: "running", handle: { execution: { id: "ex-1", runtime_state: null } } });
  // It was admitted and never started: the first poll starts it.
  await tick(1_000);
  expect(names().at(-1)).toBe("runtime.start");
  await tick(2_000);
  expect(tracked.get().state).toBe("succeeded");
  expect(state.runs.size).toBe(1);
});

test("an admission that never arrived is made by the asking, once", async () => {
  const { control, fate, operations, state } = await opened();
  fate("admit_execution", "dropped");
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(5_000);
  expect(tracked.get().state).toBe("succeeded");
  expect(state.runs.size).toBe(1);
});

test("a start whose reply was lost is sent again as it was, which only asks", async () => {
  const { control, fate, names, operations, state } = await opened({ finishAfter: 3 });
  fate("runtime.start", "lost");
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(0);
  // What happened to the start is not known, and the run is: it is not
  // looked for by its key.
  expect(tracked.get()).toMatchObject({ state: "running", handle: { execution: { id: "ex-1", runtime_state: null } } });
  await tick(1_000);
  expect(names()).toEqual(["admit_execution", "runtime.start", "runtime.start"]);
  expect(tracked.get().handle!.execution.runtime_state).toBe("running");
  await tick(1_000);
  expect(names().at(-1)).toBe("runtime.poll");
  expect(tracked.get().state).toBe("succeeded");
  expect(state.runs.size).toBe(1);
});

test("a start the server refuses, leaving the run not started, is a failure", async () => {
  const { control, names, operations, state } = await opened();
  state.full = true;
  const family = governedExecution(control, DEPLOYMENT);
  const tracked = operations.start(family, ARGS);
  await tick(0);
  // The refusal says nothing, so the run is read to find out.
  expect(names()).toEqual(["admit_execution", "runtime.start", "execution"]);
  expect(tracked.get()).toMatchObject({ state: "failed", uncertain: false, handle: { refused: true } });
  expect(family.failure!(tracked.get().handle!)).toBe("The server refused to start the run.");
  await tick(60_000);
  expect(names()).toHaveLength(3);
});

test("a run that is still being prepared is not answered about, and is waited for", async () => {
  const { control, names, operations } = await opened({ preparingMs: 2_500, finishAfter: 3 });
  const family = governedExecution(control, DEPLOYMENT);
  const tracked = operations.start(family, ARGS);
  await tick(0);
  // The start is refused, as anything is, and the run says why.
  expect(names()).toEqual(["admit_execution", "runtime.start", "execution"]);
  expect(tracked.get()).toMatchObject({
    state: "running",
    handle: { refused: true, execution: { runtime_state: "preparing" } },
  });
  await tick(1_000);
  expect(names().slice(-2)).toEqual(["runtime.poll", "execution"]);
  expect(tracked.get().state).toBe("running");
  await tick(2_000);
  expect(tracked.get()).toMatchObject({ handle: { refused: false, execution: { runtime_state: "running" } } });
  await tick(4_000);
  expect(tracked.get().state).toBe("succeeded");
});

test("a run the server stopped is refused to its poll, and found to have failed", async () => {
  const { control, names, operations, state } = await opened({ finishAfter: 99 });
  const family = governedExecution(control, DEPLOYMENT);
  const tracked = operations.start(family, ARGS);
  await tick(0);
  // The project's policy moves: every run admitted under the old one ends.
  state.policy = 5;
  await tick(1_000);
  expect(names().slice(-2)).toEqual(["runtime.poll", "execution"]);
  expect(tracked.get()).toMatchObject({ state: "failed", handle: { execution: { runtime_state: "failed" } } });
  expect(family.failure!(tracked.get().handle!)).toBe("The run failed, or the server stopped it.");
});

test("a stop is fenced by the policy as it is now, has a key of its own, and ends in cancelled", async () => {
  const { control, names, operations, seen } = await opened({ finishAfter: 99 });
  const tracked = operations.start(governedExecution(control, DEPLOYMENT, () => "stop-key-1"), ARGS);
  await tick(0);
  await tracked.cancel();
  expect(names().slice(-2)).toEqual(["project", "stop_execution"]);
  expect(seen.at(-1)!.command).toEqual({ action: "stop_execution", deployment: DEPLOYMENT, id: "ex-1", expected_policy: 4, key: "stop-key-1" });
  expect(seen.at(-1)!.command.key).not.toBe(tracked.get().key);
  await tick(0);
  expect(tracked.get()).toMatchObject({ state: "cancelled", handle: { execution: { state: "cancelled" } } });
});

test("a run is asked about often enough to keep it alive, while the tab is hidden too", async () => {
  const { asked, control, operations } = await opened({ finishAfter: 1_000 });
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(0);
  act(() => focusManager.setFocused(false));
  await tick(180_000);
  expect(tracked.get().state).toBe("running");
  // As the server sees it, which stops a run it has not been asked about.
  expect(await control.executions.get(DEPLOYMENT, "ex-1")).toMatchObject({ runtime_state: "running" });
  expect(asked.length).toBeGreaterThanOrEqual(180_000 / RUN_HEARTBEAT_MS);
  const gaps = asked.slice(1).map((time, index) => time - asked[index]!);
  expect(Math.max(...gaps)).toBeLessThanOrEqual(RUN_HEARTBEAT_MS);
  expect(RUN_HEARTBEAT_MS * 3).toBeLessThanOrEqual(LEASE_MS);
});

test("a poll that gets no answer is made again, and the run goes on", async () => {
  const { control, fate, operations } = await opened({ finishAfter: 3 });
  const tracked = operations.start(governedExecution(control, DEPLOYMENT), ARGS);
  await tick(0);
  fate("runtime.poll", "dropped");
  await tick(1_000);
  expect(tracked.get().state).toBe("running");
  await tick(3_000);
  expect(tracked.get().state).toBe("succeeded");
});
