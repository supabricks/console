import type { ReactNode } from "react";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "cn";

export interface WriteOnlyValueProps {
  // What it is the value of, for the button's name: "STRIPE_KEY", "the
  // client secret".
  readonly of: string;
  // Whether there is one. It is never given to the console, so this is
  // all that is known of it.
  readonly set: boolean;
  // Under the dots: when it was set and by whom.
  readonly detail?: ReactNode;
  readonly onReplace: () => void;
  readonly disabled?: boolean;
  readonly className?: string;
}

// A value that can be set and replaced and never read back: a secret, a
// client secret. It shows that there is one, and the way to replace it.
export function WriteOnlyValue({ of, set, detail, onReplace, disabled, className }: WriteOnlyValueProps) {
  return (
    <div
      data-slot="write-only-value"
      data-set={set ? "" : undefined}
      className={cn(
        "flex min-w-0 items-center justify-between gap-3 rounded-md border bg-muted/40 py-2 pr-2 pl-3",
        className,
      )}
    >
      <div className="min-w-0 text-[0.8125rem]">
        {set ? (
          <>
            {/* The dots are a picture of a value, not the value's length. */}
            <span aria-hidden="true" className="font-mono tracking-widest">
              ••••••••••••
            </span>
            <span className="sr-only">Set. It cannot be read back.</span>
            {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
          </>
        ) : (
          <span className="text-warning">No value yet</span>
        )}
      </div>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onReplace}>
        {set && <RefreshCwIcon data-icon="inline-start" />}
        {/* The words on it begin its name, and the rest says which. */}
        {set ? "Replace" : "Set value"}{" "}
        <span className="sr-only">
          {set ? "value " : ""}of {of}
        </span>
      </Button>
    </div>
  );
}
