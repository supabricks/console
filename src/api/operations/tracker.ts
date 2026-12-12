import { focusManager } from "@tanstack/react-query";
import { ApiProblem, outcomeUnknown, sessionLost } from "../problem";
import type { Invalidation } from "../queries/hooks";
import { operationPollMs } from "../queries/polling";
import type {
  OperationFamily,
  OperationReport,
  OperationReporter,
  OperationSnapshot,
  Phase,
  Told,
} from "./family";

// Follows every operation the console has started or been shown, for as
// long as the console is open. It is not a page's: a page that goes away
// leaves its operation polled, reported and tidied up after.
//
// Each operation has one poll, however many components show it.

export interface Tracked<Handle> {
  get(): OperationSnapshot<Handle>;
  // Returns how to stop being told.
  subscribe(listener: () => void): () => void;
  // Asks for the work to stop. Rejects with the server's refusal.
  cancel(): Promise<void>;
}

export interface OperationTracker {
  // Starts work. The key is made here, once.
  start<Handle, Args>(
    family: OperationFamily<Handle, Args>,
    args: Args,
    report?: OperationReport,
  ): Tracked<Handle>;
  // Follows work that is already there: found in a list after a reload, or
  // started by something else. Work already followed is not followed twice.
  attach<Handle>(family: OperationFamily<Handle, never>, handle: Handle, report?: OperationReport): Tracked<Handle>;
  // Stops following everything, when the session is lost. What was
  // followed keeps its last state.
  clear(): void;
  // Clears, and stops listening for the tab being shown.
  dispose(): void;
}

export interface TrackerOptions {
  readonly change: Invalidation;
  readonly reporter?: OperationReporter | undefined;
  // For tests.
  readonly newKey?: () => string;
}

// How long after a key was found to have started nothing it is looked for
// again, before that is believed: the request may still have been on its way.
const LOOK_AGAIN_MS = 2_000;

interface Entry<Handle, Args> {
  readonly family: OperationFamily<Handle, Args>;
  readonly args: Args | undefined;
  readonly report: OperationReport | undefined;
  readonly listeners: Set<() => void>;
  readonly since: number;
  snapshot: OperationSnapshot<Handle>;
  timer: ReturnType<typeof setTimeout> | undefined;
  // A poll is owed and the tab is hidden.
  waiting: boolean;
}

const asProblem = (error: unknown): ApiProblem =>
  error instanceof ApiProblem
    ? error
    : new ApiProblem({
        status: 0,
        code: "unknown",
        title: error instanceof Error ? error.message : "The request failed.",
        retryable: false,
        surface: "rest",
      });

const ENDED: readonly string[] = ["succeeded", "failed", "cancelled"];

export function createOperationTracker({
  change,
  reporter,
  newKey = () => crypto.randomUUID(),
}: TrackerOptions): OperationTracker {
  // The entries still being followed, by family and ID where that is known.
  const active = new Set<Entry<unknown, unknown>>();
  const byId = new Map<string, Entry<unknown, unknown>>();

  const idOf = <Handle, Args>(entry: Entry<Handle, Args>, handle: Handle) =>
    `${entry.family.name}:${entry.family.id(handle)}`;

  function set<Handle, Args>(entry: Entry<Handle, Args>, next: Partial<OperationSnapshot<Handle>>) {
    entry.snapshot = { ...entry.snapshot, ...next };
    for (const listener of entry.listeners) listener();
  }

  function later<Handle, Args>(entry: Entry<Handle, Args>, ms: number, run: () => void) {
    clearTimeout(entry.timer);
    // Not followed any more: the session went while a request was out.
    if (!active.has(entry as Entry<unknown, unknown>)) return;
    entry.timer = setTimeout(run, ms);
  }

  function end<Handle, Args>(
    entry: Entry<Handle, Args>,
    phase: Exclude<Phase, "running">,
    more: Partial<OperationSnapshot<Handle>> = {},
  ) {
    clearTimeout(entry.timer);
    entry.waiting = false;
    active.delete(entry as Entry<unknown, unknown>);
    const handle = more.handle ?? entry.snapshot.handle;
    if (handle !== null) byId.delete(idOf(entry, handle));
    set(entry, { ...more, state: phase });
    // Whatever way it ended, what it touched may have changed.
    if (handle !== null) void entry.family.invalidate?.(handle, change);
    const { report } = entry;
    if (!report || !reporter) return;
    if (phase === "succeeded") reporter.finished(report.on, report.finished);
    else if (phase === "failed") {
      const why = (handle !== null ? entry.family.failure?.(handle) : undefined) ?? entry.snapshot.problem?.title;
      reporter.failed(report.on, report.failed, why);
    } else if (report.cancelled !== undefined) reporter.finished(report.on, report.cancelled);
    else reporter.cleared(report.on);
  }

  // The server has the work: follow it, or note that it is over.
  function accept<Handle, Args>(entry: Entry<Handle, Args>, told: Told<Handle>) {
    const phase = entry.family.phase(told.handle);
    byId.set(idOf(entry, told.handle), entry as Entry<unknown, unknown>);
    if (phase !== "running") {
      end(entry, phase, { handle: told.handle, problem: null, uncertain: false });
      return;
    }
    set(entry, { state: "running", handle: told.handle, problem: null, uncertain: false });
    const wait = operationPollMs(Date.now() - entry.since, told.retryAfterMs ?? null);
    const { heartbeatMs } = entry.family;
    later(entry, heartbeatMs === undefined ? wait : Math.min(wait, heartbeatMs), () => poll(entry));
  }

  function poll<Handle, Args>(entry: Entry<Handle, Args>) {
    const last = entry.snapshot.handle;
    if (last === null || ENDED.includes(entry.snapshot.state)) return;
    // Nothing is asked while nobody can be looking, unless the asking is
    // what keeps the work alive.
    if (!focusManager.isFocused() && entry.family.heartbeatMs === undefined) {
      entry.waiting = true;
      return;
    }
    entry.waiting = false;
    entry.family.status(entry.family.id(last), last).then(
      (told) => {
        if (!ENDED.includes(entry.snapshot.state)) accept(entry, told);
      },
      (error: unknown) => {
        if (ENDED.includes(entry.snapshot.state)) return;
        const problem = asProblem(error);
        // No answer, or "later": the work goes on, and so does the asking.
        if (!sessionLost(problem) && (outcomeUnknown(problem) || problem.retryable)) {
          accept(entry, { handle: last });
          return;
        }
        // The server will not say. The work may be running still.
        end(entry, "failed", { problem, uncertain: true });
      },
    );
  }

  // The reply to the request that starts the work was lost. Nothing is
  // sent again on a guess: the family is asked what the key started.
  function recover<Handle, Args>(entry: Entry<Handle, Args>, lost: ApiProblem, absentBefore = false) {
    const key = entry.snapshot.key;
    if (key === null) return;
    set(entry, { state: "unknown", problem: lost });
    const began = Date.now();
    const look = () => {
      entry.family.find(key, entry.args as Args).then(
        (found) => {
          if (found !== null) accept(entry, { handle: found });
          // Not there. Once more, a little later, before that is believed.
          else if (!absentBefore) later(entry, LOOK_AGAIN_MS, () => recover(entry, lost, true));
          // It started nothing, so nothing happened.
          else end(entry, "failed", { problem: lost, uncertain: false });
        },
        (error: unknown) => {
          const problem = asProblem(error);
          if (!sessionLost(problem) && (outcomeUnknown(problem) || problem.retryable))
            later(entry, operationPollMs(Date.now() - began), look);
          // The look was refused. What the first request did stays unknown.
          else end(entry, "failed", { problem, uncertain: true });
        },
      );
    };
    look();
  }

  function entryFor<Handle, Args>(
    family: OperationFamily<Handle, Args>,
    args: Args | undefined,
    report: OperationReport | undefined,
    snapshot: OperationSnapshot<Handle>,
  ): Entry<Handle, Args> {
    const entry: Entry<Handle, Args> = {
      family,
      args,
      report,
      listeners: new Set(),
      since: Date.now(),
      snapshot,
      timer: undefined,
      waiting: false,
    };
    active.add(entry as Entry<unknown, unknown>);
    return entry;
  }

  function tracked<Handle, Args>(entry: Entry<Handle, Args>): Tracked<Handle> {
    return {
      get: () => entry.snapshot,
      subscribe: (listener) => {
        entry.listeners.add(listener);
        return () => entry.listeners.delete(listener);
      },
      cancel: async () => {
        const { handle, state } = entry.snapshot;
        if (handle === null || state !== "running" || !entry.family.cancel) return;
        await entry.family.cancel(entry.family.id(handle), handle);
        // The answer to the cancel is not the state: ask.
        if (entry.snapshot.state === "running") later(entry, 0, () => poll(entry));
      },
    };
  }

  // A tab that is looked at again catches up on what it did not ask.
  const unfocus = focusManager.subscribe((focused) => {
    if (!focused) return;
    for (const entry of active)
      if (entry.waiting) {
        entry.waiting = false;
        poll(entry);
      }
  });

  function clear() {
    for (const entry of active) clearTimeout(entry.timer);
    active.clear();
    byId.clear();
  }

  return {
    start(family, args, report) {
      const entry = entryFor(family, args, report, {
        state: "submitting",
        key: newKey(),
        handle: null,
        problem: null,
        uncertain: false,
      });
      if (report && reporter) reporter.started(report.on, report.started);
      family.submit(entry.snapshot.key ?? "", args).then(
        (told) => accept(entry, told),
        (error: unknown) => {
          const problem = asProblem(error);
          // A session that is gone is the shell's to say; nothing can be
          // asked under it either.
          if (sessionLost(problem)) end(entry, "failed", { problem, uncertain: outcomeUnknown(problem) });
          else if (outcomeUnknown(problem)) recover(entry, problem);
          // Refused: nothing happened.
          else end(entry, "failed", { problem, uncertain: false });
        },
      );
      return tracked(entry);
    },

    attach(family, handle, report) {
      const known = byId.get(`${family.name}:${family.id(handle)}`);
      if (known) return tracked(known as unknown as Entry<typeof handle, never>);
      const entry = entryFor(family, undefined, report, {
        state: "running",
        key: null,
        handle,
        problem: null,
        uncertain: false,
      });
      const phase = family.phase(handle);
      if (phase === "running") accept(entry, { handle });
      else {
        // Already over when it was found: nothing to follow or to say.
        active.delete(entry as Entry<unknown, unknown>);
        entry.snapshot = { ...entry.snapshot, state: phase };
      }
      return tracked(entry);
    },

    clear,
    dispose() {
      clear();
      unfocus();
    },
  };
}
