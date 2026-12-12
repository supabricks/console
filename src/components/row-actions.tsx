import type { ReactNode } from "react";
import { MoreHorizontalIcon } from "lucide-react";
import { cn } from "cn";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/ui/dropdown-menu";
import { IconButton } from "@/ui/icon-button";

export interface RowActionsProps {
  // The name of the menu's button, which says whose actions they are:
  // "Actions for checkout".
  readonly label: string;
  // The one action worth a button of its own, before the menu: a ghost
  // Button or an IconButton.
  readonly primary?: ReactNode;
  // The menu's items: DropdownMenuItem and DropdownMenuSeparator. With none
  // there is no menu.
  readonly children?: ReactNode;
  readonly className?: string;
}

// What can be done to one row of a list, in its last cell: at most one
// action as a button, and the rest in a menu behind "more".
//
// In a DataTable whose rows can be clicked, a click on these does not also
// count as a click on the row: the table sees to that.
export function RowActions({ label, primary, children, className }: RowActionsProps) {
  return (
    <div data-slot="row-actions" className={cn("flex items-center justify-end gap-0.5", className)}>
      {primary}
      {children && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={label}>
              <MoreHorizontalIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">{children}</DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
