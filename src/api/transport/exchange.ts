import { unansweredProblem } from "../problem";
import type { Call } from "./transport";

// What the transports that use fetch share: one request with a deadline,
// and the reading of its answer.

export type Send = typeof fetch;

export type Exchange = (
  call: Pick<Call, "surface" | "signal" | "deadlineMs">,
  url: string,
  init: RequestInit,
  deadlineMs: number,
) => Promise<{ response: Response; text: string }>;

// One request with a deadline. Resolves with the response and its body as
// text, so that the deadline covers reading the answer as well as waiting
// for it.
export function createExchange(send: Send): Exchange {
  return async function exchange(
    call: Pick<Call, "surface" | "signal" | "deadlineMs">,
    url: string,
    init: RequestInit,
    deadlineMs: number,
  ): Promise<{ response: Response; text: string }> {
    const control = new AbortController();
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      control.abort();
    }, call.deadlineMs ?? deadlineMs);
    const given = call.signal;
    const giveUp = () => control.abort();
    given?.addEventListener("abort", giveUp);
    try {
      // Given up before it was made: nothing is sent.
      given?.throwIfAborted();
      const response = await send(url, {
        ...init,
        credentials: "same-origin",
        cache: "no-store",
        signal: control.signal,
      });
      return { response, text: await response.text() };
    } catch {
      // The page that asked has gone: that is not a failure to report.
      if (given?.aborted) throw given.reason;
      throw unansweredProblem(call.surface, late ? "timeout" : "network");
    } finally {
      clearTimeout(timer);
      given?.removeEventListener("abort", giveUp);
    }
  };
}

// The body of an answer, read as JSON.
export function parse(surface: Call["surface"], status: number, text: string): unknown {
  if (text === "") return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // A refusal that is not JSON (a bare 403 from the server's own checks)
    // is still a refusal: its status says which.
    if (status >= 400) return null;
    throw unansweredProblem(surface, "bad_reply", status);
  }
}
