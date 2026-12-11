import { cn } from "cn";

export interface SeverityBadgeProps {
  readonly severity: "critical" | "warning";
  // The alert is over: the word and its mark are quieter.
  readonly muted?: boolean;
  readonly className?: string;
}

// How serious an alert is: a word and a shape. A filled square is critical
// and a hollow one a warning, so the two differ without colour. It is a
// square where a status has a dot: severity is not a state.
export function SeverityBadge({ severity, muted = false, className }: SeverityBadgeProps) {
  return (
    <span
      data-slot="severity-badge"
      data-severity={severity}
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.8125rem] whitespace-nowrap",
        muted && "text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-2 shrink-0 rounded-[2px]",
          severity === "critical"
            ? muted
              ? "bg-muted-foreground"
              : "bg-destructive"
            : cn("border-[1.5px]", muted ? "border-muted-foreground" : "border-warning"),
        )}
      />
      {severity === "critical" ? "Critical" : "Warning"}
    </span>
  );
}
