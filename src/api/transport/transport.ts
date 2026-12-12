import type { ApiProblem, Surface } from "../problem";

// How the console talks to a backend. One interface, implemented for the
// local profile, the governed profile, and in memory for the catalogue and
// the page tests. Everything above it (the /api/v1 client, the workspace
// commands, the queries) is written once.

export type Profile = "local" | "governed";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface Limits {
  // Gives the call up: the page that asked has gone.
  readonly signal?: AbortSignal | undefined;
  // How long to wait for the answer. Left out, the surface's own.
  readonly deadlineMs?: number | undefined;
}

export type Query = Readonly<Record<string, string | number | boolean | undefined>>;

// A call to /api/v1.
export interface RestCall extends Limits {
  readonly surface: "rest";
  readonly method: Method;
  // Under /api/v1: "/projects/prj_…/databases".
  readonly path: `/${string}`;
  readonly query?: Query | undefined;
  readonly body?: unknown;
  // Travels as Idempotency-Key. Made when the person confirms, not when the
  // request is sent, so that asking again uses the same one.
  readonly idempotencyKey?: string | undefined;
  // The ETag the resource was shown with. Travels as If-Match.
  readonly ifMatch?: string | undefined;
}

// A call to one of the local console's older routes.
export interface WorkspaceCall extends Limits {
  readonly surface: "workspace";
  readonly method: "GET" | "POST";
  // Under /api: "overview", "workspace", "notebooks/contents".
  readonly route: string;
  readonly body?: unknown;
}

// A command on the governed control endpoint.
export interface ControlCall extends Limits {
  readonly surface: "control";
  readonly command: Readonly<Record<string, unknown>> & { readonly action: string };
}

export type Call = RestCall | WorkspaceCall | ControlCall;

export interface Reply<T> {
  readonly status: number;
  readonly data: T;
  // The resource's revision, to send back as `ifMatch`.
  readonly etag: string | null;
  // When the server asks to be polled again.
  readonly retryAfterMs: number | null;
}

export interface Transport {
  readonly profile: Profile;
  // Resolves with the reply, or rejects with an ApiProblem. A call given up
  // through its `signal` rejects with the signal's reason instead.
  request<T>(call: Call): Promise<Reply<T>>;
  // Told when any call finds the session gone. Returns how to stop being
  // told.
  onSessionLost(listener: (problem: ApiProblem) => void): () => void;
}

// Whether a call may change something. A write is never sent twice by the
// transport or by the query layer, whatever went wrong.
export function isWrite(call: Call): boolean {
  if (call.surface === "rest") return call.method !== "GET";
  if (call.surface === "workspace") return call.method !== "GET";
  return true;
}

export type { Surface };
