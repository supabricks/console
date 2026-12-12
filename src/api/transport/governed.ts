import { LIMITS } from "@/lib/limits";
import { byteLength } from "@/lib/format";
import {
  ApiProblem,
  controlProblem,
  restProblem,
  sessionLost,
  unansweredProblem,
  unavailableInProfile,
} from "../problem";
import { createExchange, parse } from "./exchange";
import type { Send } from "./exchange";
import type { Call, ControlCall, Reply, RestCall, Transport } from "./transport";

// The transport of the governed profile. Everything goes to one endpoint,
// POST /auth/v1/control, as one command, under a cookie session a person
// opens by signing in with the installation's identity provider.
//
// A call to /api/v1 travels inside the `api` command, and its answer comes
// back as the status, headers and body the direct route would have sent. So
// the /api/v1 client is written once, for both profiles.

// How long the client waits. The relay is given what /api/v1 is given in
// the local profile, since the same server work is behind it.
export const GOVERNED_DEADLINES = {
  control: 30_000,
  rest: 55_000,
  context: 10_000,
} as const;

// Who is signed in, as GET /auth/v1/context says.
export interface GovernedContext {
  readonly api_version: number;
  readonly realm_id: string;
  // The person, and who they are acting as: the same unless acting as a
  // service.
  readonly actor_id: string;
  readonly effective_principal_id: string;
  readonly channel: string;
  readonly scopes: readonly string[];
  // When the session ends, in milliseconds since the epoch. It is not
  // renewed: at most an hour after sign-in.
  readonly expires_ms: number;
}

export type GovernedSession =
  | { readonly authenticated: false }
  | {
      readonly authenticated: true;
      readonly context: GovernedContext;
      // Served over TLS. Without it the server is reachable from this
      // machine only.
      readonly secure: boolean;
    };

export interface GovernedTransport extends Transport {
  readonly profile: "governed";
  // Asks who is signed in, and keeps the token that goes with the answer.
  //
  // Signed out, asking also makes the binding one sign-in depends on, and
  // replaces the one before it. So a signed-out page asks once when it
  // loads, and again only as the person presses Sign in: never on a timer,
  // and never to find out whether a sign-in in another tab has finished.
  open(): Promise<GovernedSession>;
  // What the sign-in and sign-out forms post as `csrf`: the token of the
  // latest answer. Both are page navigations, not calls, so the shell makes
  // them with a form.
  binding(): string;
}

export interface GovernedTransportOptions {
  // In place of the window's fetch, for tests.
  readonly fetch?: Send;
}

// What the `api` command answers with.
interface Relayed {
  readonly status?: unknown;
  readonly headers?: unknown;
  readonly body?: unknown;
}

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

// A header of a relayed answer, whatever case the server wrote its name in.
function header(headers: unknown, name: string): string | null {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(record(headers)))
    if (key.toLowerCase() === wanted && typeof value === "string") return value;
  return null;
}

export function createGovernedTransport(options: GovernedTransportOptions = {}): GovernedTransport {
  const send: Send = options.fetch ?? ((input, init) => window.fetch(input, init));
  const exchange = createExchange(send);
  const listeners = new Set<(problem: ApiProblem) => void>();
  // Kept in memory only. A reload asks for the context again.
  let csrf = "";

  // One command, sent and answered. `surface` is what the caller asked
  // through, so that a call that got no answer is told as theirs.
  async function command(
    call: Pick<Call, "surface" | "signal" | "deadlineMs">,
    body: unknown,
    deadlineMs: number,
  ): Promise<{ status: number; data: unknown }> {
    const text = JSON.stringify(body);
    // The endpoint refuses a larger command, in words that say nothing of
    // its size. Refusing here says why.
    if (byteLength(text) > LIMITS.request.governedCommandBytes)
      throw new ApiProblem({
        status: 0,
        code: "invalid_request",
        title: "This is too large to send from a governed console.",
        detail: `A request there is at most ${LIMITS.request.governedCommandBytes} bytes.`,
        retryable: false,
        surface: call.surface,
      });
    const { response, text: answer } = await exchange(
      call,
      "/auth/v1/control",
      { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf }, body: text },
      deadlineMs,
    );
    const data = parse(call.surface, response.status, answer);
    // 401 or 403 and one sentence: the session has gone, or the command was
    // refused, for a reason the server does not give.
    if (!response.ok) throw controlProblem(response.status, data);
    return { status: response.status, data };
  }

  async function control<T>(call: ControlCall): Promise<Reply<T>> {
    const { status, data } = await command(call, call.command, GOVERNED_DEADLINES.control);
    return { status, data: data as T, etag: null, retryAfterMs: null };
  }

  async function rest<T>(call: RestCall): Promise<Reply<T>> {
    const query: [string, string][] = [];
    for (const [name, value] of Object.entries(call.query ?? {}))
      if (value !== undefined) query.push([name, String(value)]);
    const { data } = await command(
      call,
      {
        action: "api",
        call: {
          method: call.method,
          path: call.path,
          query,
          idempotency_key: call.idempotencyKey ?? null,
          if_match: call.ifMatch ?? null,
          body: call.body ?? null,
        },
      },
      GOVERNED_DEADLINES.rest,
    );
    const relayed = record(data) as Relayed;
    if (typeof relayed.status !== "number") throw unansweredProblem("rest", "bad_reply", 200);
    const body = relayed.body ?? null;
    if (relayed.status >= 400) throw restProblem(relayed.status, body);
    const wait = Number(header(relayed.headers, "Retry-After"));
    return {
      status: relayed.status,
      data: body as T,
      etag: header(relayed.headers, "ETag"),
      retryAfterMs: Number.isFinite(wait) && wait > 0 ? wait * 1000 : null,
    };
  }

  async function request<T>(call: Call): Promise<Reply<T>> {
    try {
      if (call.surface === "rest") return await rest<T>(call);
      if (call.surface === "control") return await control<T>(call);
      // The older routes are the local console's.
      throw unavailableInProfile("workspace", "governed");
    } catch (error) {
      if (error instanceof ApiProblem && sessionLost(error)) for (const listener of listeners) listener(error);
      throw error;
    }
  }

  return {
    profile: "governed",
    request,
    onSessionLost(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async open() {
      const call = { surface: "control" } as const;
      const { response, text } = await exchange(call, "/auth/v1/context", { method: "GET" }, GOVERNED_DEADLINES.context);
      const data = record(parse("control", response.status, text));
      if (!response.ok) throw controlProblem(response.status, data);
      if (typeof data.csrf !== "string" || data.csrf === "") throw unansweredProblem("control", "bad_reply", response.status);
      csrf = data.csrf;
      if (data.authenticated !== true) return { authenticated: false };
      const context = record(data.context);
      if (typeof context.actor_id !== "string" || typeof context.expires_ms !== "number")
        throw unansweredProblem("control", "bad_reply", response.status);
      return {
        authenticated: true,
        context: context as unknown as GovernedContext,
        secure: data.transport === "tls",
      };
    },
    binding: () => csrf,
  };
}
