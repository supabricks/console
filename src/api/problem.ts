// One error type for the three API surfaces.
//
// Each surface reports failure in its own shape: /api/v1 as a problem
// document with a stable code, the workspace routes as a diagnostic from the
// daemon, the governed control endpoint as one sentence. The transport turns
// all of them, and a request that got no answer, into an ApiProblem, so that
// what the interface does about a failure is decided by one field: `code`.

// Which API a call goes to. "rest" is /api/v1; "workspace" is the older
// routes of the local console (/api/overview, /api/workspace, the notebook
// routes); "control" is the governed profile's one endpoint.
export type Surface = "rest" | "workspace" | "control";

// The codes of /api/v1, which the other surfaces are mapped onto as far as
// they can be.
const SERVER_CODES = [
  "invalid_request",
  "unauthorized",
  "not_permitted",
  "unavailable_in_profile",
  "not_found",
  "conflict",
  "name_taken",
  "delete_blocked",
  "capacity_exhausted",
  "idempotency_key_reused",
  "not_cancellable",
  "pipeline_exists",
  "revision_mismatch",
  "precondition_required",
  "result_too_large",
  "unavailable",
] as const;

// What the client adds, for failures no server described.
const CLIENT_CODES = [
  // No answer: the connection failed, or was dropped.
  "network",
  // No answer in the time allowed, by the client or by the server (408).
  "timeout",
  // An answer that was not what the surface sends: not JSON, or not the
  // shape of a reply.
  "bad_reply",
  // The console and the runtime are of different versions.
  "version_mismatch",
  // The server refused, with a status and nothing this client knows.
  "unknown",
] as const;

export type ProblemCode = (typeof SERVER_CODES)[number] | (typeof CLIENT_CODES)[number];

export interface ProblemFields {
  // The HTTP status, or 0 when there was no answer.
  readonly status: number;
  readonly code: ProblemCode;
  // One sentence, in the server's words where it sent any.
  readonly title: string;
  // More, where the server sent more.
  readonly detail?: string | undefined;
  // What to do about it, from a workspace diagnostic.
  readonly hint?: string | undefined;
  // The same request may succeed later. It says nothing about whether the
  // request may be sent again by itself: a write never is.
  readonly retryable: boolean;
  readonly surface: Surface;
  // The surface's own code where it differs from `code`: a daemon
  // diagnostic such as "branch_not_found", or a code of /api/v1 that this
  // client does not know yet.
  readonly origin?: string | undefined;
}

export class ApiProblem extends Error implements ProblemFields {
  override readonly name = "ApiProblem";
  readonly status: number;
  readonly code: ProblemCode;
  readonly title: string;
  readonly detail: string | undefined;
  readonly hint: string | undefined;
  readonly retryable: boolean;
  readonly surface: Surface;
  readonly origin: string | undefined;

  constructor(fields: ProblemFields) {
    super(fields.title);
    this.status = fields.status;
    this.code = fields.code;
    this.title = fields.title;
    this.detail = fields.detail;
    this.hint = fields.hint;
    this.retryable = fields.retryable;
    this.surface = fields.surface;
    this.origin = fields.origin;
  }
}

// The session has ended, or was never open, or this page is talking to a
// runtime of another version. The shell shows the signed-out screen for all
// three: no page can do anything about them.
export function sessionLost(problem: ApiProblem): boolean {
  return problem.status === 401 || problem.code === "version_mismatch";
}

// Nothing says whether the server did what was asked. For a read that is a
// failure to show; for a write it means asking what happened before anything
// is sent again.
//
// The older routes answer 503 when the daemon did not answer the console
// server in time, or failed part of the way through, and the daemon's own
// hint for it is to look at the operation before sending a change again. So
// a 503 from them is as unknown as no answer.
export function outcomeUnknown(problem: ApiProblem): boolean {
  if (problem.surface === "workspace" && problem.status === 503) return true;
  return problem.code === "network" || problem.code === "timeout" || problem.code === "bad_reply";
}

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined;

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

const isServerCode = (value: unknown): value is (typeof SERVER_CODES)[number] =>
  (SERVER_CODES as readonly unknown[]).includes(value);

// The code for a status that came with none this client knows.
function codeForStatus(status: number): ProblemCode {
  switch (status) {
    case 400:
      return "invalid_request";
    case 401:
      return "unauthorized";
    case 403:
      return "not_permitted";
    case 404:
      return "not_found";
    case 408:
      return "timeout";
    case 409:
      return "conflict";
    case 412:
      return "revision_mismatch";
    case 428:
      return "precondition_required";
    case 429:
      return "capacity_exhausted";
    case 503:
      return "unavailable";
    default:
      return "unknown";
  }
}

const LATER: readonly ProblemCode[] = ["unavailable", "capacity_exhausted", "timeout", "network"];

// A failure from /api/v1: `{type, title, status, code, detail}`.
export function restProblem(status: number, body: unknown): ApiProblem {
  const sent = record(body);
  const code = isServerCode(sent.code) ? sent.code : codeForStatus(status);
  return new ApiProblem({
    status,
    code,
    title: text(sent.title) ?? `The request failed (${status}).`,
    detail: text(sent.detail),
    retryable: LATER.includes(code),
    surface: "rest",
    origin: text(sent.code) === code ? undefined : text(sent.code),
  });
}

// How the console server begins its answer to a page of another version.
const VERSION_MISMATCH = "Console API version mismatch";

// A failure from the older local routes: `{api_version, error: {message}}`,
// where for /api/workspace the error is the daemon's diagnostic
// `{code, message, hint, retryable}`.
export function workspaceProblem(status: number, body: unknown): ApiProblem {
  const error = record(record(body).error);
  const diagnostic = text(error.code);
  // The server answers 409 to a page of another version, and to a conflict.
  // A conflict the daemon found has a diagnostic; one from the notebook
  // routes has only its sentence, and so has the other version, which is
  // told by its words because nothing else tells it.
  const mismatch = status === 409 && !diagnostic && (text(error.message) ?? "").startsWith(VERSION_MISMATCH);
  const code = mismatch ? "version_mismatch" : codeForStatus(status);
  return new ApiProblem({
    status,
    code,
    title: text(error.message) ?? `The request failed (${status}).`,
    hint: text(error.hint),
    retryable: typeof error.retryable === "boolean" ? error.retryable : LATER.includes(code),
    surface: "workspace",
    origin: diagnostic,
  });
}

// A failure from the governed control endpoint: `{error: "<one sentence>"}`
// with 401 or 403. The sentence is all there is: causes cannot be told apart.
export function controlProblem(status: number, body: unknown): ApiProblem {
  const code = codeForStatus(status);
  return new ApiProblem({
    status,
    code,
    title: text(record(body).error) ?? `The request failed (${status}).`,
    retryable: LATER.includes(code),
    surface: "control",
  });
}

// A request that got no answer, or one that could not be read.
export function unansweredProblem(
  surface: Surface,
  code: "network" | "timeout" | "bad_reply" | "version_mismatch",
  status = 0,
): ApiProblem {
  const title = {
    network: "The request did not reach the runtime.",
    timeout: "The runtime took too long to answer.",
    bad_reply: "The runtime sent an answer the console could not read.",
    version_mismatch: "The console and the runtime are different versions.",
  }[code];
  return new ApiProblem({ status, code, title, retryable: LATER.includes(code), surface });
}

// A call this profile's transport has no way to make.
export function unavailableInProfile(surface: Surface, profile: string): ApiProblem {
  return new ApiProblem({
    status: 0,
    code: "unavailable_in_profile",
    title: `This is not available in the ${profile} profile.`,
    retryable: false,
    surface,
  });
}
