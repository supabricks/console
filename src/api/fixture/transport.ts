import {
  ApiProblem,
  controlProblem,
  restProblem,
  sessionLost,
  unansweredProblem,
  unavailableInProfile,
  workspaceProblem,
} from "../problem";
import { OPERATIONS } from "../rest/operations";
import type { Call, ControlCall, Profile, Reply, RestCall, Transport, WorkspaceCall } from "../transport/transport";
import type { Capabilities } from "../workspace/overview";
import { REST } from "./rest";
import type { Answered, RestHandlers } from "./rest";
import type { Seed } from "./seed";
import { ALL_CAPABILITIES, overviewOf } from "./workspace";
import type { WorkspaceHandlers } from "./workspace";
import { createWorld } from "./world";
import type { World } from "./world";

// The third transport: a backend in memory, for the component catalogue,
// the page tests, design review and work with no runtime at hand.
//
// It answers from the sample installation of the design's prototype, and
// what is asked of it changes that installation as the platform would: a
// database that is created is there in the next list, a change made
// against a stale revision is refused, a key that is sent again gets the
// same work. It is deterministic: no real clock, no random values, and no
// delay unless one is asked for.
//
// It can be made to misbehave, which is what it is for:
//
//   fixture.delay(300)                         every answer takes 300 ms
//   fixture.slow("listDatabases", 5_000)       the next one takes 5 s more
//   fixture.fail("createDatabase", { status: 409, code: "name_taken" })
//   fixture.lose("createDatabase", "after")    the work is done, and no
//                                              answer comes
//   fixture.lose("createDatabase", "before")   the request never arrives
//   fixture.endSession()                       everything answers 401

// A call as the fixtures name it: the operation of /api/v1
// ("createDatabase"), "workspace:" and a route or an action of
// /api/workspace ("workspace:overview", "workspace:project"), or "control:"
// and a command's action.
export interface Seen {
  readonly name: string;
  readonly call: Call;
}

// Which calls a fault is for: a name, or anything told from the call.
export type Match = string | ((seen: Seen) => boolean);

// A refusal: a problem as it is thrown, or the status and code of one.
export type Refusal = ApiProblem | { readonly status: number; readonly code?: string; readonly title?: string };

type Fault =
  | { readonly kind: "slow"; readonly ms: number }
  | { readonly kind: "fail"; readonly refusal: Refusal }
  | { readonly kind: "lose"; readonly when: "before" | "after" };

interface Planned {
  readonly match: Match;
  readonly fault: Fault;
  times: number;
}

export interface FixtureOptions {
  readonly profile?: Profile | undefined;
  // In place of the sample installation.
  readonly seed?: Seed | undefined;
  // How long every answer takes. Left out, none: a test does not wait.
  readonly delayMs?: number | undefined;
  // How many times an operation is read before it is over. Left out, 2.
  readonly operationReads?: number | undefined;
  // What the installation has, where it is not everything.
  readonly capabilities?: Partial<Capabilities> | undefined;
  // Answers of a test's own, in place of the fixtures' or where they have
  // none.
  readonly rest?: RestHandlers | undefined;
  readonly workspace?: WorkspaceHandlers | undefined;
  readonly control?: WorkspaceHandlers | undefined;
}

export interface FixtureTransport extends Transport {
  // What it answers from, to look at and to arrange.
  readonly world: World;
  // Every call it was sent, in order.
  readonly calls: readonly Seen[];
  delay(ms: number): void;
  slow(match: Match, ms: number, times?: number): void;
  fail(match: Match, refusal: Refusal, times?: number): void;
  lose(match: Match, when: "before" | "after", times?: number): void;
  endSession(): void;
  resumeSession(): void;
}

type Loose = (asked: object, world: World) => Answered<unknown>;

interface Route {
  readonly id: keyof typeof OPERATIONS;
  readonly method: string;
  readonly pattern: RegExp;
  readonly names: readonly string[];
}

const ROUTES: readonly Route[] = (Object.keys(OPERATIONS) as (keyof typeof OPERATIONS)[]).map((id) => {
  const { method, path } = OPERATIONS[id];
  const names: string[] = [];
  const pattern = path.replace(/\{(\w+)\}/g, (_, name: string) => {
    names.push(name);
    return "([^/]+)";
  });
  return { id, method, pattern: new RegExp(`^${pattern}$`), names };
});

function routeOf(call: RestCall): { id: keyof typeof OPERATIONS; values: Record<string, string> } | null {
  for (const route of ROUTES) {
    if (route.method !== call.method) continue;
    const found = route.pattern.exec(call.path);
    if (!found) continue;
    const values: Record<string, string> = {};
    route.names.forEach((name, index) => (values[name] = decodeURIComponent(found[index + 1] ?? "")));
    return { id: route.id, values };
  }
  return null;
}

const actionOf = (body: unknown): string =>
  typeof body === "object" && body !== null && "action" in body && typeof body.action === "string" ? body.action : "";

function nameOf(call: Call): string {
  if (call.surface === "rest") return routeOf(call)?.id ?? `${call.method} ${call.path}`;
  if (call.surface === "control") return `control:${call.command.action}`;
  return call.route === "workspace" ? `workspace:${actionOf(call.body)}` : `workspace:${call.route}`;
}

const reply = (answered: Answered<unknown>): Reply<unknown> => ({
  status: answered.status ?? 200,
  // A copy: what a page does to an answer does not reach the backend.
  data: structuredClone(answered.data),
  etag: answered.etag ?? null,
  retryAfterMs: answered.retryAfterMs ?? null,
});

export function createFixtureTransport(options: FixtureOptions = {}): FixtureTransport {
  const profile = options.profile ?? "local";
  const world = createWorld({ seed: options.seed, operationReads: options.operationReads });
  const capabilities = { ...ALL_CAPABILITIES, ...options.capabilities };
  const handlers = { ...REST, ...options.rest } as Readonly<Record<string, Loose | undefined>>;
  const calls: Seen[] = [];
  const planned: Planned[] = [];
  const listeners = new Set<(problem: ApiProblem) => void>();
  // What a key was first sent with, and what it was answered.
  const keys = new Map<string, { print: string; answered: Answered<unknown> }>();
  let delayMs = options.delayMs ?? 0;
  let ended = false;

  // The faults planned for a call, each used up as it is taken.
  function faultsFor(seen: Seen): Fault[] {
    const found: Fault[] = [];
    for (const plan of planned) {
      if (plan.times <= 0) continue;
      if (typeof plan.match === "string" ? plan.match !== seen.name : !plan.match(seen)) continue;
      plan.times -= 1;
      found.push(plan.fault);
    }
    return found;
  }

  function refusalFor(call: Call, refusal: Refusal): ApiProblem {
    if (refusal instanceof ApiProblem) return refusal;
    const { status, code, title = "The fixture was told to refuse this." } = refusal;
    if (call.surface === "rest") return restProblem(status, { status, code, title });
    if (call.surface === "workspace") return workspaceProblem(status, { error: { code, message: title } });
    return controlProblem(status, { error: title });
  }

  // The answer's wait. A call given up meanwhile rejects with its signal's
  // reason, and one whose deadline comes first with a timeout, as a real
  // transport's would.
  function wait(ms: number, call: Call): Promise<void> {
    world.pass(ms);
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const late = call.deadlineMs !== undefined && call.deadlineMs < ms;
      const giveUp = () => {
        clearTimeout(timer);
        reject(call.signal?.reason);
      };
      const timer = setTimeout(
        () => {
          call.signal?.removeEventListener("abort", giveUp);
          if (late) reject(unansweredProblem(call.surface, "timeout"));
          else resolve();
        },
        late ? call.deadlineMs : ms,
      );
      call.signal?.addEventListener("abort", giveUp, { once: true });
    });
  }

  function rest(call: RestCall): Reply<unknown> {
    const routed = routeOf(call);
    if (!routed) throw restProblem(404, { code: "not_found", title: "The API has no such address." });
    const { id, values } = routed;
    const described = OPERATIONS[id];
    if (!described.served)
      throw restProblem(404, { code: "not_found", title: `The platform does not serve ${id} yet.` });
    if (!(described.profiles as readonly string[]).includes(profile))
      throw restProblem(403, {
        code: "unavailable_in_profile",
        title: `${id} is not offered in the ${profile} profile.`,
      });
    const handler = handlers[id];
    if (!handler) throw restProblem(501, { title: `The fixtures have no answer for ${id} yet.` });
    const handle = () =>
      handler(
        {
          path: values,
          query: call.query ?? {},
          body: call.body,
          idempotencyKey: call.idempotencyKey,
          ifMatch: call.ifMatch,
          profile,
        },
        world,
      );
    if (call.idempotencyKey === undefined) return reply(handle());
    // A key sent again gets what it got: the same work, as it is now.
    const print = `${id} ${call.path} ${JSON.stringify(call.body ?? null)}`;
    const kept = keys.get(call.idempotencyKey);
    if (kept && kept.print !== print)
      throw restProblem(409, { code: "idempotency_key_reused", title: "The key was used for another request." });
    if (kept) return reply(kept.answered);
    const answered = handle();
    keys.set(call.idempotencyKey, { print, answered });
    return reply(answered);
  }

  function workspace(call: WorkspaceCall, name: string): Reply<unknown> {
    if (profile === "governed") throw unavailableInProfile("workspace", "governed");
    const mine = options.workspace?.[name];
    if (mine) return reply({ data: mine(call.body, world) });
    if (name === "workspace:overview") return reply({ data: overviewOf(world, capabilities) });
    throw workspaceProblem(400, {
      error: { code: "invalid_input", message: `The fixtures have no answer for ${name} yet.`, retryable: false },
    });
  }

  function control(call: ControlCall, name: string): Reply<unknown> {
    if (profile === "local") throw unavailableInProfile("control", "local");
    const mine = options.control?.[name];
    if (mine) return reply({ data: mine(call.command, world) });
    throw controlProblem(403, { error: `The fixtures have no answer for ${name} yet.` });
  }

  function serve(call: Call, name: string): Reply<unknown> {
    if (call.surface === "rest") return rest(call);
    if (call.surface === "workspace") return workspace(call, name);
    return control(call, name);
  }

  async function answer(call: Call): Promise<Reply<unknown>> {
    if (call.signal?.aborted) throw call.signal.reason;
    const seen: Seen = { name: nameOf(call), call };
    calls.push(seen);
    const faults = faultsFor(seen);
    const ms = faults.reduce((sum, fault) => sum + (fault.kind === "slow" ? fault.ms : 0), delayMs);

    if (ended) {
      await wait(ms, call);
      throw refusalFor(call, { status: 401, code: "unauthorized", title: "The session has ended." });
    }
    for (const fault of faults) {
      if (fault.kind === "lose" && fault.when === "before") {
        await wait(ms, call);
        throw unansweredProblem(call.surface, "network");
      }
      if (fault.kind === "fail") {
        await wait(ms, call);
        throw refusalFor(call, fault.refusal);
      }
    }

    // The request arrives, and the work is done now, whatever becomes of
    // the answer.
    let served: { reply: Reply<unknown> } | { problem: ApiProblem };
    try {
      served = { reply: serve(call, seen.name) };
    } catch (error) {
      if (!(error instanceof ApiProblem)) throw error;
      served = { problem: error };
    }
    await wait(ms, call);
    if (faults.some((fault) => fault.kind === "lose")) throw unansweredProblem(call.surface, "timeout");
    if ("problem" in served) throw served.problem;
    return served.reply;
  }

  const plan = (match: Match, fault: Fault, times: number) => void planned.push({ match, fault, times });

  return {
    profile,
    world,
    calls,
    async request<T>(call: Call) {
      try {
        return (await answer(call)) as Reply<T>;
      } catch (error) {
        if (error instanceof ApiProblem && sessionLost(error)) for (const listener of listeners) listener(error);
        throw error;
      }
    },
    onSessionLost(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    delay(ms) {
      delayMs = ms;
    },
    slow: (match, ms, times = 1) => plan(match, { kind: "slow", ms }, times),
    fail: (match, refusal, times = 1) => plan(match, { kind: "fail", refusal }, times),
    lose: (match, when, times = 1) => plan(match, { kind: "lose", when }, times),
    endSession() {
      ended = true;
    },
    resumeSession() {
      ended = false;
    },
  };
}
