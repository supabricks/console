import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DataGrid } from "./data-grid";
import type { GridColumn, GridRow, GridSort } from "./data-grid";

// The cells of a table that is a grid are grid cells to a browser. Testing
// Library reads the markup itself and calls them "cell".
const meta: Meta<typeof DataGrid> = { title: "Patterns/DataGrid", component: DataGrid };
export default meta;
type Story = StoryObj<typeof DataGrid>;

const COLUMNS: GridColumn[] = [
  { name: "id", type: "integer", pk: true },
  { name: "customer_id", type: "integer", fk: "customers.id" },
  { name: "status", type: "text" },
  { name: "total", type: "numeric(12,2)" },
  { name: "note", type: "text" },
  { name: "placed_at", type: "timestamptz" },
];

const ROWS: GridRow[] = [
  ["1042", "17", "paid", "129.00", null, "2026-10-08 09:14:02+00"],
  ["1043", "17", "paid", "18.50", "", "2026-10-08 09:20:47+00"],
  ["1044", "203", "refunded", "1204.99", "Customer wrote in twice about the delivery; refunded in full after the second message", "2026-10-08 11:02:10+00"],
  ["1045", "88", "pending", "64.00", "gift", "2026-10-09 07:45:30+00"],
  ["1046", null, "cancelled", "0.00", null, "2026-10-09 08:01:55+00"],
  ["1047", "311", "paid", "310.25", "expedite", "2026-10-09 13:37:00+00"],
];

// A grid stands in a box the page gives it.
function Box({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex max-w-4xl flex-col overflow-hidden rounded-lg border ${className ?? ""}`}>
      {children}
    </div>
  );
}

// The result of a query: read-only. A double click or Ctrl C copies a cell.
export const ReadOnly: Story = {
  render: () => (
    <Box>
      <DataGrid label="Result" columns={COLUMNS} rows={ROWS} />
    </Box>
  ),
};

// The grid shows the sort and asks for another. Sorting is the page's, or
// the server's.
function Sorted() {
  const [sort, setSort] = useState<GridSort>(null);
  const column = sort ? COLUMNS.findIndex((c) => c.name === sort.column) : -1;
  const rows = sort
    ? [...ROWS].sort((a, b) => {
        const order = Number(a[column] ?? 0) - Number(b[column] ?? 0);
        return sort.direction === "asc" ? order : -order;
      })
    : ROWS;
  return (
    <Box>
      <DataGrid label="Rows of public.orders" columns={COLUMNS} rows={rows} sort={sort} onSortChange={setSort} />
    </Box>
  );
}

export const Sortable: Story = {
  render: () => <Sorted />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const total = canvas.getByRole("columnheader", { name: /^total/ });
    await userEvent.click(within(total).getByRole("button"));
    await expect(total).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(within(total).getByRole("button"));
    await expect(total).toHaveAttribute("aria-sort", "descending");
    await expect(canvas.getAllByRole("row")[1]).toHaveTextContent("1204.99");
  },
};

function Selecting() {
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set(["1043", "1045"]));
  return (
    <Box>
      <DataGrid
        label="Rows of public.orders"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row[0] ?? ""}
        selection={selection}
        onSelectionChange={setSelection}
      />
    </Box>
  );
}

// Some rows chosen: the checkbox in the header shows a dash.
export const Selectable: Story = { render: () => <Selecting /> };

// A page that edits keeps the changes and shows them: the grid reports each
// one and marks the cells and rows it is told are changed.
function Editing({ start }: { start?: Record<string, Record<string, string | null>> }) {
  const [edits, setEdits] = useState(start ?? {});
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const rows = ROWS.map((row) => {
    const changed = edits[row[0] ?? ""];
    return changed ? row.map((value, c) => { const name = COLUMNS[c]?.name ?? ""; return name in changed ? (changed[name] ?? null) : value; }) : row;
  });
  const dirty = new Set(
    Object.entries(edits).flatMap(([id, changed]) => Object.keys(changed).map((name) => `${id}:${name}`)),
  );
  return (
    <Box>
      <DataGrid
        label="Rows of public.orders"
        columns={COLUMNS}
        rows={rows}
        rowKey={(row) => row[0] ?? ""}
        selection={selection}
        onSelectionChange={setSelection}
        edit={{
          dirty,
          deleted: new Set(["1046"]),
          onEdit: (id, column, value) =>
            setEdits((was) => ({ ...was, [id]: { ...was[id], [column]: value } })),
        }}
      />
    </Box>
  );
}

// Two cells changed and one row marked for deletion, none of it written yet.
export const Editable: Story = {
  render: () => <Editing start={{ "1043": { status: "refunded", note: null }, "1045": { total: "46.00" } }} />,
};

// Enter on a cell opens its editor. An empty field is the empty string; the
// button is for SQL NULL.
export const EditingACell: Story = {
  render: () => <Editing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cell = canvas.getByRole("cell", { name: "gift" });
    cell.focus();
    await userEvent.keyboard("{Enter}");
    const field = canvas.getByRole("textbox", { name: "Edit note" });
    await expect(field).toHaveFocus();
    await expect(field).toHaveValue("gift");
    await expect(canvas.getByRole("button", { name: "Set NULL" })).toBeEnabled();
  },
};

// The cell the arrow keys are on. Only it can be tabbed to.
export const ActiveCell: Story = {
  render: () => (
    <Box>
      <DataGrid label="Result" columns={COLUMNS} rows={ROWS} />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("cell", { name: "1042" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}");
    await expect(canvas.getByRole("cell", { name: "refunded" })).toHaveFocus();
  },
};

// The rows are not all there are, and the grid says so.
export const Truncated: Story = {
  render: () => (
    <Box>
      <DataGrid label="Result" columns={COLUMNS} rows={ROWS} truncated={{ shown: 1000, limit: "rows" }} />
    </Box>
  ),
};

// A query that returned its columns and no rows.
export const NoRows: Story = {
  render: () => (
    <Box>
      <DataGrid label="Result" columns={COLUMNS} rows={[]} />
    </Box>
  ),
};

// In less room than it needs the grid scrolls both ways, and its header
// stays.
export const InASmallBox: Story = {
  render: () => (
    <Box className="h-40 max-w-sm">
      <DataGrid label="Result" columns={COLUMNS} rows={ROWS} />
    </Box>
  ),
};

const WIDE: GridColumn[] = [
  { name: "id", type: "bigint", pk: true },
  { name: "account", type: "text" },
  { name: "region", type: "text" },
  { name: "plan", type: "text" },
  { name: "seats", type: "integer" },
  { name: "mrr", type: "numeric(12,2)" },
  { name: "usage_gb", type: "double precision" },
  { name: "active", type: "boolean" },
  { name: "owner", type: "text" },
  { name: "note", type: "text" },
  { name: "created_at", type: "timestamptz" },
  { name: "updated_at", type: "timestamptz" },
];
const REGIONS = ["eu-central", "eu-west", "us-east", "us-west", "ap-south"];
const PLANS = ["free", "team", "business"];
const two = (n: number) => String(n).padStart(2, "0");

// The most rows a query returns today: a thousand, of twelve columns, with
// no row left out of the page. The numbers are made by rule, not at random,
// so the picture is the same each time.
const THOUSAND: GridRow[] = Array.from({ length: 1000 }, (_, i) => [
  String(50_000 + i),
  `account-${(i * 7919) % 1000}`,
  REGIONS[i % REGIONS.length] ?? null,
  PLANS[i % PLANS.length] ?? null,
  String(1 + ((i * 37) % 240)),
  ((i * 1291) % 90_000 / 100).toFixed(2),
  String(((i * 613) % 5000) / 10),
  i % 9 === 0 ? "false" : "true",
  i % 11 === 0 ? null : `owner${i % 53}@example.com`,
  i % 17 === 0 ? "" : i % 5 === 0 ? "renewal due" : null,
  `2026-${two(1 + (i % 12))}-${two(1 + (i % 28))} ${two(i % 24)}:${two(i % 60)}:00+00`,
  `2026-10-${two(1 + (i % 9))} ${two((i * 5) % 24)}:${two((i * 7) % 60)}:00+00`,
]);

export const ThousandRows: Story = {
  render: () => (
    <Box className="h-[420px] max-w-none">
      <DataGrid label="Result" columns={WIDE} rows={THOUSAND} truncated={{ shown: 1000, limit: "rows" }} />
    </Box>
  ),
};
