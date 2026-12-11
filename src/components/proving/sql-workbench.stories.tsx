import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { EyeIcon, HashIcon, PlayIcon, Table2Icon } from "lucide-react";
import { Button } from "@/ui/button";
import { TooltipProvider } from "@/ui/tooltip";
import { CodeEditor } from "../code-editor";
import type { CodeCompletion } from "../code-editor";
import { DataGrid } from "../data-grid";
import type { GridColumn, GridRow, GridSort } from "../data-grid";
import { Empty } from "../empty";
import { SearchInput } from "../search-input";
import { StatusBadge } from "../status-badge";
import { Tree } from "../tree";
import type { TreeNode } from "../tree";
import { PaneHeader, WorkbenchLayout } from "../workbench-layout";

// A proving page of wave 3: a tool, not a document. A tree of what is in the
// database, an editor, and the result of the statement in a grid, in the
// three panes of the workbench.
const meta: Meta = {
  title: "Proving pages/SQL workbench",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <TooltipProvider>
        {/* The shell gives the workbench a flex column with a height. */}
        <div className="flex h-[640px] flex-col overflow-hidden border-b">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

type Columns = readonly (readonly [string, string])[];

const TABLES: Record<string, Columns> = {
  customers: [
    ["id", "integer"],
    ["name", "text"],
    ["region", "text"],
    ["created_at", "timestamptz"],
  ],
  order_items: [
    ["order_id", "integer"],
    ["sku", "text"],
    ["quantity", "integer"],
  ],
  orders: [
    ["id", "integer"],
    ["customer_id", "integer"],
    ["status", "text"],
    ["total", "numeric(12,2)"],
    ["placed_at", "timestamptz"],
  ],
};

const NODES: readonly TreeNode[] = [
  {
    id: "public",
    label: "public",
    icon: <HashIcon />,
    children: [
      {
        id: "public/tables",
        label: "Tables",
        count: 3,
        children: Object.entries(TABLES).map(([name, columns]) => ({
          id: `public/tables/${name}`,
          label: name,
          mono: true,
          icon: <Table2Icon />,
          selectable: true,
          children: columns.map(([column, type]) => ({
            id: `public/tables/${name}/${column}`,
            label: column,
            mono: true,
            trailing: <span className="font-mono">{type}</span>,
            selectable: false,
          })),
        })),
      },
      {
        id: "public/views",
        label: "Views",
        count: 1,
        children: [
          { id: "public/views/orders_by_region", label: "orders_by_region", mono: true, icon: <EyeIcon /> },
        ],
      },
    ],
  },
  // A schema whose tables the page has not asked for yet.
  { id: "audit", label: "audit", icon: <HashIcon />, branch: true },
];

const NAMES: readonly CodeCompletion[] = [
  ...Object.keys(TABLES).map((label) => ({ label, type: "table" })),
  ...Object.values(TABLES).flatMap((columns) =>
    columns.map(([label]) => ({ label, type: "column" })),
  ),
].filter((name, at, all) => all.findIndex((other) => other.label === name.label) === at);

const RESULT_COLUMNS: readonly GridColumn[] = [
  { name: "id", type: "integer", pk: true },
  { name: "customer_id", type: "integer", fk: "customers.id" },
  { name: "status", type: "text" },
  { name: "total", type: "numeric(12,2)" },
  { name: "placed_at", type: "timestamptz" },
];
const STATUS = ["paid", "paid", "pending", "refunded", "paid", "cancelled"];
const RESULT: readonly GridRow[] = Array.from({ length: 40 }, (_, at) => [
  String(1042 + at),
  at % 9 === 4 ? null : String(17 + ((at * 37) % 300)),
  STATUS[at % STATUS.length]!,
  ((at * 7919) % 120_000 / 100).toFixed(2),
  `2026-10-${String(8 + Math.floor(at / 14)).padStart(2, "0")} ${String(9 + (at % 10)).padStart(2, "0")}:${String((at * 13) % 60).padStart(2, "0")}:00+00`,
]);

const STATEMENT = `select id, customer_id, status, total, placed_at
from orders
where placed_at >= date '2026-10-08'
order by placed_at
limit 100;`;

function Workbench({ ran = true, open = ["public", "public/tables"] }: { ran?: boolean; open?: string[] }) {
  const [side, setSide] = useState(264);
  const [bottom, setBottom] = useState(260);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(open));
  const [selected, setSelected] = useState<string | null>("public/tables/orders");
  const [statement, setStatement] = useState(STATEMENT);
  const [runs, setRuns] = useState(ran ? 1 : 0);
  const [sort, setSort] = useState<GridSort>(null);
  const at = sort ? RESULT_COLUMNS.findIndex((column) => column.name === sort.column) : -1;
  const rows =
    at < 0
      ? RESULT
      : [...RESULT].sort((a, b) => {
          const order = (a[at] ?? "").localeCompare(b[at] ?? "", undefined, { numeric: true });
          return sort?.direction === "desc" ? -order : order;
        });
  return (
    <WorkbenchLayout
      side={{
        label: "Objects",
        size: side,
        onSizeChange: setSide,
        content: (
          <>
            <PaneHeader title="checkout / main" />
            <div className="border-b p-2">
              <SearchInput
                className="w-full"
                label="Search objects"
                value={query}
                onChange={setQuery}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              <Tree
                label="Objects in checkout"
                nodes={NODES}
                expanded={expanded}
                onExpandedChange={setExpanded}
                selected={selected}
                onSelect={setSelected}
                filter={query}
              />
            </div>
          </>
        ),
      }}
      bottom={{
        label: "Results",
        size: bottom,
        onSizeChange: setBottom,
        content:
          runs === 0 ? (
            <>
              <PaneHeader title="Results" />
              <div className="p-4">
                <Empty size="compact" title="Nothing has run yet">
                  Run the statement with the button, or with Ctrl Enter in the editor.
                </Empty>
              </div>
            </>
          ) : (
            <>
              <PaneHeader
                title="Results"
                actions={
                  <span className="flex items-center gap-3 text-xs text-muted-foreground">
                    <StatusBadge status="succeeded" textOnly />
                    <output aria-label="Result">40 rows in 18 ms</output>
                  </span>
                }
              />
              <DataGrid
                className="min-h-0 flex-1"
                label="Result of the statement"
                columns={RESULT_COLUMNS}
                rows={rows}
                sort={sort}
                onSortChange={setSort}
              />
            </>
          ),
      }}
    >
      <PaneHeader
        title="Query 1"
        actions={
          <Button size="sm" onClick={() => setRuns(runs + 1)}>
            <PlayIcon /> Run
          </Button>
        }
      />
      <CodeEditor
        className="min-h-0 flex-1"
        ariaLabel="SQL statement"
        language="sql"
        dialect="postgres"
        value={statement}
        onChange={setStatement}
        onRun={() => setRuns(runs + 1)}
        completions={({ word }) => NAMES.filter((name) => name.label.startsWith(word.toLowerCase()))}
      />
    </WorkbenchLayout>
  );
}

export const Default: Story = { render: () => <Workbench /> };

export const BeforeTheFirstRun: Story = {
  render: () => <Workbench ran={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nothing has run yet")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Run" }));
    await expect(canvas.getByRole("grid", { name: "Result of the statement" })).toBeVisible();
  },
};

// A table opened to its columns, and a schema that is still loading.
export const TreeOpened: Story = {
  render: () => <Workbench open={["public", "public/tables", "public/tables/orders", "audit"]} />,
};
