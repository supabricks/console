import { type ReactNode, useRef } from "react";
import { ArrowRightIcon } from "lucide-react";
import { useOverflows } from "@/ui/use-overflows";
import { cn } from "cn";

// One line of what an action will change.
//
// - change: a setting that has one value now and will have another.
// - add, remove: a thing that will be there, or no longer be. `verb` is
//   the word for it where "Add" or "Remove" is not: "Grant", "Revoke".
export type Change =
  | {
      readonly kind?: "change";
      readonly id: string;
      readonly label: ReactNode;
      readonly before: ReactNode;
      readonly after: ReactNode;
    }
  | {
      readonly kind: "add" | "remove";
      readonly id: string;
      readonly verb?: string;
      readonly label: ReactNode;
    };

export interface ChangeReviewProps {
  // What the list is: "Changes to orders-db". Its accessible name.
  readonly label: string;
  readonly changes: readonly Change[];
  readonly className?: string;
}

const VERB = { add: "Add", remove: "Remove" } as const;

// What an action will change, line by line, read before it is approved:
// each setting's value now and after, each thing added or removed.
//
// A long one scrolls inside itself, so that the buttons under it stay in
// reach.
export function ChangeReview({ label, changes, className }: ChangeReviewProps) {
  const list = useRef<HTMLUListElement>(null);
  const overflows = useOverflows(list);
  return (
    <ul
      ref={list}
      aria-label={label}
      data-slot="change-review"
      // While it scrolls it can be reached and scrolled by the keyboard.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={overflows ? 0 : undefined}
      className={cn(
        "grid max-h-72 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-3 overflow-y-auto rounded-md border bg-muted/40 text-[0.8125rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {changes.map((change) =>
        "before" in change ? (
          <li
            key={change.id}
            data-kind="change"
            className="col-span-4 grid grid-cols-subgrid items-baseline border-b px-3 py-2 last:border-b-0"
          >
            <span className="text-muted-foreground">{change.label}</span>
            <span className="tabular min-w-0 break-words">
              <span className="sr-only">now </span>
              {change.before}
            </span>
            <ArrowRightIcon aria-hidden="true" className="size-3.5 self-center text-muted-foreground" />
            <span className="tabular min-w-0 font-medium break-words">
              <span className="sr-only">will be </span>
              {change.after}
            </span>
          </li>
        ) : (
          <li
            key={change.id}
            data-kind={change.kind}
            className="col-span-4 grid grid-cols-subgrid items-baseline border-b px-3 py-2 last:border-b-0"
          >
            <span className={cn("font-medium", change.kind === "add" ? "text-success" : "text-destructive")}>
              {change.verb ?? VERB[change.kind]}
            </span>
            <span className="col-span-3 min-w-0 break-words">{change.label}</span>
          </li>
        ),
      )}
    </ul>
  );
}
