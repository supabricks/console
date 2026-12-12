import {
  ApiProblem,
  restProblem,
  sessionLost,
  unansweredProblem,
  unavailableInProfile,
  workspaceProblem,
} from "../problem";
import { createExchange, parse } from "./exchange";
import type { Call, Reply, RestCall, Transport, WorkspaceCall } from "./transport";

// The transport of the local profile: fetch to the console's own origin,
// under a cookie session opened from a launch link.

// How long the client waits, by default. Each is a little more than the
// server's own deadline for the route, so that the server's answer (408, or
// 503 from a busy daemon) arrives before the client gives up.
export const DEADLINES = {
  // The server gives /api/v1 50 s.
  rest: 55_000,
  // The server gives the older routes 8 s. A workspace command that the
  // daemon is given longer for (a project command has 120 s) says so in its
  // call.
  workspace: 10_000,
} as const;

export interface LocalSession {
  // The runtime's ID for the project the console was launched for: the
  // overview's `project.id`. It is not what /api/v1 knows the project by,
  // which is made from the deployment's ID: see `restProjectId`.
  readonly projectId: string;
}

export interface LocalTransport extends Transport {
  readonly profile: "local";
  // Opens the session: with a launch token, by exchanging it; with none, by
  // asking for the session the cookie already has (a reload). Rejects with
  // an ApiProblem of status 401 when the link was used or has expired, or
  // there is no session.
  open(token: string | null): Promise<LocalSession>;
  // Ends the session on the server.
  close(): Promise<void>;
}

export interface LocalTransportOptions {
  // In place of the window's fetch, for tests.
  readonly fetch?: typeof fetch;
}

export function createLocalTransport(options: LocalTransportOptions = {}): LocalTransport {
  const send = options.fetch ?? ((input, init) => window.fetch(input, init));
  const listeners = new Set<(problem: ApiProblem) => void>();
  // Kept in memory only. A reload reads it again under the cookie.
  let csrf = "";

  const exchange = createExchange(send);

  async function rest<T>(call: RestCall): Promise<Reply<T>> {
    const headers: Record<string, string> = {};
    if (call.method !== "GET") headers["X-CSRF-Token"] = csrf;
    if (call.body !== undefined) headers["Content-Type"] = "application/json";
    if (call.idempotencyKey) headers["Idempotency-Key"] = call.idempotencyKey;
    if (call.ifMatch) headers["If-Match"] = call.ifMatch;
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(call.query ?? {}))
      if (value !== undefined) query.set(name, String(value));
    const search = query.size > 0 ? `?${query.toString()}` : "";
    const { response, text } = await exchange(
      call,
      `/api/v1${call.path}${search}`,
      {
        method: call.method,
        headers,
        ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }),
      },
      DEADLINES.rest,
    );
    const data = parse("rest", response.status, text);
    if (!response.ok) throw restProblem(response.status, data);
    const wait = Number(response.headers.get("Retry-After"));
    return {
      status: response.status,
      data: data as T,
      etag: response.headers.get("ETag"),
      retryAfterMs: Number.isFinite(wait) && wait > 0 ? wait * 1000 : null,
    };
  }

  async function workspace<T>(call: WorkspaceCall): Promise<Reply<T>> {
    // Every older route wants the first header; a change wants the second.
    const headers: Record<string, string> = { "X-Supabricks-Console": "1" };
    if (call.method !== "GET" && csrf) headers["X-Supabricks-CSRF"] = csrf;
    if (call.body !== undefined) headers["Content-Type"] = "application/json";
    const { response, text } = await exchange(
      call,
      `/api/${call.route}`,
      {
        method: call.method,
        headers,
        ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }),
      },
      DEADLINES.workspace,
    );
    const data = parse("workspace", response.status, text);
    if (!response.ok) throw workspaceProblem(response.status, data);
    const sent = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
    // Every answer of these routes says which version of them it is.
    if (sent.api_version !== 1) throw unansweredProblem("workspace", "version_mismatch", response.status);
    return {
      status: response.status,
      // A command's result is under `value`; the session and the overview
      // have their fields at the top.
      data: ("value" in sent ? sent.value : sent) as T,
      etag: null,
      retryAfterMs: null,
    };
  }

  async function request<T>(call: Call): Promise<Reply<T>> {
    try {
      if (call.surface === "rest") return await rest<T>(call);
      if (call.surface === "workspace") return await workspace<T>(call);
      throw unavailableInProfile("control", "local");
    } catch (error) {
      if (error instanceof ApiProblem && sessionLost(error))
        for (const listener of listeners) listener(error);
      throw error;
    }
  }

  return {
    profile: "local",
    request,
    onSessionLost(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async open(token) {
      // Not through `request`: a session that does not open is the answer
      // to this call, not a session lost under a page.
      const reply = await workspace<{ csrf?: unknown; project_id?: unknown }>({
        surface: "workspace",
        method: token === null ? "GET" : "POST",
        route: "session",
        ...(token === null ? {} : { body: { token } }),
      });
      const { csrf: sent, project_id: project } = reply.data;
      if (typeof sent !== "string" || sent === "" || typeof project !== "string")
        throw unansweredProblem("workspace", "bad_reply", reply.status);
      csrf = sent;
      return { projectId: project };
    },
    async close() {
      await workspace({ surface: "workspace", method: "POST", route: "logout" });
      csrf = "";
    },
  };
}
