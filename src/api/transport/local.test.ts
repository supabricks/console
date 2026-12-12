import { afterEach, expect, test, vi } from "vitest";
import { ApiProblem } from "../problem";
import { DEADLINES, createLocalTransport } from "./local";

const TOKEN = "0123456789abcdef".repeat(4);

interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
  readonly init: RequestInit;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const SESSION = () => json({ api_version: 1, csrf: "c".repeat(64), project_id: "11111111-2222-3333-4444-555555555555" });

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
  return { sent, transport: createLocalTransport({ fetch: fetch as unknown as typeof globalThis.fetch }) };
}

// A request the server never answers, which ends when it is given up.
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

afterEach(() => vi.useRealTimers());

test("a launch token is exchanged in the body of one request, and never travels in an address", async () => {
  const { sent, transport } = server(SESSION);
  await expect(transport.open(TOKEN)).resolves.toEqual({ projectId: "11111111-2222-3333-4444-555555555555" });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    url: "/api/session",
    method: "POST",
    body: { token: TOKEN },
    headers: { "X-Supabricks-Console": "1", "Content-Type": "application/json" },
  });
  expect(sent[0]!.url).not.toContain(TOKEN);
  expect(sent[0]!.init).toMatchObject({ credentials: "same-origin", cache: "no-store" });
});

test("without a token the session under the cookie is asked for, as after a reload", async () => {
  const { sent, transport } = server(SESSION);
  await transport.open(null);
  expect(sent[0]).toMatchObject({ url: "/api/session", method: "GET", body: undefined });
  expect(sent[0]!.headers).not.toHaveProperty("Content-Type");
});

test("a link that was used does not open a session, and that is not a session lost", async () => {
  const { transport } = server(() =>
    json({ api_version: 1, error: { message: "Console session expired; run supabricks console to reconnect" } }, 401),
  );
  const lost = vi.fn();
  transport.onSessionLost(lost);
  const refused = await problem(transport.open(TOKEN));
  expect(refused).toMatchObject({ status: 401, code: "unauthorized", surface: "workspace" });
  expect(refused.title).toContain("run supabricks console");
  expect(lost).not.toHaveBeenCalled();
});

test("a session answer without its token is not taken for a session", async () => {
  const { transport } = server(() => json({ api_version: 1, project_id: "p" }));
  expect(await problem(transport.open(null))).toMatchObject({ code: "bad_reply", status: 200 });
});

test("a change through /api/v1 carries the session's token, its key and the revision it was shown with", async () => {
  const { sent, transport } = server(SESSION, () =>
    json({ id: "db_1", name: "orders" }, 200, { ETag: '"2"' }),
  );
  await transport.open(null);
  const reply = await transport.request<{ id: string }>({
    surface: "rest",
    method: "PATCH",
    path: "/projects/prj_1/databases/db_1",
    body: { name: "orders" },
    idempotencyKey: "key-12345678",
    ifMatch: '"1"',
  });
  expect(sent[1]).toMatchObject({
    url: "/api/v1/projects/prj_1/databases/db_1",
    method: "PATCH",
    body: { name: "orders" },
    headers: {
      "X-CSRF-Token": "c".repeat(64),
      "Content-Type": "application/json",
      "Idempotency-Key": "key-12345678",
      "If-Match": '"1"',
    },
  });
  // /api/v1 does not take the older routes' headers.
  expect(sent[1]!.headers).not.toHaveProperty("X-Supabricks-Console");
  expect(sent[1]!.headers).not.toHaveProperty("X-Supabricks-CSRF");
  expect(reply).toEqual({ status: 200, data: { id: "db_1", name: "orders" }, etag: '"2"', retryAfterMs: null });
});

test("a read through /api/v1 sends no token, writes its query, and says when to ask again", async () => {
  const { sent, transport } = server(SESSION, () =>
    json({ id: "op_1", state: "running" }, 200, { "Retry-After": "1" }),
  );
  await transport.open(null);
  const reply = await transport.request({
    surface: "rest",
    method: "GET",
    path: "/projects/prj_1/operations",
    query: { idempotency_key: "a key/1", limit: 50, cursor: undefined, all: false },
  });
  expect(sent[1]!.url).toBe("/api/v1/projects/prj_1/operations?idempotency_key=a+key%2F1&limit=50&all=false");
  expect(sent[1]!.headers).toEqual({});
  expect(reply.retryAfterMs).toBe(1000);
  expect(reply.etag).toBeNull();
});

test("an answer with nothing in it is a reply with no data", async () => {
  const { transport } = server(() => new Response(null, { status: 204 }));
  await expect(
    transport.request({ surface: "rest", method: "DELETE", path: "/projects/prj_1/saved-queries/q_1" }),
  ).resolves.toMatchObject({ status: 204, data: null });
});

test("a workspace command carries both of the older routes' headers and answers with its value", async () => {
  const { sent, transport } = server(SESSION, () => json({ api_version: 1, value: { tables: ["orders"] } }));
  await transport.open(null);
  const reply = await transport.request({
    surface: "workspace",
    method: "POST",
    route: "workspace",
    body: { action: "tables" },
  });
  expect(sent[1]).toMatchObject({
    url: "/api/workspace",
    method: "POST",
    body: { action: "tables" },
    headers: {
      "X-Supabricks-Console": "1",
      "X-Supabricks-CSRF": "c".repeat(64),
      "Content-Type": "application/json",
    },
  });
  expect(sent[1]!.headers).not.toHaveProperty("X-CSRF-Token");
  expect(reply.data).toEqual({ tables: ["orders"] });
});

test("the overview's fields are at the top of its answer, and a read of it sends no token", async () => {
  const overview = { api_version: 1, project: { id: "p", name: "shop" }, branches: [] };
  const { sent, transport } = server(SESSION, () => json(overview));
  await transport.open(null);
  const reply = await transport.request({ surface: "workspace", method: "GET", route: "overview" });
  expect(reply.data).toEqual(overview);
  expect(sent[1]!.headers).toEqual({ "X-Supabricks-Console": "1" });
});

test("a refusal becomes a problem with the surface's code", async () => {
  const { transport } = server(
    () => json({ title: "Not found", status: 404, code: "not_found", detail: "No database db_9." }, 404),
    () => json({ api_version: 1, error: { code: "invalid_input", message: "Unknown action.", retryable: false } }, 400),
  );
  expect(await problem(transport.request({ surface: "rest", method: "GET", path: "/projects/p/databases/db_9" }))).toMatchObject({
    status: 404,
    code: "not_found",
    detail: "No database db_9.",
    surface: "rest",
  });
  expect(
    await problem(transport.request({ surface: "workspace", method: "POST", route: "workspace", body: { action: "x" } })),
  ).toMatchObject({ status: 400, code: "invalid_request", origin: "invalid_input", surface: "workspace" });
});

test("a session that ends under a page is told to whoever listens, once for each call that finds it", async () => {
  const expired = () => json({ api_version: 1, error: { message: "Console session expired" } }, 401);
  const { transport } = server(
    expired,
    () => json({ title: "Unauthorized", status: 401, code: "unauthorized" }, 401),
    () => json({ api_version: 2, value: {} }),
    expired,
  );
  const lost = vi.fn();
  const stop = transport.onSessionLost(lost);
  await problem(transport.request({ surface: "workspace", method: "GET", route: "overview" }));
  await problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }));
  expect(lost).toHaveBeenCalledTimes(2);
  expect(lost.mock.calls[1]![0]).toMatchObject({ status: 401, surface: "rest" });
  // A runtime of another version is the same to a page: nothing it can do.
  const mismatch = await problem(transport.request({ surface: "workspace", method: "GET", route: "overview" }));
  expect(mismatch.code).toBe("version_mismatch");
  expect(lost).toHaveBeenCalledTimes(3);
  stop();
  await problem(transport.request({ surface: "workspace", method: "GET", route: "overview" }));
  expect(lost).toHaveBeenCalledTimes(3);
});

test("a refusal is not a session lost", async () => {
  const { transport } = server(() => json({ title: "No", status: 403, code: "not_permitted" }, 403));
  const lost = vi.fn();
  transport.onSessionLost(lost);
  await problem(transport.request({ surface: "rest", method: "POST", path: "/projects", body: {} }));
  expect(lost).not.toHaveBeenCalled();
});

test("a call that is not answered in its time is given up, each surface with its own time", async () => {
  vi.useFakeTimers();
  const { sent, transport } = server(silence, silence, silence);
  const rest = problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }));
  const older = problem(transport.request({ surface: "workspace", method: "GET", route: "overview" }));
  const long = problem(
    transport.request({ surface: "workspace", method: "POST", route: "workspace", body: {}, deadlineMs: 130_000 }),
  );
  await vi.advanceTimersByTimeAsync(DEADLINES.workspace - 1);
  expect(sent[1]!.init.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(await older).toMatchObject({ code: "timeout", status: 0, surface: "workspace", retryable: true });
  expect(sent[0]!.init.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(DEADLINES.rest - DEADLINES.workspace);
  expect(await rest).toMatchObject({ code: "timeout", surface: "rest" });
  expect(sent[2]!.init.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(130_000);
  expect((await long).code).toBe("timeout");
});

test("the time allowed covers reading the answer, not only waiting for its first byte", async () => {
  vi.useFakeTimers();
  const { transport } = server((sent) => {
    // Headers at once, and a body that never ends.
    const body = new ReadableStream<Uint8Array>({
      start(stream) {
        sent.init.signal?.addEventListener("abort", () => stream.error(new DOMException("Aborted", "AbortError")));
      },
    });
    return new Response(body, { status: 200 });
  });
  const late = problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }));
  await vi.advanceTimersByTimeAsync(DEADLINES.rest);
  expect((await late).code).toBe("timeout");
});

test("a call given up by the page that made it ends with the page's reason, not with a problem", async () => {
  const { sent, transport } = server(silence, silence);
  const page = new AbortController();
  const call = transport.request({ surface: "rest", method: "GET", path: "/projects", signal: page.signal });
  const reason = new Error("The page was left");
  page.abort(reason);
  await expect(call).rejects.toBe(reason);
  expect(sent[0]!.init.signal?.aborted).toBe(true);
  // One given up before it was made is not held up either.
  await expect(
    transport.request({ surface: "rest", method: "GET", path: "/projects", signal: page.signal }),
  ).rejects.toBe(reason);
});

test("a request that does not reach the server is a problem with no status", async () => {
  const { transport } = server(() => {
    throw new TypeError("Failed to fetch");
  });
  expect(await problem(transport.request({ surface: "rest", method: "POST", path: "/projects", body: {} }))).toMatchObject({
    status: 0,
    code: "network",
    surface: "rest",
  });
});

test("an answer that is not JSON is unreadable when it says yes, and a plain refusal when it says no", async () => {
  const { transport } = server(
    () => new Response("<html>ok</html>", { status: 200 }),
    () => new Response("Forbidden", { status: 403 }),
    () => new Response("Forbidden", { status: 403 }),
  );
  expect(await problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }))).toMatchObject({
    code: "bad_reply",
    status: 200,
  });
  expect(await problem(transport.request({ surface: "rest", method: "GET", path: "/projects" }))).toMatchObject({
    code: "not_permitted",
    status: 403,
  });
  // The older routes' 403 comes from the server's own checks, with no body.
  expect(
    await problem(transport.request({ surface: "workspace", method: "POST", route: "workspace", body: {} })),
  ).toMatchObject({ code: "not_permitted", status: 403, surface: "workspace" });
});

test("the governed endpoint is not reached from the local profile", async () => {
  const { sent, transport } = server();
  expect(transport.profile).toBe("local");
  expect(await problem(transport.request({ surface: "control", command: { action: "projects" } }))).toMatchObject({
    code: "unavailable_in_profile",
    surface: "control",
  });
  expect(sent).toHaveLength(0);
});

test("closing ends the session on the server and forgets its token", async () => {
  const { sent, transport } = server(
    SESSION,
    () => json({ api_version: 1, closed: true }),
    () => json({ title: "Unauthorized", status: 401, code: "unauthorized" }, 401),
  );
  await transport.open(null);
  await transport.close();
  expect(sent[1]).toMatchObject({
    url: "/api/logout",
    method: "POST",
    headers: { "X-Supabricks-Console": "1", "X-Supabricks-CSRF": "c".repeat(64) },
  });
  await problem(transport.request({ surface: "rest", method: "POST", path: "/projects", body: {} }));
  expect(sent[2]!.headers["X-CSRF-Token"]).toBe("");
});

test("every request stays on the console's own origin", async () => {
  const { sent, transport } = server(SESSION, () => json([]), () => json({ api_version: 1, value: 1 }));
  await transport.open(TOKEN);
  await transport.request({ surface: "rest", method: "GET", path: "/projects" });
  await transport.request({ surface: "workspace", method: "POST", route: "workspace", body: {} });
  for (const request of sent) expect(request.url).toMatch(/^\/api\//);
});
