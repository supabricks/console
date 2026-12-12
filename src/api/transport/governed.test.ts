import { afterEach, expect, test, vi } from "vitest";
import { ApiProblem, outcomeUnknown, sessionLost } from "../problem";
import { createRestClient } from "../rest/client";
import { GOVERNED_DEADLINES, createGovernedTransport } from "./governed";

interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
  readonly init: RequestInit;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const CONTEXT = {
  api_version: 1,
  realm_id: "realm-1",
  actor_id: "alice",
  effective_principal_id: "alice",
  channel: "browser",
  scopes: ["console"],
  expires_ms: 1_800_000_000_000,
};
const SIGNED_IN = () => json({ authenticated: true, context: CONTEXT, csrf: "c".repeat(64), transport: "tls" });

// A server that answers each request with the next reply in the list, and
// keeps what it was sent.
function server(...replies: ((sent: Sent) => Response | Promise<Response>)[]) {
  const sent: Sent[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const request: Sent = {
      url: String(input),
      method: init.method ?? "GET",
      headers: { ...(init.headers as Record<string, string>) },
      body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
      init,
    };
    sent.push(request);
    const reply = replies.shift();
    if (!reply) throw new Error(`No reply prepared for ${request.method} ${request.url}`);
    return reply(request);
  });
  return { sent, transport: createGovernedTransport({ fetch: fetch as unknown as typeof globalThis.fetch }) };
}

const silence = (sent: Sent) =>
  new Promise<Response>((_, reject) =>
    sent.init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))),
  );

const problem = async (promise: Promise<unknown>): Promise<ApiProblem> => {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  expect(error).toBeInstanceOf(ApiProblem);
  return error as ApiProblem;
};

// What the `api` command answers with.
const relayed = (status: number, body: unknown, headers: Record<string, string> = {}) => () =>
  json({ status, headers, body });

afterEach(() => vi.useRealTimers());

// ---- The session ----

test("asking who is signed in keeps the token, and says who and until when", async () => {
  const { sent, transport } = server(SIGNED_IN);
  expect(transport.profile).toBe("governed");
  expect(transport.binding()).toBe("");
  const session = await transport.open();
  expect(session).toEqual({ authenticated: true, context: CONTEXT, secure: true });
  expect(sent[0]).toMatchObject({ url: "/auth/v1/context", method: "GET" });
  expect(sent[0]!.init.credentials).toBe("same-origin");
  expect(transport.binding()).toBe("c".repeat(64));
});

test("signed out is an answer, not a failure, and comes with the token a sign-in posts", async () => {
  const { transport } = server(() => json({ authenticated: false, csrf: "b".repeat(64) }));
  const told = vi.fn();
  transport.onSessionLost(told);
  expect(await transport.open()).toEqual({ authenticated: false });
  expect(transport.binding()).toBe("b".repeat(64));
  expect(told).not.toHaveBeenCalled();
});

test("a server reached without TLS is said to be", async () => {
  const { transport } = server(() => json({ authenticated: true, context: CONTEXT, csrf: "c", transport: "loopback_http" }));
  expect(await transport.open()).toMatchObject({ secure: false });
});

test("an answer that is not a context is not taken for one", async () => {
  const { transport } = server(
    () => json({ authenticated: true, csrf: "c" }),
    () => json({ authenticated: false }),
    () => new Response("<html>", { status: 200 }),
  );
  for (let count = 0; count < 3; count++)
    expect(await problem(transport.open())).toMatchObject({ code: "bad_reply", surface: "control" });
});

// ---- Commands ----

test("a command is posted whole to the one endpoint, with the session's token", async () => {
  const { sent, transport } = server(SIGNED_IN, () => json({ projects: [] }));
  await transport.open();
  const reply = await transport.request({ surface: "control", command: { action: "projects" } });
  expect(reply).toEqual({ status: 200, data: { projects: [] }, etag: null, retryAfterMs: null });
  expect(sent[1]).toMatchObject({
    url: "/auth/v1/control",
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": "c".repeat(64) },
    body: { action: "projects" },
  });
});

test("a refusal is one sentence and a status, and says nothing more", async () => {
  const { transport } = server(() => json({ error: "The request was refused." }, 403));
  const refused = await problem(transport.request({ surface: "control", command: { action: "set_role" } }));
  expect(refused).toMatchObject({
    status: 403,
    code: "not_permitted",
    title: "The request was refused.",
    surface: "control",
    retryable: false,
  });
  expect(sessionLost(refused)).toBe(false);
  // A refusal is an answer: the server did not do it.
  expect(outcomeUnknown(refused)).toBe(false);
});

test("a session that has ended is told to whoever listens", async () => {
  const { transport } = server(
    () => json({ error: "Session expired or revoked. Sign in again." }, 401),
    () => json({ error: "Session expired or revoked. Sign in again." }, 401),
  );
  const told: ApiProblem[] = [];
  const stop = transport.onSessionLost((lost) => told.push(lost));
  const first = await problem(transport.request({ surface: "control", command: { action: "projects" } }));
  expect(first).toMatchObject({ status: 401, code: "unauthorized", title: "Session expired or revoked. Sign in again." });
  expect(sessionLost(first)).toBe(true);
  expect(told).toEqual([first]);
  stop();
  // And through the relay, where it is the command that is refused, not the call inside it.
  const second = await problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }));
  expect(second).toMatchObject({ status: 401, surface: "control" });
  expect(told).toHaveLength(1);
});

// ---- /api/v1, through the relay ----

test("a call to /api/v1 travels as the api command, with its query, key and revision", async () => {
  const { sent, transport } = server(
    SIGNED_IN,
    relayed(200, { items: [], next_cursor: null }),
    relayed(202, { id: "op_1", state: "running" }, { "Retry-After": "2" }),
    relayed(200, { id: "db_1", revision: 3 }, { etag: '"3"' }),
  );
  await transport.open();

  const read = await transport.request({
    surface: "rest",
    method: "GET",
    path: "/projects/prj_1/operations",
    query: { idempotency_key: "k-1", limit: 1, state: undefined },
  });
  expect(read).toEqual({ status: 200, data: { items: [], next_cursor: null }, etag: null, retryAfterMs: null });
  expect(sent[1]).toMatchObject({ url: "/auth/v1/control", method: "POST" });
  expect(sent[1]!.body).toEqual({
    action: "api",
    call: {
      method: "GET",
      path: "/projects/prj_1/operations",
      query: [
        ["idempotency_key", "k-1"],
        ["limit", "1"],
      ],
      idempotency_key: null,
      if_match: null,
      body: null,
    },
  });

  const made = await transport.request({
    surface: "rest",
    method: "POST",
    path: "/projects",
    idempotencyKey: "k-2",
    body: { name: "sales" },
  });
  expect(made).toMatchObject({ status: 202, retryAfterMs: 2_000, data: { id: "op_1" } });
  expect((sent[2]!.body as { call: object }).call).toMatchObject({ idempotency_key: "k-2", body: { name: "sales" } });

  // A header's name in whatever case the server wrote it.
  const changed = await transport.request({
    surface: "rest",
    method: "PATCH",
    path: "/projects/prj_1/databases/db_1",
    ifMatch: '"2"',
    body: { name: "shop" },
  });
  expect(changed.etag).toBe('"3"');
  expect((sent[3]!.body as { call: object }).call).toMatchObject({ if_match: '"2"' });
  // The token travels with every command, a read's too: the endpoint is one POST.
  for (const request of sent.slice(1)) expect(request.headers["X-CSRF-Token"]).toBe("c".repeat(64));
});

test("a refusal of the call inside arrives in an answer that says yes, and is the same problem as in the local profile", async () => {
  const { transport } = server(
    relayed(412, { type: "about:blank", title: "It changed.", status: 412, code: "revision_mismatch" }),
    relayed(403, { title: "Not offered here.", status: 403, code: "unavailable_in_profile" }),
    relayed(404, { title: "No such project.", status: 404, code: "not_found" }),
  );
  const told = vi.fn();
  transport.onSessionLost(told);
  const stale = await problem(transport.request({ surface: "rest", method: "PATCH", path: "/projects/p", body: {} }));
  expect(stale).toMatchObject({ status: 412, code: "revision_mismatch", title: "It changed.", surface: "rest" });
  expect(await problem(transport.request({ surface: "rest", method: "POST", path: "/projects/p/databases" }))).toMatchObject({
    status: 403,
    code: "unavailable_in_profile",
  });
  expect(await problem(transport.request({ surface: "rest", method: "GET", path: "/projects/p" }))).toMatchObject({
    code: "not_found",
  });
  expect(told).not.toHaveBeenCalled();
});

test("the /api/v1 client is the same code over this transport", async () => {
  const { sent, transport } = server(relayed(200, { version: "1.2.3", api_version: "v1", profile: "governed", schema_version: 4 }));
  const version = await createRestClient(transport).call("getServerVersion");
  expect(version.data.profile).toBe("governed");
  expect((sent[0]!.body as { call: { path: string } }).call.path).toBe("/server/version");
});

test("an answer to the api command that is not one is unreadable", async () => {
  const { transport } = server(() => json({ items: [] }), () => json(null));
  for (let count = 0; count < 2; count++)
    expect(await problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }))).toMatchObject({
      code: "bad_reply",
      surface: "rest",
    });
});

// ---- Limits ----

test("a command too large for the endpoint is refused here, saying why, and nothing is sent", async () => {
  const { sent, transport } = server();
  const large = await problem(
    transport.request({ surface: "rest", method: "POST", path: "/projects/p/statements", body: { sql: "x".repeat(49_152) } }),
  );
  expect(large).toMatchObject({ status: 0, code: "invalid_request", surface: "rest", retryable: false });
  expect(large.detail).toContain("49152");
  expect(outcomeUnknown(large)).toBe(false);
  expect(sent).toHaveLength(0);
});

test("a command just within the size is sent, counted in bytes as it travels", async () => {
  const { sent, transport } = server(() => json({}), () => json({}));
  const within = (text: string) => ({ action: "save_source", contents: text });
  const room = 49_152 - JSON.stringify(within("")).length;
  await transport.request({ surface: "control", command: within("x".repeat(room)) });
  expect(sent).toHaveLength(1);
  // The same number of characters, more bytes.
  expect(await problem(transport.request({ surface: "control", command: within("é".repeat(room)) }))).toMatchObject({
    code: "invalid_request",
    surface: "control",
  });
  expect(sent).toHaveLength(1);
});

test("a call that is not answered in its time is given up, and nothing says whether it was done", async () => {
  vi.useFakeTimers();
  const { transport } = server(silence, silence);
  const command = problem(transport.request({ surface: "control", command: { action: "set_role" } }));
  const call = problem(transport.request({ surface: "rest", method: "POST", path: "/projects" }));
  await vi.advanceTimersByTimeAsync(GOVERNED_DEADLINES.control);
  const late = await command;
  expect(late).toMatchObject({ code: "timeout", status: 0, surface: "control" });
  expect(outcomeUnknown(late)).toBe(true);
  await vi.advanceTimersByTimeAsync(GOVERNED_DEADLINES.rest - GOVERNED_DEADLINES.control);
  expect(await call).toMatchObject({ code: "timeout", surface: "rest" });
});

test("a call given up by the page that made it ends with the page's reason", async () => {
  const { transport } = server(silence);
  const control = new AbortController();
  const given = transport
    .request({ surface: "control", command: { action: "projects" }, signal: control.signal })
    .catch((error: unknown) => error);
  control.abort(new Error("the page has gone"));
  expect(await given).toEqual(new Error("the page has gone"));
});

// ---- What it does not do ----

test("the local console's older routes are not reached from the governed profile", async () => {
  const { sent, transport } = server();
  expect(await problem(transport.request({ surface: "workspace", method: "GET", route: "overview" }))).toMatchObject({
    code: "unavailable_in_profile",
    surface: "workspace",
  });
  expect(sent).toHaveLength(0);
});

test("every request stays on the console's own origin, under /auth/v1", async () => {
  const { sent, transport } = server(SIGNED_IN, () => json({}), relayed(200, {}));
  await transport.open();
  await transport.request({ surface: "control", command: { action: "projects" } });
  await transport.request({ surface: "rest", method: "GET", path: "/projects" });
  for (const request of sent) {
    expect(request.url).toMatch(/^\/auth\/v1\/(context|control)$/);
    expect(request.init.credentials).toBe("same-origin");
  }
});
