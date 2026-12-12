import type { MouseEvent, ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/ui/button";
import { Skeleton } from "@/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/table";

export interface DataTableColumn<T> {
  readonly id: string;
  // The column's heading. A column of buttons still needs one, for a screen
  // reader: <span className="sr-only">Actions</span>.
  readonly header: ReactNode;
  readonly cell: (row: T) => ReactNode;
  // "end" for numbers, and for the actions at the end of a row.
  readonly align?: "start" | "end";
  // A CSS width: "6rem", "20%".
  readonly width?: string;
  // The heading is a button that asks for the list in this column's order.
  readonly sortable?: boolean;
}

export type DataTableSort = {
  readonly columnId: string;
  readonly direction: "asc" | "desc";
} | null;

export type DataTableState =
  | { readonly kind: "ready" }
  | { readonly kind: "loading" }
  | { readonly kind: "error"; readonly message: string; readonly onRetry?: () => void };

export interface DataTableProps<T> {
  // The table's accessible name: "Databases". It is not shown.
  readonly caption: string;
  readonly rows: readonly T[];
  readonly columns: readonly DataTableColumn<T>[];
  readonly getRowId: (row: T) => string;
  // Left out, the rows are ready.
  readonly state?: DataTableState;
  // What stands in place of the rows when there are none: usually a compact
  // Empty with the action that adds the first.
  readonly empty: ReactNode;
  // What stands there when a filter hides every row: what the filter is, and
  // the way to clear it. Give it only while a filter is on.
  readonly filteredEmpty?: ReactNode;
  // A row was chosen: open its sheet, or go to its page. The first column's
  // cell is then a button, so that the keyboard can choose it too.
  readonly onRowClick?: (row: T) => void;
  // The id of the row whose details are open beside the table.
  readonly selectedRowId?: string | null;
  // The order to show in the header. The table does not sort: the page or
  // the server does.
  readonly sort?: DataTableSort;
  readonly onSortChange?: (sort: DataTableSort) => void;
  // Above the table: usually a ListToolbar.
  readonly toolbar?: ReactNode;
  // Under the rows: usually a Pager, or a note.
  readonly footer?: ReactNode;
  // Without a box of its own, for the inside of a flush Section.
  readonly flush?: boolean;
  readonly className?: string;
}

// The rows a table shows while it has none of its own to show.
const WAITING = [72, 56, 64, 48, 60];

// A list of things of one kind: databases, jobs, keys, runs. It is for
// resources, not for the rows of a database table, which a DataGrid shows.
//
// It always knows what to show when it has no rows: it is loading, it
// failed, there are none yet, or a filter hides them all. Sorting and paging
// are the page's: the table shows the order it is given and asks for
// another, so a list paged by a server and a short one in memory use it the
// same way.
export function DataTable<T>({
  caption,
  rows,
  columns,
  getRowId,
  state = { kind: "ready" },
  empty,
  filteredEmpty,
  onRowClick,
  selectedRowId,
  sort,
  onSortChange,
  toolbar,
  footer,
  flush = false,
  className,
}: DataTableProps<T>) {
  const nextSort = (id: string): DataTableSort =>
    sort?.columnId !== id
      ? { columnId: id, direction: "asc" }
      : sort.direction === "asc"
        ? { columnId: id, direction: "desc" }
        : null;

  // A click anywhere in a row chooses it, except on something in the row
  // that is clicked for itself (a link, a button, a menu), on something the
  // row opened elsewhere in the page (its menu's items), and at the end of
  // selecting text.
  const chooseByClick = (row: T) => (event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target)) return;
    const own = target.closest("a, button, input, select, textarea, label");
    if (own && event.currentTarget.contains(own)) return;
    if (window.getSelection()?.toString()) return;
    onRowClick?.(row);
  };

  const whole = (content: ReactNode, alert = false) => (
    <TableRow className="hover:bg-transparent">
      <TableCell
        data-slot="data-table-message"
        colSpan={columns.length}
        role={alert ? "alert" : undefined}
        className="p-0 whitespace-normal"
      >
        {content}
      </TableCell>
    </TableRow>
  );

  return (
    <div data-slot="data-table" className={cn("min-w-0", className)}>
      {toolbar && <div className={flush ? "border-b px-4 py-2.5" : "mb-3"}>{toolbar}</div>}
      <div
        className={cn(
          "[&_td:first-child]:pl-4 [&_td:last-child]:pr-3 [&_th:first-child]:pl-4 [&_th:last-child]:pr-3",
          !flush && "overflow-hidden rounded-lg border bg-card",
        )}
      >
        <Table aria-busy={state.kind === "loading" || undefined}>
          <TableCaption className="sr-only">
            {caption}
            {state.kind === "loading" && ", loading"}
          </TableCaption>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              {columns.map((column) => {
                const direction = sort?.columnId === column.id ? sort.direction : null;
                const sorts = column.sortable && onSortChange !== undefined;
                return (
                  <TableHead
                    key={column.id}
                    scope="col"
                    style={column.width ? { width: column.width } : undefined}
                    aria-sort={
                      !sorts
                        ? undefined
                        : direction === "asc"
                          ? "ascending"
                          : direction === "desc"
                            ? "descending"
                            : "none"
                    }
                    className={cn(column.align === "end" && "text-right")}
                  >
                    {sorts ? (
                      <button
                        type="button"
                        className={cn(
                          "-mx-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 font-medium outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50",
                          column.align === "end" && "flex-row-reverse",
                        )}
                        onClick={() => onSortChange(nextSort(column.id))}
                      >
                        {column.header}
                        {direction === "asc" ? (
                          <ArrowUpIcon aria-hidden="true" className="size-3" />
                        ) : direction === "desc" ? (
                          <ArrowDownIcon aria-hidden="true" className="size-3" />
                        ) : (
                          <ChevronsUpDownIcon
                            aria-hidden="true"
                            className="size-3 text-muted-foreground/70"
                          />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {state.kind === "loading" &&
              WAITING.map((width, line) => (
                // oxlint-disable-next-line react/no-array-index-key
                <TableRow key={line} aria-hidden="true" className="hover:bg-transparent">
                  {columns.map((column, at) => (
                    <TableCell key={column.id}>
                      <Skeleton
                        className={cn("h-4", column.align === "end" && "ml-auto")}
                        style={{ width: `${at === 0 ? width : Math.max(24, width - 16 - at * 4)}%` }}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            {state.kind === "error" &&
              whole(
                // The cell keeps the first column's inset, so the message
                // starts under the first heading.
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="text-destructive">{state.message}</span>
                  {state.onRetry && (
                    <Button variant="outline" size="sm" onClick={state.onRetry}>
                      Try again
                    </Button>
                  )}
                </div>,
                true,
              )}
            {state.kind === "ready" && rows.length === 0 && whole(filteredEmpty ?? empty)}
            {state.kind === "ready" &&
              rows.map((row) => {
                const id = getRowId(row);
                return (
                  <TableRow
                    key={id}
                    data-state={selectedRowId === id ? "selected" : undefined}
                    className={cn(onRowClick && "cursor-pointer")}
                    onClick={onRowClick ? chooseByClick(row) : undefined}
                  >
                    {columns.map((column, at) => (
                      <TableCell
                        key={column.id}
                        className={cn(column.align === "end" && "tabular text-right")}
                      >
                        {onRowClick && at === 0 ? (
                          <button
                            type="button"
                            data-slot="data-table-row-button"
                            className="-m-1 rounded-sm p-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            onClick={() => onRowClick(row)}
                          >
                            {column.cell(row)}
                          </button>
                        ) : (
                          column.cell(row)
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
        {footer && (
          <div
            data-slot="data-table-footer"
            className="flex flex-wrap items-center gap-3 border-t px-4 py-2 text-xs text-muted-foreground"
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
