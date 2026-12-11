import type { ReactNode } from "react";
import { cn } from "cn";

export interface ListToolbarProps {
  // The search field and any filters, in the order they are shown.
  readonly children?: ReactNode;
  // How much of the list is shown: "3 of 12", "12 jobs".
  readonly count?: ReactNode;
  // At the right: what is done with the whole list, such as "Export".
  readonly actions?: ReactNode;
  readonly className?: string;
}

// The row above a list: a search field, filters, how many are shown, and at
// the right what is done with the list. It wraps where it has no room.
//
// The count is a status: when a filter changes it, a screen reader says the
// new one.
export function ListToolbar({ children, count, actions, className }: ListToolbarProps) {
  return (
    <div data-slot="list-toolbar" className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
      {count !== undefined && count !== null && (
        <output data-slot="list-toolbar-count" className="text-xs text-muted-foreground">
          {count}
        </output>
      )}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}
