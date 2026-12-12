import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent, ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, KeyRoundIcon, Link2Icon } from "lucide-react";
import { cn } from "cn";
import { Checkbox } from "@/ui/checkbox";
import { notify } from "./notify";
import { copyText } from "./copy-text";
import { formatCount } from "@/lib/format";

export interface GridColumn {
  readonly name: string;
  // The type as the server names it: "integer", "numeric(12,2)", "text".
  readonly type: string;
  // Part of the primary key. Such a column cannot be edited here.
  readonly pk?: boolean;
  // What the column refers to: "customers.id".
  readonly fk?: string;
}

// One row: a value for each column, in the columns' order. A value is the
// exact string the server returned, or null for SQL NULL.
export type GridRow = readonly (string | null)[];

export type GridSort = {
  readonly column: string;
  readonly direction: "asc" | "desc";
} | null;

export interface GridEdit {
  // The cells with a change not yet written, each as `${rowId}:${column}`.
  readonly dirty: ReadonlySet<string>;
  // The ids of the rows marked for deletion.
  readonly deleted: ReadonlySet<string>;
  // A cell was given a new value: a string, which may be empty, or null for
  // SQL NULL. Called only when the value differs from the one shown.
  readonly onEdit: (rowId: string, column: string, value: string | null) => void;
}

export interface DataGridProps {
  // The grid's accessible name: "Rows of public.orders", "Result".
  readonly label: string;
  readonly columns: readonly GridColumn[];
  // Shown in the order given. The grid does not sort, filter or page.
  readonly rows: readonly GridRow[];
  // A row's id, for selection and editing. Left out, it is the row's position.
  readonly rowKey?: (row: GridRow, index: number) => string;
  // The rows are not all there are: how many are shown and which limit cut
  // them. The grid says so under the rows.
  readonly truncated?: { readonly shown: number; readonly limit: "rows" | "bytes" };
  // The sort to show in the header. With onSortChange the column headers are
  // buttons that go from ascending to descending to none.
  readonly sort?: GridSort;
  readonly onSortChange?: (sort: GridSort) => void;
  // With onSelectionChange there is a column of checkboxes.
  readonly selection?: ReadonlySet<string>;
  readonly onSelectionChange?: (ids: ReadonlySet<string>) => void;
  // Left out, the grid is read-only and a double click copies a cell.
  readonly edit?: GridEdit;
  // What to show under the header when there are no rows.
  readonly empty?: ReactNode;
  readonly className?: string;
}

// Types whose values are numbers, in PostgreSQL's and Spark's names for
// them. Their columns are set flush right in tabular figures.
const NUMERIC =
  /^(?:(?:small|big|tiny)?int(?:eger)?[248]?|(?:small|big)?serial[248]?|numeric|decimal|dec|real|double(?: precision)?|float[48]?|money|long|short|byte)(?:\s*\(.*\))?$/i;

const isNumericType = (type: string) => NUMERIC.test(type.trim());

const NO_IDS: ReadonlySet<string> = new Set();

// A value longer than this gets a title, so that the whole of a value cut
// short by its column can be read by pointing at it.
const TITLE_FROM = 40;

interface Editing {
  readonly rowId: string;
  readonly row: number;
  // The column's position in `columns`.
  readonly column: number;
  readonly value: string | null;
  readonly original: string | null;
}

function parseCell(target: EventTarget): { row: number; col: number } | null {
  const cell = (target as HTMLElement).closest<HTMLElement>("[data-cell]");
  const [row, col] = (cell?.dataset["cell"] ?? "").split(":").map(Number);
  if (row === undefined || col === undefined || Number.isNaN(row) || Number.isNaN(col)) return null;
  return { row, col };
}

function Value({ value }: { value: string | null }) {
  if (value === null)
    return (
      <span className="rounded bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground">
        NULL
      </span>
    );
  if (value === "") return <span className="font-sans text-muted-foreground">(empty string)</span>;
  return value;
}

interface CellEditorProps {
  readonly name: string;
  readonly value: string | null;
  readonly onChange: (value: string | null) => void;
  // keep: write the value if it changed. refocus: put focus back on the cell.
  readonly onFinish: (keep: boolean, refocus: boolean) => void;
}

// The editor of one cell: a text field, and a button for SQL NULL, which no
// text can say. An empty field is the empty string.
function CellEditor({ name, value, onChange, onFinish }: CellEditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  // Focus moving between the field and the button is not leaving.
  const onBlur = (event: FocusEvent) => {
    if (!box.current?.contains(event.relatedTarget as Node | null)) onFinish(true, false);
  };
  // The editor's keys go no further: the grid would take the Enter that
  // closes the editor for the Enter that opens it.
  const onEscape = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key !== "Escape") return;
    event.preventDefault();
    onFinish(false, true);
  };
  return (
    <div
      ref={box}
      data-slot="data-grid-editor"
      className="flex items-center gap-1 bg-background pr-1 outline-2 -outline-offset-2 outline-primary"
    >
      <input
        ref={input}
        aria-label={`Edit ${name}`}
        className="min-w-32 flex-1 bg-transparent px-3 py-1 font-mono outline-none placeholder:font-sans placeholder:text-muted-foreground"
        value={value ?? ""}
        placeholder={value === null ? "NULL" : "(empty string)"}
        spellCheck={false}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        onKeyDown={(event) => {
          onEscape(event);
          if (event.key !== "Enter") return;
          event.preventDefault();
          onFinish(true, true);
        }}
      />
      <button
        type="button"
        disabled={value === null}
        className="shrink-0 rounded border px-1.5 font-sans text-[11px] font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        // The field keeps focus while the button is pressed, so pressing it
        // is not taken for leaving the editor.
        onMouseDown={(event) => event.preventDefault()}
        onBlur={onBlur}
        onKeyDown={onEscape}
        onClick={() => {
          onChange(null);
          onFinish(true, true);
        }}
      >
        Set NULL
      </button>
    </div>
  );
}

interface RowProps {
  readonly index: number;
  readonly id: string;
  readonly row: GridRow;
  readonly columns: readonly GridColumn[];
  readonly numeric: readonly boolean[];
  readonly selectable: boolean;
  readonly selected: boolean;
  readonly deleted: boolean;
  // The positions of the columns with an unwritten change, as "1,4".
  readonly dirty: string;
  // The position of the cell that can be tabbed to, counting the checkbox,
  // or -1 when it is in another row.
  readonly activeCol: number;
  readonly editingColumn: number;
  readonly editor: ReactNode;
  readonly onToggle: (id: string, checked: boolean) => void;
}

const CELL =
  "max-w-80 border-r border-b font-mono whitespace-nowrap outline-none focus:outline-2 focus:-outline-offset-2 focus:outline-ring";

// A row is rendered again only when something about it changed, so moving
// through a thousand rows with the arrow keys renders two of them.
const Row = memo(function Row({
  index,
  id,
  row,
  columns,
  numeric,
  selectable,
  selected,
  deleted,
  dirty,
  activeCol,
  editingColumn,
  editor,
  onToggle,
}: RowProps) {
  const offset = selectable ? 1 : 0;
  const changed = dirty === "" ? null : new Set(dirty.split(",").map(Number));
  return (
    <tr
      data-slot="data-grid-row"
      data-deleted={deleted || undefined}
      aria-selected={selectable ? selected : undefined}
      className={cn(
        "hover:bg-muted/40",
        selected && "bg-primary/8 hover:bg-primary/12",
        deleted && "bg-destructive/8 text-muted-foreground line-through hover:bg-destructive/12",
      )}
    >
      {selectable && (
        <td className="border-r border-b px-2">
          <Checkbox
            data-cell={`${index}:0`}
            tabIndex={activeCol === 0 ? 0 : -1}
            aria-label={`Select row ${index + 1}`}
            className="mx-auto"
            checked={selected}
            onCheckedChange={(checked) => onToggle(id, checked === true)}
          />
        </td>
      )}
      {columns.map((_, c) => {
        const value = row[c] ?? null;
        const isDirty = changed?.has(c) ?? false;
        const isEditing = editingColumn === c;
        return (
          <td
            // A result may have two columns of one name.
            // oxlint-disable-next-line react/no-array-index-key
            key={c}
            data-cell={`${index}:${c + offset}`}
            data-dirty={isDirty || undefined}
            tabIndex={activeCol === c + offset ? 0 : -1}
            title={value !== null && value.length > TITLE_FROM ? value : undefined}
            className={cn(
              CELL,
              isEditing ? "p-0" : "px-3 py-1",
              numeric[c] && "tabular text-right",
              isDirty && "bg-warning/12 shadow-[inset_2px_0_0_var(--warning)]",
            )}
          >
            {isEditing ? (
              editor
            ) : (
              <div className="truncate">
                {deleted && c === 0 && <span className="sr-only">Marked for deletion. </span>}
                {isDirty && <span className="sr-only">Edited. </span>}
                <Value value={value} />
              </div>
            )}
          </td>
        );
      })}
    </tr>
  );
});

// Rows and columns of values as the server returned them: the rows of a
// table, the result of a query, a sample.
//
// It is a grid in the sense of the keyboard: one cell at a time can be
// tabbed to, the arrow keys move between cells, and what can be done to a
// cell with a double click can be done with a key.
//
//   read-only   double click or Ctrl C copies the cell
//   with edit   double click, Enter or F2 edits it; Enter keeps the change,
//               Escape drops it, and leaving the cell keeps it
//
// Changes are reported, not applied: the page keeps them and passes back
// rows that show them, with the changed cells in `edit.dirty`.
export function DataGrid({
  label,
  columns,
  rows,
  rowKey,
  truncated,
  sort,
  onSortChange,
  selection = NO_IDS,
  onSelectionChange,
  edit,
  empty = "No rows",
  className,
}: DataGridProps) {
  const selectable = onSelectionChange !== undefined;
  const offset = selectable ? 1 : 0;
  const colCount = columns.length + offset;
  const last = rows.length - 1;
  const hint = useId();
  const scroller = useRef<HTMLDivElement>(null);

  const ids = useMemo(
    () => rows.map((row, index) => (rowKey ? rowKey(row, index) : String(index))),
    [rows, rowKey],
  );
  const numeric = useMemo(() => columns.map((column) => isNumericType(column.type)), [columns]);

  // The cell that can be tabbed to: row -1 is the header.
  const [active, setActive] = useState({ row: 0, col: offset });
  const activeRow = Math.min(active.row, last);
  const activeCol = Math.min(active.col, colCount - 1);

  const [editing, setEditing] = useState<Editing | null>(null);
  // The same, for the handlers: a cell is left and a key pressed in one
  // event, and the second must see what the first did.
  const editingNow = useRef<Editing | null>(null);
  const changeEditing = (next: Editing | null) => {
    editingNow.current = next;
    setEditing(next);
  };

  // Moves focus to a cell and scrolls no further than it takes to show it
  // whole, clear of the header that stays at the top. Left to itself a
  // browser puts the cell under that header, or jumps half a page.
  const focusCell = (row: number, col: number) => {
    const box = scroller.current;
    const cell = box?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`);
    if (!box || !cell) return;
    cell.focus({ preventScroll: true });
    const frame = box.getBoundingClientRect();
    const at = (cell.closest("td, th") ?? cell).getBoundingClientRect();
    if (row >= 0) {
      const top = frame.top + (box.querySelector("thead")?.getBoundingClientRect().height ?? 0);
      const bottom = frame.top + box.clientHeight;
      if (at.top < top) box.scrollTop -= top - at.top;
      else if (at.bottom > bottom) box.scrollTop += at.bottom - bottom;
    }
    const right = frame.left + box.clientWidth;
    if (at.left < frame.left) box.scrollLeft -= frame.left - at.left;
    else if (at.right > right) box.scrollLeft += at.right - right;
  };

  const startEditing = (row: number, column: number) => {
    const definition = columns[column];
    const id = ids[row];
    const values = rows[row];
    if (!edit || !definition || id === undefined || !values) return;
    if (edit.deleted.has(id)) {
      notify.note("This row is marked for deletion");
      return;
    }
    if (definition.pk) {
      notify.note("Primary key columns cannot be edited here");
      return;
    }
    const value = values[column] ?? null;
    changeEditing({ rowId: id, row, column, value, original: value });
  };

  const finishEditing = (keep: boolean, refocus: boolean) => {
    const current = editingNow.current;
    if (!current) return;
    changeEditing(null);
    const name = columns[current.column]?.name;
    if (keep && name !== undefined && current.value !== current.original)
      edit?.onEdit(current.rowId, name, current.value);
    if (refocus) focusCell(current.row, current.column + offset);
  };

  const copyCell = (row: number, column: number) => {
    const values = rows[row];
    if (!values || column >= columns.length) return;
    void copyText(values[column] ?? "NULL", "Cell copied");
  };

  // How many rows a Page Down moves: what fits, less one to keep the place.
  const pageRows = () => {
    const height = scroller.current?.querySelector("tbody tr")?.getBoundingClientRect().height ?? 0;
    const room = scroller.current?.clientHeight ?? 0;
    return height > 0 && room > 0 ? Math.max(1, Math.floor(room / height) - 2) : 10;
  };

  const onFocus = (event: FocusEvent<HTMLTableElement>) => {
    const cell = parseCell(event.target);
    if (cell) setActive((was) => (was.row === cell.row && was.col === cell.col ? was : cell));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    // While a cell is being edited the keys are the editor's.
    if (editingNow.current) return;
    const cell = parseCell(event.target);
    if (!cell) return;
    const { row, col } = cell;
    const whole = event.ctrlKey || event.metaKey;
    let next: readonly [number, number];
    switch (event.key) {
      case "ArrowRight":
        next = [row, Math.min(col + 1, colCount - 1)];
        break;
      case "ArrowLeft":
        next = [row, Math.max(col - 1, 0)];
        break;
      case "ArrowDown":
        next = [Math.min(row + 1, last), col];
        break;
      case "ArrowUp":
        next = [Math.max(row - 1, -1), col];
        break;
      case "Home":
        next = [whole ? Math.min(0, last) : row, 0];
        break;
      case "End":
        next = [whole ? last : row, colCount - 1];
        break;
      case "PageDown":
        next = [Math.min(Math.max(row, 0) + pageRows(), last), col];
        break;
      case "PageUp":
        next = [Math.max(row - pageRows(), Math.min(0, last)), col];
        break;
      case "Enter":
      case "F2":
        // In the header and on a checkbox, Enter is the button's own.
        if (row < 0 || col < offset || !edit) return;
        event.preventDefault();
        startEditing(row, col - offset);
        return;
      case "c":
      case "C":
        // Ctrl C copies the cell, unless some text is selected: then it
        // copies that, as everywhere.
        if (!whole || row < 0 || col < offset || window.getSelection()?.toString()) return;
        event.preventDefault();
        copyCell(row, col - offset);
        return;
      default:
        return;
    }
    event.preventDefault();
    focusCell(next[0], next[1]);
  };

  const onDoubleClick = (event: MouseEvent<HTMLTableElement>) => {
    if (editingNow.current) return;
    const cell = parseCell(event.target);
    if (!cell || cell.row < 0 || cell.col < offset) return;
    if (edit) startEditing(cell.row, cell.col - offset);
    else copyCell(cell.row, cell.col - offset);
  };

  // The rows' checkboxes share one handler that stays the same, so that a
  // change of selection renders only the rows it changed.
  const latest = useRef({ selection, onSelectionChange });
  useEffect(() => {
    latest.current = { selection, onSelectionChange };
  });
  const onToggle = useCallback((id: string, checked: boolean) => {
    const next = new Set(latest.current.selection);
    if (checked) next.add(id);
    else next.delete(id);
    latest.current.onSelectionChange?.(next);
  }, []);

  const chosen = ids.reduce((count, id) => count + (selection.has(id) ? 1 : 0), 0);
  const toggleAll = (checked: boolean) => {
    // The rows shown are added to or taken from the selection; rows chosen
    // on another page of the table stay chosen.
    const next = new Set(selection);
    for (const id of ids)
      if (checked) next.add(id);
      else next.delete(id);
    onSelectionChange?.(next);
  };

  const nextSort = (name: string): GridSort =>
    sort?.column !== name
      ? { column: name, direction: "asc" }
      : sort.direction === "asc"
        ? { column: name, direction: "desc" }
        : null;

  const editor = editing ? (
    <CellEditor
      name={columns[editing.column]?.name ?? ""}
      value={editing.value}
      onChange={(value) => {
        const current = editingNow.current;
        if (current) changeEditing({ ...current, value });
      }}
      onFinish={finishEditing}
    />
  ) : null;

  return (
    <div data-slot="data-grid" className={cn("flex min-h-0 flex-col", className)}>
      {/* Positioned, so that the words for screen readers in its cells, which
          are taken out of the flow, scroll with it and do not widen the page. */}
      <div ref={scroller} className="relative min-h-0 flex-1 scroll-pt-10 overflow-auto">
        {/* The grid's keys and its double click are handled here once, for
            every cell: a cell says which it is in data-cell. A table with
            the role of a grid is the usual way to make one: its rows, column
            headers and cells then have the grid's roles. */}
        <table
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
          role="grid"
          aria-label={label}
          aria-describedby={hint}
          aria-rowcount={rows.length + 1}
          aria-colcount={colCount}
          aria-readonly={edit ? undefined : true}
          aria-multiselectable={selectable || undefined}
          className="w-max min-w-full border-separate border-spacing-0 text-[13px]"
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          onDoubleClick={onDoubleClick}
        >
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              {selectable && (
                <th className="w-9 border-r border-b px-2">
                  <Checkbox
                    data-cell="-1:0"
                    tabIndex={activeRow === -1 && activeCol === 0 ? 0 : -1}
                    aria-label="Select all rows"
                    className="mx-auto"
                    disabled={rows.length === 0}
                    checked={
                      chosen === 0 ? false : chosen === rows.length ? true : "indeterminate"
                    }
                    onCheckedChange={(checked) => toggleAll(checked === true)}
                  />
                </th>
              )}
              {columns.map((column, c) => {
                const direction = sort?.column === column.name ? sort.direction : null;
                const stop = {
                  "data-cell": `-1:${c + offset}`,
                  tabIndex: activeRow === -1 && activeCol === c + offset ? 0 : -1,
                };
                const content = (
                  <>
                    {column.pk && (
                      <span title="Primary key" className="text-warning">
                        <KeyRoundIcon aria-hidden="true" className="size-3" />
                      </span>
                    )}
                    {column.fk && (
                      <span title={`References ${column.fk}`} className="text-info">
                        <Link2Icon aria-hidden="true" className="size-3" />
                      </span>
                    )}
                    <span>{column.name}</span>
                    <span className="font-mono text-[11px] font-normal text-muted-foreground">
                      {column.type}
                    </span>
                    {column.pk && <span className="sr-only">, primary key</span>}
                    {column.fk && <span className="sr-only">, references {column.fk}</span>}
                    {direction === "asc" && <ArrowUpIcon aria-hidden="true" className="ml-auto size-3" />}
                    {direction === "desc" && (
                      <ArrowDownIcon aria-hidden="true" className="ml-auto size-3" />
                    )}
                  </>
                );
                const box = "flex w-full items-center gap-1.5 px-3 py-1.5";
                const ring =
                  "outline-none focus:outline-2 focus:-outline-offset-2 focus:outline-ring";
                return (
                  <th
                    // oxlint-disable-next-line react/no-array-index-key
                    key={c}
                    scope="col"
                    aria-sort={
                      !onSortChange
                        ? undefined
                        : direction === "asc"
                          ? "ascending"
                          : direction === "desc"
                            ? "descending"
                            : "none"
                    }
                    className={cn(
                      "border-r border-b p-0 text-left font-medium whitespace-nowrap",
                      !onSortChange && ring,
                    )}
                    {...(onSortChange ? {} : stop)}
                  >
                    {onSortChange ? (
                      <button
                        type="button"
                        {...stop}
                        className={cn(box, ring, "text-left hover:bg-foreground/5")}
                        onClick={() => onSortChange(nextSort(column.name))}
                      >
                        {content}
                      </button>
                    ) : (
                      <div className={box}>{content}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const id = ids[index] ?? String(index);
              const isEditing = editing?.row === index;
              return (
                <Row
                  key={id}
                  index={index}
                  id={id}
                  row={row}
                  columns={columns}
                  numeric={numeric}
                  selectable={selectable}
                  selected={selection.has(id)}
                  deleted={edit?.deleted.has(id) ?? false}
                  dirty={
                    edit && edit.dirty.size > 0
                      ? columns
                          .flatMap((column, c) => (edit.dirty.has(`${id}:${column.name}`) ? [c] : []))
                          .join(",")
                      : ""
                  }
                  activeCol={activeRow === index ? activeCol : -1}
                  editingColumn={isEditing ? editing.column : -1}
                  editor={isEditing ? editor : null}
                  onToggle={onToggle}
                />
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td
                  data-slot="data-grid-empty"
                  colSpan={Math.max(colCount, 1)}
                  className="px-3 py-6 text-center text-muted-foreground"
                >
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {truncated && (
        <div
          data-slot="data-grid-truncated"
          className="shrink-0 border-t bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground"
        >
          Showing the first {formatCount(truncated.shown)}{" "}
          {truncated.shown === 1 ? "row" : "rows"}. There are more: the{" "}
          {truncated.limit === "rows" ? "row" : "size"} limit was reached.
        </div>
      )}
      <p id={hint} className="sr-only">
        {edit
          ? "The arrow keys move between cells. Enter edits a cell, Escape leaves it as it was. Control C copies a cell."
          : "The arrow keys move between cells. Control C copies a cell."}
      </p>
    </div>
  );
}
