// The words the console uses for the state of a thing, each with the colour
// and the mark it always has. One list, so that "suspended" looks the same
// on every page, and a status that is not in it does not compile.

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

// "filled": a dot. "hollow": a ring, for a thing at rest or not yet begun.
// "busy": a dot that pulses, for a thing on its way to another state.
export type StatusMark = "filled" | "hollow" | "busy";

export interface StatusLook {
  readonly tone: StatusTone;
  readonly mark: StatusMark;
}

const look = (tone: StatusTone, mark: StatusMark = "filled"): StatusLook => ({ tone, mark });

export const STATUSES = {
  // At work, or finished well.
  running: look("success"),
  active: look("success"),
  healthy: look("success"),
  succeeded: look("success"),
  installed: look("success"),
  resolved: look("success"),
  // On the way to another state.
  starting: look("info", "busy"),
  provisioning: look("info", "busy"),
  scaling: look("info", "busy"),
  // Not yet begun.
  queued: look("info", "hollow"),
  invited: look("info", "hollow"),
  // At rest, by choice or by nobody using it.
  suspended: look("neutral", "hollow"),
  idle: look("neutral", "hollow"),
  paused: look("neutral", "hollow"),
  stopped: look("neutral", "hollow"),
  disabled: look("neutral", "hollow"),
  skipped: look("neutral", "hollow"),
  // Working, but not as it should.
  lagging: look("warning"),
  cancelled: look("warning"),
  acknowledged: look("warning"),
  "idle in transaction": look("warning"),
  // Not working.
  failed: look("danger"),
  blocked: look("danger"),
  open: look("danger"),
} as const satisfies Record<string, StatusLook>;

export type StatusName = keyof typeof STATUSES;

// Whether a word from a server is one of the console's statuses.
export function isStatusName(word: string): word is StatusName {
  return Object.hasOwn(STATUSES, word);
}
