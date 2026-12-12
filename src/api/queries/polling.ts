// How often the console asks again by itself.
//
// The budget is small. The local console server answers 16 connections at a
// time and drops the rest without a word, so the rule is: one poll of the
// overview for the runtime's state, one for each visible list that changes
// by itself, one for each running operation, and none while the tab is
// hidden. A page that wants another poll gives one of these up.
export const POLL = {
  // The overview: the runtime's state and the branches.
  runtime: 5_000,
  // A list on screen that changes without the person doing anything.
  list: 10_000,
} as const;

const SECOND = 1_000;

// When to ask about a running operation again. The server's word where it
// gave one; otherwise every second for the first ten, when most work ends,
// then every two, and every five after a minute.
export function operationPollMs(elapsedMs: number, retryAfterMs: number | null = null): number {
  // A server that says "now", or "in an hour", is not followed there.
  if (retryAfterMs !== null) return Math.min(Math.max(retryAfterMs, SECOND / 2), 30 * SECOND);
  if (elapsedMs < 10 * SECOND) return SECOND;
  if (elapsedMs < 60 * SECOND) return 2 * SECOND;
  return 5 * SECOND;
}
