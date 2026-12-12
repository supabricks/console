import type { ReactNode } from "react";
import { cn } from "cn";

export interface EmptyProps {
  readonly title: ReactNode;
  // One line of help: why there is nothing, or what to do.
  readonly children?: ReactNode;
  // Above the title.
  readonly icon?: ReactNode;
  // One action that fills the place: "New database".
  readonly action?: ReactNode;
  // - default: a dashed box that stands where the content would be.
  // - compact: no box, for the inside of a Section or a pane that is one.
  readonly size?: "default" | "compact";
  readonly className?: string;
}

// What stands in a place that has nothing in it yet: a list with no rows, a
// pane with nothing selected. It says what is missing and what to do, and
// can hold the one action that fills the place.
//
// Nothing left by a filter is a different case: say what the filter is, and
// offer to clear it.
export function Empty({ title, children, icon, action, size = "default", className }: EmptyProps) {
  const compact = size === "compact";
  return (
    <div
      data-slot="empty"
      data-size={size}
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact
          ? "gap-1 px-4 py-8 text-[13px]"
          : "gap-2 rounded-lg border border-dashed px-6 py-12",
        className,
      )}
    >
      {icon && (
        <div
          aria-hidden="true"
          className={cn("text-muted-foreground", compact ? "[&>svg]:size-4" : "mb-1 [&>svg]:size-5")}
        >
          {icon}
        </div>
      )}
      <div className="font-medium">{title}</div>
      {children && <div className="max-w-md text-muted-foreground">{children}</div>}
      {action && <div className={compact ? "mt-2" : "mt-3"}>{action}</div>}
    </div>
  );
}
