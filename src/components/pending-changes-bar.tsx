import type { ReactNode } from "react";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "cn";

export interface PendingChangesBarProps {
  // How many changes are waiting. With none the bar is not shown.
  readonly count: number;
  // What they are called, one and many: "unapplied change" and
  // "unapplied changes".
  readonly noun?: { readonly one: string; readonly many: string };
  // After the count, quieter: what waiting means, or what the changes are.
  // "Nothing has changed for readers yet." "2 edited, 1 inserted."
  readonly note?: ReactNode;
  // What the main button does: "Save", "Review plan", "Commit changes".
  readonly applyLabel: string;
  readonly onApply: () => void;
  readonly discardLabel?: string;
  readonly onDiscard: () => void;
  // The changes are being applied: both buttons wait.
  readonly pending?: boolean;
  // floating: over the foot of a page, staying in view as it scrolls.
  // docked: the foot of a pane that has its own scrolling.
  readonly variant?: "floating" | "docked";
  readonly className?: string;
}

// Changes that have been made on the page and not yet sent: how many, what
// that means, and the two things to do with them.
//
// Its place in the page is always there, so that a screen reader hears the
// count when the first change is made.
export function PendingChangesBar({
  count,
  noun = { one: "unsaved change", many: "unsaved changes" },
  note,
  applyLabel,
  onApply,
  discardLabel = "Discard",
  onDiscard,
  pending = false,
  variant = "floating",
  className,
}: PendingChangesBarProps) {
  const floating = variant === "floating";
  return (
    <section
      aria-label="Changes not yet applied"
      data-slot="pending-changes-bar"
      data-variant={variant}
      className={cn(
        // With nothing waiting it takes no room, and is still there to speak.
        count === 0 && "sr-only",
        // What sticks to the foot of the window is this, with the gap under
        // the bar inside it. A bar that kept the gap by its own offset
        // would be pushed up over the page's last line at the page's end.
        count > 0 && floating && "pointer-events-none sticky bottom-0 z-10 pb-4",
        className,
      )}
    >
      <div
        data-slot="pending-changes"
        className={cn(
          count > 0 &&
            (floating
              ? "pointer-events-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border bg-card p-3 pl-4 shadow-lg"
              : "flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t bg-card px-3 py-1.5"),
        )}
      >
        <p aria-live="polite" className={cn("min-w-0", floating ? "text-[0.8125rem]" : "text-xs")}>
          {count > 0 && (
            <>
              <span className="tabular font-medium">
                {count} {count === 1 ? noun.one : noun.many}
              </span>
              {note && <span className="text-muted-foreground">. {note}</span>}
            </>
          )}
        </p>
        {count > 0 && (
          <div className={cn("flex gap-2", !floating && "ml-auto")}>
            <Button
              type="button"
              variant="ghost"
              size={floating ? "default" : "xs"}
              disabled={pending}
              onClick={onDiscard}
            >
              {discardLabel}
            </Button>
            <Button
              type="button"
              size={floating ? "default" : "xs"}
              disabled={pending}
              aria-busy={pending || undefined}
              onClick={onApply}
            >
              {pending && <Loader2Icon data-icon="inline-start" aria-hidden="true" className="animate-spin" />}
              {applyLabel}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
