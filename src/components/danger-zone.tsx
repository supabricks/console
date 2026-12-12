import { type ReactNode, useId } from "react";
import { cn } from "cn";
import { Button } from "@/ui/button";

export interface DangerZoneProps {
  readonly title?: ReactNode;
  readonly className?: string;
  // DangerActions.
  readonly children: ReactNode;
}

// The last section of a settings page: what cannot be undone, or disturbs
// whoever is using the thing. Set apart in a red outline so that none of it
// is clicked in passing.
export function DangerZone({ title = "Danger zone", className, children }: DangerZoneProps) {
  const heading = useId();
  return (
    <section data-slot="danger-zone" aria-labelledby={heading} className={className}>
      <h2 id={heading} className="mb-2.5 text-[15px] font-semibold">
        {title}
      </h2>
      <div className="divide-y divide-destructive/20 rounded-lg border border-destructive/30">
        {children}
      </div>
    </section>
  );
}

export interface DangerActionProps {
  // What it does: "Delete this database".
  readonly title: ReactNode;
  // What is lost or disturbed, in particulars.
  readonly description: ReactNode;
  // The button's words: "Delete database".
  readonly action: string;
  readonly icon?: ReactNode;
  readonly onAction: () => void;
  // - destructive: it removes something. The button is red.
  // - caution: it disturbs without removing, such as a full resync.
  readonly tone?: "destructive" | "caution";
  readonly disabled?: boolean;
  readonly className?: string;
}

// One action of a DangerZone. Its button does not do the thing: it opens the
// dialog that says what will happen and asks for confirmation.
export function DangerAction({
  title,
  description,
  action,
  icon,
  onAction,
  tone = "destructive",
  disabled = false,
  className,
}: DangerActionProps) {
  const about = useId();
  return (
    <div
      data-slot="danger-action"
      className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4", className)}
    >
      <div id={about} className="min-w-0 flex-1 basis-64">
        <div className="font-medium">{title}</div>
        <div className="mt-0.5 max-w-[72ch] text-[13px] text-muted-foreground">{description}</div>
      </div>
      <Button
        variant={tone === "destructive" ? "destructive" : "outline"}
        className="shrink-0"
        disabled={disabled}
        aria-describedby={about}
        onClick={onAction}
      >
        {icon}
        {action}
      </Button>
    </div>
  );
}
