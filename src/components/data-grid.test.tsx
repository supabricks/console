import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { toast } from "@/ui/toast";
import { DataGrid } from "./data-grid";
import type { GridColumn, GridEdit, GridRow, GridSort } from "./data-grid";

vi.mock("@/ui/toast", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
beforeEach(() => vi.clearAllMocks());

const COLUMNS: GridColumn[] = [
  { name: "id", type: "integer", pk: true },
  { name: "customer_id", type: "integer", fk: "customers.id" },
  { name: "status", type: "text" },
  { name: "total", type: "numeric(12,2)" },
  { name: "note", type: "text" },
];
const ROWS: GridRow[] = [
  ["1042", "17", "paid", "129.00", null],
  ["1043", "17", "paid", "18.50", ""],
  ["1044", null, "refunded", "1204.99", "gift"],
];
const byId = (row: GridRow) => row[0] ?? "";

// The cells of a table that is a grid are grid cells to a browser; Testing
// Library reads the markup itself and calls them "cell".
const cell = (name: string | RegExp) => screen.getByRole("cell", { name });
const header = (name: RegExp) => screen.getByRole("columnheader", { name });
const stops = () => document.querySelectorAll('[data-slot="data-grid"] [tabindex="0"]');

test("it is a grid with a name, and says how it is used", () => {
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  const grid = screen.getByRole("grid", { name: "Result" });
  expect(grid).toHaveAttribute("aria-rowcount", "4");
  expect(grid).toHaveAttribute("aria-colcount", "5");
  expect(grid).toHaveAttribute("aria-readonly", "true");
  expect(grid).toHaveAccessibleDescription(
    "The arrow keys move between cells. Control C copies a cell.",
  );
  expect(screen.getAllByRole("row")).toHaveLength(4);
});

test("a header says the column's name, type, key and reference", () => {
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  expect(header(/^id/)).toHaveTextContent("idinteger, primary key");
  expect(header(/^customer_id/)).toHaveTextContent("customer_idinteger, references customers.id");
  expect(header(/^status/)).toHaveTextContent("statustext");
  // Not sorted by the grid's user: no buttons, and nothing said about a sort.
  expect(screen.queryByRole("button")).toBeNull();
  expect(header(/^id/)).not.toHaveAttribute("aria-sort");
});

test("NULL and the empty string are told apart from each other and from text", () => {
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  const notes = screen.getAllByRole("row").map((row) => within(row).queryAllByRole("cell").at(4));
  expect(notes[1]).toHaveTextContent("NULL");
  expect(notes[2]).toHaveTextContent("(empty string)");
  expect(notes[3]).toHaveTextContent("gift");
});

test("columns of numbers are set flush right, and others are not", () => {
  const columns: GridColumn[] = [
    { name: "a", type: "bigint" },
    { name: "b", type: "double precision" },
    { name: "c", type: "DECIMAL(10, 2)" },
    { name: "d", type: "int4" },
    // Types with a number's name inside them.
    { name: "e", type: "interval" },
    { name: "f", type: "integer[]" },
    { name: "g", type: "point" },
    { name: "h", type: "text" },
  ];
  render(<DataGrid label="Result" columns={columns} rows={[["1", "2", "3", "4", "5", "6", "7", "8"]]} />);
  const right = screen
    .getAllByRole("cell")
    .map((each) => (each.className.includes("text-right") ? each.textContent : null));
  expect(right).toEqual(["1", "2", "3", "4", null, null, null, null]);
});

test("one cell can be tabbed to, and the arrow keys move from it", async () => {
  const user = userEvent.setup();
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  expect(stops()).toHaveLength(1);
  await user.tab();
  expect(cell("1042")).toHaveFocus();
  await user.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}");
  expect(screen.getAllByRole("row")[2]!.querySelectorAll("td")[2]).toHaveFocus();
  expect(stops()).toHaveLength(1);
  expect(document.activeElement).toHaveAttribute("tabindex", "0");

  await user.keyboard("{End}");
  expect(cell("(empty string)")).toHaveFocus();
  await user.keyboard("{Home}");
  expect(cell("1043")).toHaveFocus();
  // The edges stop the arrow keys.
  await user.keyboard("{ArrowLeft}{ArrowDown}{ArrowDown}{ArrowDown}");
  expect(cell("1044")).toHaveFocus();
  await user.keyboard("{Control>}{Home}{/Control}");
  expect(cell("1042")).toHaveFocus();
  await user.keyboard("{Control>}{End}{/Control}");
  expect(cell("gift")).toHaveFocus();
  await user.keyboard("{PageUp}");
  expect(screen.getAllByRole("row")[1]!.querySelectorAll("td")[4]).toHaveFocus();

  // The header is the row above the first.
  await user.keyboard("{ArrowUp}");
  expect(header(/^note/)).toHaveFocus();
  await user.keyboard("{ArrowUp}{ArrowLeft}");
  expect(header(/^total/)).toHaveFocus();
  // Tab leaves the grid: it is one stop.
  await user.tab();
  expect(document.body).toHaveFocus();
});

test("a click makes a cell the one the keys start from", async () => {
  const user = userEvent.setup();
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  await user.click(cell("refunded"));
  expect(cell("refunded")).toHaveFocus();
  await user.keyboard("{ArrowLeft}");
  expect(screen.getAllByRole("row")[3]!.querySelectorAll("td")[1]).toHaveFocus();
});

test("with fewer rows the tab stop moves to a row that is there", () => {
  const { rerender } = render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  fireEvent.focus(cell("gift"));
  expect(cell("gift")).toHaveAttribute("tabindex", "0");
  rerender(<DataGrid label="Result" columns={COLUMNS} rows={ROWS.slice(0, 1)} />);
  expect(stops()).toHaveLength(1);
  expect(screen.getAllByRole("row")[1]!.querySelectorAll("td")[4]).toHaveAttribute("tabindex", "0");
  // With none, the header keeps the stop, and the grid says there are none.
  rerender(<DataGrid label="Result" columns={COLUMNS} rows={[]} empty="The query returned no rows" />);
  expect(header(/^note/)).toHaveAttribute("tabindex", "0");
  expect(screen.getByText("The query returned no rows")).toBeVisible();
});

function Sorted({ onSort }: { onSort: (sort: GridSort) => void }) {
  const [sort, setSort] = useState<GridSort>(null);
  return (
    <DataGrid
      label="Rows"
      columns={COLUMNS}
      rows={ROWS}
      sort={sort}
      onSortChange={(next) => {
        onSort(next);
        setSort(next);
      }}
    />
  );
}

test("a header goes from ascending to descending to no sort", async () => {
  const user = userEvent.setup();
  const onSort = vi.fn();
  render(<Sorted onSort={onSort} />);
  const total = header(/^total/);
  expect(total).toHaveAttribute("aria-sort", "none");
  await user.click(within(total).getByRole("button"));
  expect(onSort).toHaveBeenLastCalledWith({ column: "total", direction: "asc" });
  expect(total).toHaveAttribute("aria-sort", "ascending");
  // From the keyboard: the header's button is the cell.
  expect(within(total).getByRole("button")).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(onSort).toHaveBeenLastCalledWith({ column: "total", direction: "desc" });
  expect(total).toHaveAttribute("aria-sort", "descending");
  await user.keyboard(" ");
  expect(onSort).toHaveBeenLastCalledWith(null);
  expect(total).toHaveAttribute("aria-sort", "none");
  // Another column starts again at ascending.
  await user.keyboard("{ArrowLeft}{Enter}");
  expect(onSort).toHaveBeenLastCalledWith({ column: "status", direction: "asc" });
  expect(total).toHaveAttribute("aria-sort", "none");
});

function Selecting({ start = [], rows = ROWS }: { start?: string[]; rows?: GridRow[] }) {
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set(start));
  return (
    <>
      <DataGrid
        label="Rows"
        columns={COLUMNS}
        rows={rows}
        rowKey={byId}
        selection={selection}
        onSelectionChange={setSelection}
      />
      <output>{[...selection].sort().join(" ")}</output>
    </>
  );
}

test("rows are chosen with their checkboxes", async () => {
  const user = userEvent.setup();
  render(<Selecting />);
  expect(screen.getByRole("grid")).toHaveAttribute("aria-multiselectable", "true");
  const all = screen.getByRole("checkbox", { name: "Select all rows" });
  expect(all).toHaveAttribute("aria-checked", "false");
  await user.click(screen.getByRole("checkbox", { name: "Select row 2" }));
  expect(screen.getByRole("status")).toHaveTextContent("1043");
  expect(screen.getAllByRole("row")[2]).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByRole("row")[1]).toHaveAttribute("aria-selected", "false");
  expect(all).toHaveAttribute("aria-checked", "mixed");

  // From the keyboard: the checkbox is the cell, and Space works it.
  await user.keyboard("{ArrowDown} ");
  expect(screen.getByRole("status")).toHaveTextContent("1043 1044");
  await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
  expect(all).toHaveFocus();
  await user.keyboard(" ");
  expect(screen.getByRole("status")).toHaveTextContent("1042 1043 1044");
  expect(all).toHaveAttribute("aria-checked", "true");
  await user.keyboard(" ");
  expect(screen.getByRole("status")).toHaveTextContent("");
});

test("select all adds and takes away the rows shown, and leaves the others", async () => {
  const user = userEvent.setup();
  // Two rows were chosen on another page of the table.
  render(<Selecting start={["7", "8"]} />);
  const all = screen.getByRole("checkbox", { name: "Select all rows" });
  expect(all).toHaveAttribute("aria-checked", "false");
  await user.click(all);
  expect(screen.getByRole("status")).toHaveTextContent("1042 1043 1044 7 8");
  await user.click(all);
  expect(screen.getByRole("status")).toHaveTextContent("7 8");
});

test("with no rows there is nothing to select", () => {
  render(<Selecting rows={[]} />);
  expect(screen.getByRole("checkbox", { name: "Select all rows" })).toBeDisabled();
});

test("a double click or Control C copies a cell of a read-only grid, exactly", async () => {
  const user = userEvent.setup();
  render(<DataGrid label="Result" columns={COLUMNS} rows={[["7", "17", "  padded ", "1.50", null]]} />);
  await user.dblClick(cell("padded"));
  expect(await navigator.clipboard.readText()).toBe("  padded ");
  expect(toast.success).toHaveBeenCalledExactlyOnceWith("Cell copied", {});
  expect(screen.queryByRole("textbox")).toBeNull();

  await user.keyboard("{ArrowRight}{Control>}c{/Control}");
  expect(await navigator.clipboard.readText()).toBe("1.50");
  await user.keyboard("{ArrowRight}{Control>}c{/Control}");
  expect(await navigator.clipboard.readText()).toBe("NULL");
  // Enter does nothing in a grid that cannot be edited.
  await user.keyboard("{Enter}{F2}");
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(toast).not.toHaveBeenCalled();
});

test("when the browser refuses the clipboard, the grid says so", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
    new DOMException("Write permission denied.", "NotAllowedError"),
  );
  render(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  await user.dblClick(cell("refunded"));
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
  // It stays until it is sent away, as every failure does.
  expect(toast.error).toHaveBeenCalledWith("Could not copy", {
    description: "The browser did not allow access to the clipboard.",
    duration: Infinity,
    closeButton: true,
  });
  expect(toast.success).not.toHaveBeenCalled();
});

function Editing({
  onEdit,
  deleted = [],
}: {
  onEdit: GridEdit["onEdit"];
  deleted?: string[];
}) {
  const [edits, setEdits] = useState<Record<string, string | null>>({});
  const rows = ROWS.map((row) =>
    row.map((value, c) => {
      const key = `${byId(row)}:${COLUMNS[c]!.name}`;
      return key in edits ? (edits[key] ?? null) : value;
    }),
  );
  return (
    <DataGrid
      label="Rows"
      columns={COLUMNS}
      rows={rows}
      rowKey={byId}
      edit={{
        dirty: new Set(Object.keys(edits)),
        deleted: new Set(deleted),
        onEdit: (id, column, value) => {
          onEdit(id, column, value);
          setEdits((was) => ({ ...was, [`${id}:${column}`]: value }));
        },
      }}
    />
  );
}

test("Enter edits a cell, and Enter again keeps the change", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  expect(screen.getByRole("grid")).not.toHaveAttribute("aria-readonly");
  expect(screen.getByRole("grid")).toHaveAccessibleDescription(/Enter edits a cell/);
  await user.click(cell("refunded"));
  await user.keyboard("{Enter}");
  const field = screen.getByRole("textbox", { name: "Edit status" });
  expect(field).toHaveFocus();
  expect(field).toHaveValue("refunded");
  // The text is selected, so typing replaces it. The arrow keys are the
  // field's while it is open.
  await user.keyboard("paid{ArrowLeft}{ArrowUp}");
  expect(field).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(onEdit).toHaveBeenCalledExactlyOnceWith("1044", "status", "paid");
  expect(screen.queryByRole("textbox")).toBeNull();
  // Focus is back on the cell, which is marked as changed.
  const changed = screen.getAllByRole("row")[3]!.querySelectorAll("td")[2]!;
  expect(changed).toHaveFocus();
  expect(changed).toHaveAttribute("data-dirty", "true");
  expect(changed).toHaveTextContent("Edited. paid");
});

test("F2 and a double click edit too, and Escape drops the change", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  await user.click(cell("gift"));
  await user.keyboard("{F2}");
  await user.keyboard("wrapped{Escape}");
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(cell("gift")).toHaveFocus();
  await user.dblClick(cell("129.00"));
  expect(screen.getByRole("textbox", { name: "Edit total" })).toHaveValue("129.00");
  await user.keyboard("{Escape}");
  expect(onEdit).not.toHaveBeenCalled();
});

test("leaving a cell keeps a change, and leaving it unchanged marks nothing", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  await user.dblClick(cell("refunded"));
  await user.click(cell("gift"));
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(onEdit).not.toHaveBeenCalled();
  // Enter without a change marks nothing either.
  await user.keyboard("{Enter}{Enter}");
  expect(onEdit).not.toHaveBeenCalled();

  await user.dblClick(cell("refunded"));
  await user.keyboard("pending");
  await user.click(cell("gift"));
  expect(onEdit).toHaveBeenCalledExactlyOnceWith("1044", "status", "pending");
  // Focus went where the click put it, not back to the cell that was left.
  expect(cell("gift")).toHaveFocus();
});

test("an empty field is the empty string, and SQL NULL has a button", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  await user.click(cell("gift"));
  await user.keyboard("{Enter}");
  const field = screen.getByRole("textbox", { name: "Edit note" });
  await user.clear(field);
  expect(field).toHaveAttribute("placeholder", "(empty string)");
  await user.keyboard("{Enter}");
  expect(onEdit).toHaveBeenLastCalledWith("1044", "note", "");
  expect(document.activeElement).toHaveTextContent("Edited. (empty string)");

  // The same cell again, to NULL: Tab reaches the button from the field.
  await user.keyboard("{Enter}");
  await user.tab();
  expect(screen.getByRole("button", { name: "Set NULL" })).toHaveFocus();
  expect(screen.getByRole("textbox")).toBeVisible();
  await user.keyboard("{Enter}");
  expect(onEdit).toHaveBeenLastCalledWith("1044", "note", null);
  expect(document.activeElement).toHaveTextContent("Edited. NULL");
  expect(onEdit).toHaveBeenCalledTimes(2);
});

test("a NULL cell opens as NULL, and stays NULL until something is typed", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  // The note of the first row is NULL.
  await user.click(screen.getAllByRole("row")[1]!.querySelectorAll("td")[4]!);
  await user.keyboard("{Enter}");
  const field = screen.getByRole("textbox", { name: "Edit note" });
  expect(field).toHaveValue("");
  expect(field).toHaveAttribute("placeholder", "NULL");
  expect(screen.getByRole("button", { name: "Set NULL" })).toBeDisabled();
  await user.keyboard("{Enter}");
  expect(onEdit).not.toHaveBeenCalled();

  // Typed and deleted again, the field holds the empty string, not NULL.
  await user.keyboard("{Enter}x{Backspace}");
  expect(screen.getByRole("textbox")).toHaveAttribute("placeholder", "(empty string)");
  expect(screen.getByRole("button", { name: "Set NULL" })).toBeEnabled();
  await user.keyboard("{Enter}");
  expect(onEdit).toHaveBeenCalledExactlyOnceWith("1042", "note", "");
});

test("pressing Set NULL with the mouse does not first keep what was typed", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} />);
  await user.dblClick(cell("gift"));
  await user.keyboard("half typed");
  await user.click(screen.getByRole("button", { name: "Set NULL" }));
  expect(onEdit).toHaveBeenCalledExactlyOnceWith("1044", "note", null);
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("a primary key and a row marked for deletion cannot be edited, and say why", async () => {
  const user = userEvent.setup();
  const onEdit = vi.fn();
  render(<Editing onEdit={onEdit} deleted={["1043"]} />);
  await user.click(cell("1042"));
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(toast).toHaveBeenLastCalledWith("Primary key columns cannot be edited here", {});

  const gone = screen.getAllByRole("row")[2]!;
  expect(gone).toHaveAttribute("data-deleted", "true");
  expect(gone.querySelectorAll("td")[0]).toHaveTextContent("Marked for deletion. 1043");
  await user.dblClick(gone.querySelectorAll("td")[2]!);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(toast).toHaveBeenLastCalledWith("This row is marked for deletion", {});
  expect(onEdit).not.toHaveBeenCalled();
});

test("it says when the rows are not all there are", () => {
  const { rerender } = render(
    <DataGrid label="Result" columns={COLUMNS} rows={ROWS} truncated={{ shown: 1000, limit: "rows" }} />,
  );
  const note = () => document.querySelector('[data-slot="data-grid-truncated"]');
  expect(note()).toHaveTextContent(
    "Showing the first 1,000 rows. There are more: the row limit was reached.",
  );
  rerender(
    <DataGrid label="Result" columns={COLUMNS} rows={ROWS} truncated={{ shown: 1, limit: "bytes" }} />,
  );
  expect(note()).toHaveTextContent(
    "Showing the first 1 row. There are more: the size limit was reached.",
  );
  rerender(<DataGrid label="Result" columns={COLUMNS} rows={ROWS} />);
  expect(note()).toBeNull();
});

test("a long value can be read whole by pointing at it", () => {
  const long = "Customer wrote in twice about the delivery; refunded in full";
  render(<DataGrid label="Result" columns={COLUMNS} rows={[["1", "2", "paid", "3", long]]} />);
  expect(cell(long)).toHaveAttribute("title", long);
  expect(cell("paid")).not.toHaveAttribute("title");
});
