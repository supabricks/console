import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useApi } from "../queries/context";
import type { OperationFamily, OperationReport, OperationSnapshot, OperationState } from "./family";
import type { Tracked } from "./tracker";

// Long work, as a page uses it:
//
//   const resize = useOperation(family, {
//     report: (size) => ({ on, started: "Resizing…", finished: "Resized", failed: "Could not resize" }),
//   });
//   <Button disabled={resize.busy} onClick={() => resize.start(size)} />
//   {resize.state === "unknown" && "Checking what happened"}
//
// The page shows the state; the tracker does the work, and goes on doing it
// when the page has gone.

export interface UseOperationOptions<Handle, Args> {
  // What to say of it to someone looking elsewhere.
  report?: (args: Args) => OperationReport;
  // Work that is already running, found in a list: it is followed as if it
  // had been started here.
  running?: Handle | null | undefined;
  // Told once when it ends, in any way, while this page is still there.
  onSettled?: (snapshot: OperationSnapshot<Handle>) => void;
}

export interface OperationControls<Handle, Args> {
  readonly state: OperationState | "idle";
  // What the server last said of the work.
  readonly handle: Handle | null;
  readonly problem: OperationSnapshot<Handle>["problem"];
  readonly uncertain: boolean;
  // The request is out, the work is running, or what happened is being
  // found out: the action is not offered.
  readonly busy: boolean;
  // Does nothing while busy: a second click is the first one.
  start(args: Args): void;
  cancel(): Promise<void>;
  // Back to idle, to start again after it has ended.
  reset(): void;
}

// What is read while nothing is followed. Its state is never shown: the
// hook says "idle" then.
const NONE: OperationSnapshot<never> = { state: "running", key: null, handle: null, problem: null, uncertain: false };
const BUSY: readonly string[] = ["submitting", "running", "unknown"];
const nothing = () => () => {};

export function useOperation<Handle, Args = void>(
  family: OperationFamily<Handle, Args>,
  options: UseOperationOptions<Handle, Args> = {},
): OperationControls<Handle, Args> {
  const { operations } = useApi();
  const [tracked, setTracked] = useState<Tracked<Handle> | null>(null);
  // What a click reads, so that two in one turn start one operation.
  const current = useRef<Tracked<Handle> | null>(null);
  const latest = useRef({ family, options });
  useEffect(() => {
    latest.current = { family, options };
  });

  const follow = useCallback((next: Tracked<Handle> | null) => {
    current.current = next;
    setTracked(next);
  }, []);

  const { running } = options;
  useEffect(() => {
    if (running === null || running === undefined || current.current) return;
    follow(operations.attach(latest.current.family as OperationFamily<Handle, never>, running));
  }, [running, operations, follow]);

  const snapshot = useSyncExternalStore(
    tracked ? tracked.subscribe : nothing,
    () => (tracked ? tracked.get() : (NONE as OperationSnapshot<Handle>)),
  );
  const state = tracked ? snapshot.state : "idle";

  const told = useRef<Tracked<Handle> | null>(null);
  useEffect(() => {
    if (!tracked || BUSY.includes(state) || told.current === tracked) return;
    told.current = tracked;
    latest.current.options.onSettled?.(snapshot);
  }, [tracked, state, snapshot]);

  const start = useCallback(
    (args: Args) => {
      if (current.current && BUSY.includes(current.current.get().state)) return;
      const { family: now, options: with_ } = latest.current;
      follow(operations.start(now, args, with_.report?.(args)));
    },
    [operations, follow],
  );
  const cancel = useCallback(() => current.current?.cancel() ?? Promise.resolve(), []);
  const reset = useCallback(() => {
    if (current.current && BUSY.includes(current.current.get().state)) return;
    follow(null);
  }, [follow]);

  return {
    state,
    handle: tracked ? snapshot.handle : null,
    problem: tracked ? snapshot.problem : null,
    uncertain: tracked ? snapshot.uncertain : false,
    busy: BUSY.includes(state),
    start,
    cancel,
    reset,
  };
}
