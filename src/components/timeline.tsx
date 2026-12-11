import type { ReactNode } from "react";
import { CheckIcon, Loader2Icon, XIcon } from "lucide-react";
import { cn } from "cn";

export interface TimelineProps {
  // The list's accessible name, when no heading beside it gives one.
  readonly label?: string;
  readonly className?: string;
  // TimelineItem elements, in order.
  readonly children: ReactNode;
}

// Things in the order they happen, joined by a line: the steps of something
// that is running (done, in progress, failed, not started), or the events
// of something that happened.
export function Timeline({ label, className, children }: TimelineProps) {
  return (
    <ol data-slot="timeline" aria-label={label} className={cn("text-[0.8125rem]", className)}>
      {children}
    </ol>
  );
}

export type TimelineState = "done" | "active" | "failed" | "pending" | "event";

export interface TimelineItemProps {
  // Where the step stands. "event" is something that happened, with no
  // state of its own: a small dot. Left out, "event".
  readonly state?: TimelineState;
  readonly title: ReactNode;
  // Under the title, in smaller, quieter type: how much, how long, when.
  readonly sub?: ReactNode;
  // Under those: a Progress bar for the step in progress, or a Callout.
  readonly children?: ReactNode;
  // What went wrong, in the server's words. Shown as it was written, in the
  // monospaced face, and long lines wrap.
  readonly error?: ReactNode;
  readonly className?: string;
}

// The state is said in words to a screen reader; colour and shape alone
// say it to the eye.
const SAID: Record<TimelineState, string> = {
  done: "Done: ",
  active: "In progress: ",
  failed: "Failed: ",
  pending: "Not started: ",
  event: "",
};

function Mark({ state }: { state: TimelineState }) {
  if (state === "event") {
    return (
      <span
        data-slot="timeline-mark"
        className="mt-1.5 mb-0.5 size-2 rounded-full bg-muted-foreground/60"
      />
    );
  }
  return (
    <span
      data-slot="timeline-mark"
      className={cn(
        "mt-px flex size-5 items-center justify-center rounded-full border [&_svg]:size-3",
        state === "done" && "border-success bg-success text-background",
        state === "failed" && "border-destructive bg-destructive text-background",
        state === "active" && "border-info text-info",
        state === "pending" && "border-border",
      )}
    >
      {state === "done" && <CheckIcon aria-hidden="true" strokeWidth={3} />}
      {state === "failed" && <XIcon aria-hidden="true" strokeWidth={3} />}
      {state === "active" && (
        <Loader2Icon aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
      )}
    </span>
  );
}

// One step or event of a Timeline. The line runs from its mark to the next
// one's, and stops at the last.
export function TimelineItem({
  state = "event",
  title,
  sub,
  children,
  error,
  className,
}: TimelineItemProps) {
  const quiet = state === "pending";
  return (
    <li
      data-slot="timeline-item"
      data-state={state}
      aria-current={state === "active" ? "step" : undefined}
      className={cn("group/item flex gap-3", className)}
    >
      <span className={cn("flex flex-col items-center", state === "event" ? "w-2" : "w-5")}>
        <Mark state={state} />
        <span
          aria-hidden="true"
          className={cn(
            "w-px flex-1 group-last/item:hidden",
            state === "done" ? "bg-success/50" : "bg-border",
          )}
        />
      </span>
      <div className={cn("min-w-0 flex-1", state === "event" ? "pb-3" : "pb-5", "group-last/item:pb-0")}>
        <div className={cn(quiet ? "text-muted-foreground" : state !== "event" && "font-medium")}>
          <span className="sr-only">{SAID[state]}</span>
          {title}
        </div>
        {sub && <div className="tabular text-xs text-muted-foreground">{sub}</div>}
        {children && <div className="mt-2">{children}</div>}
        {error && (
          <div
            data-slot="timeline-error"
            className="mt-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
          >
            {error}
          </div>
        )}
      </div>
    </li>
  );
}
