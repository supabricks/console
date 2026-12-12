import { expect, test } from "vitest";
import {
  ApiProblem,
  controlProblem,
  outcomeUnknown,
  restProblem,
  sessionLost,
  unansweredProblem,
  workspaceProblem,
} from "./problem";

test("a problem document of /api/v1 keeps its code, its title and its detail", () => {
  const problem = restProblem(409, {
    type: "about:blank",
    title: "The name is in use",
    status: 409,
    code: "name_taken",
    detail: "A database called main exists.",
  });
  expect(problem).toBeInstanceOf(ApiProblem);
  expect(problem).toBeInstanceOf(Error);
  expect(problem).toMatchObject({
    status: 409,
    code: "name_taken",
    title: "The name is in use",
    detail: "A database called main exists.",
    surface: "rest",
    retryable: false,
    origin: undefined,
  });
  expect(problem.message).toBe("The name is in use");
});

test("a code this client does not know is kept, and the status decides what is done", () => {
  const problem = restProblem(409, { title: "Busy", code: "branch_locked" });
  expect(problem.code).toBe("conflict");
  expect(problem.origin).toBe("branch_locked");
});

test.each([
  [400, "invalid_request", false],
  [401, "unauthorized", false],
  [403, "not_permitted", false],
  [404, "not_found", false],
  [408, "timeout", true],
  [412, "revision_mismatch", false],
  [428, "precondition_required", false],
  [429, "capacity_exhausted", true],
  [503, "unavailable", true],
  [500, "unknown", false],
] as const)("a refusal of status %i with no body is %s", (status, code, retryable) => {
  const problem = restProblem(status, null);
  expect(problem.code).toBe(code);
  expect(problem.retryable).toBe(retryable);
  expect(problem.title).toBe(`The request failed (${status}).`);
});

test("a workspace diagnostic gives its words, its hint and whether to try later, and keeps its own code", () => {
  const problem = workspaceProblem(503, {
    api_version: 1,
    error: {
      code: "engine_starting",
      message: "PostgreSQL is starting.",
      hint: "Try again in a few seconds.",
      retryable: true,
    },
  });
  expect(problem).toMatchObject({
    status: 503,
    code: "unavailable",
    title: "PostgreSQL is starting.",
    hint: "Try again in a few seconds.",
    retryable: true,
    surface: "workspace",
    origin: "engine_starting",
  });
  // The daemon's word on trying again is taken over the status's.
  expect(workspaceProblem(503, { error: { code: "corrupt", message: "No.", retryable: false } }).retryable).toBe(
    false,
  );
});

test("the older routes' 409 is a conflict when the daemon found one, and another version of the console when it did not", () => {
  expect(workspaceProblem(409, { api_version: 1, error: { code: "stale_revision", message: "Changed." } }).code).toBe(
    "conflict",
  );
  const mismatch = workspaceProblem(409, { api_version: 1, error: { message: "Console API version mismatch" } });
  expect(mismatch.code).toBe("version_mismatch");
  expect(sessionLost(mismatch)).toBe(true);
});

test("the governed endpoint's sentence is the title, and its status the code", () => {
  expect(controlProblem(403, { error: "Action unavailable." })).toMatchObject({
    code: "not_permitted",
    title: "Action unavailable.",
    surface: "control",
  });
  expect(controlProblem(401, { error: "Sign in required." }).code).toBe("unauthorized");
  expect(controlProblem(403, "<html>").title).toBe("The request failed (403).");
});

test("a 401 from any surface is the session lost; a refusal is not", () => {
  expect(sessionLost(restProblem(401, null))).toBe(true);
  expect(sessionLost(workspaceProblem(401, { error: { message: "Console session expired" } }))).toBe(true);
  expect(sessionLost(controlProblem(401, null))).toBe(true);
  expect(sessionLost(restProblem(403, null))).toBe(false);
  expect(sessionLost(unansweredProblem("rest", "network"))).toBe(false);
});

test("no answer, a late answer and an unreadable answer leave the outcome unknown; a refusal does not", () => {
  expect(outcomeUnknown(unansweredProblem("rest", "network"))).toBe(true);
  expect(outcomeUnknown(unansweredProblem("rest", "timeout"))).toBe(true);
  expect(outcomeUnknown(unansweredProblem("workspace", "bad_reply", 200))).toBe(true);
  // The server's own 408 is an answer about time, and as unknown as ours.
  expect(outcomeUnknown(restProblem(408, null))).toBe(true);
  expect(outcomeUnknown(restProblem(409, { code: "conflict" }))).toBe(false);
  expect(unansweredProblem("rest", "network").status).toBe(0);
});
