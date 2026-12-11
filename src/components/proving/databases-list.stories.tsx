import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { CableIcon, DatabaseIcon, PlusIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/ui/dropdown-menu";
import { IconButton } from "@/ui/icon-button";
import { TooltipProvider } from "@/ui/tooltip";
import { DataTable } from "../data-table";
import type { DataTableColumn, DataTableSort, DataTableState } from "../data-table";
import { Empty } from "../empty";
import { ListToolbar } from "../list-toolbar";
import { PageHeader } from "../page-header";
import { Pager } from "../pager";
import { RowActions } from "../row-actions";
import { SearchInput } from "../search-input";
import { Meter } from "../meter";
import { StatusBadge } from "../status-badge";
import type { StatusName } from "../status";

// A proving page of wave 3: a list of databases, as its page would have it.
// A header, a toolbar that narrows the list, a table whose rows open, each
// with a status, a meter and its own actions, and a pager.
const meta: Meta = {
  title: "Proving pages/Databases list",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="mx-auto max-w-[1240px] px-8 py-7">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

interface Database {
  readonly name: string;
  readonly state: StatusName;
  readonly compute: string;
  readonly branches: number;
  readonly connections: number;
  readonly limit: number;
  readonly storageMb: number;
  readonly lastActive: string;
}

const DATABASES: readonly Database[] = [
  { name: "checkout", state: "running", compute: "2 vCPU, 8 GB", branches: 4, connections: 31, limit: 100, storageMb: 18_432, lastActive: "Now" },
  { name: "analytics", state: "scaling", compute: "4 vCPU, 16 GB", branches: 2, connections: 188, limit: 200, storageMb: 212_480, lastActive: "Now" },
  { name: "billing", state: "suspended", compute: "1 vCPU, 4 GB", branches: 1, connections: 0, limit: 50, storageMb: 2_048, lastActive: "3 hours ago" },
  { name: "search-index", state: "running", compute: "2 vCPU, 8 GB", branches: 1, connections: 12, limit: 100, storageMb: 40_960, lastActive: "12 minutes ago" },
  { name: "ledger-archive-2025", state: "failed", compute: "1 vCPU, 4 GB", branches: 1, connections: 0, limit: 50, storageMb: 96_256, lastActive: "Yesterday" },
  { name: "staging", state: "suspended", compute: "1 vCPU, 4 GB", branches: 7, connections: 0, limit: 50, storageMb: 512, lastActive: "Yesterday" },
];

const storage = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`);

const COLUMNS: readonly DataTableColumn<Database>[] = [
  {
    id: "name",
    header: "Name",
    cell: (row) => <span className="font-medium">{row.name}</span>,
    sortable: true,
  },
  { id: "state", header: "Status", cell: (row) => <StatusBadge status={row.state} /> },
  { id: "compute", header: "Compute", cell: (row) => row.compute },
  {
    id: "connections",
    header: "Connections",
    width: "11rem",
    // In a cell the column's header is the label to the eye; the meter
    // keeps its own for a screen reader.
    cell: (row) => (
      <div className="grid gap-1">
        {/* The meter says the same to a screen reader. */}
        <span aria-hidden="true" className="tabular text-xs text-muted-foreground">
          {row.connections} of {row.limit}
        </span>
        <Meter
          hideLabel
          label={`Connections to ${row.name}`}
          value={row.connections}
          max={row.limit}
          valueText={`${row.connections} of ${row.limit}`}
          threshold={{ at: row.limit * 0.9, label: "New connections wait above 90%" }}
        />
      </div>
    ),
  },
  { id: "branches", header: "Branches", cell: (row) => row.branches, align: "end", sortable: true },
  {
    id: "storage",
    header: "Storage",
    cell: (row) => storage(row.storageMb),
    align: "end",
    sortable: true,
  },
  {
    id: "lastActive",
    header: "Last active",
    cell: (row) => <span className="text-muted-foreground">{row.lastActive}</span>,
  },
  {
    id: "actions",
    header: <span className="sr-only">Actions</span>,
    width: "5rem",
    align: "end",
    cell: (row) => (
      <RowActions
        label={`Actions for ${row.name}`}
        primary={
          <IconButton label={`Connect to ${row.name}`}>
            <CableIcon />
          </IconButton>
        }
      >
        <DropdownMenuItem>{row.state === "suspended" ? "Resume" : "Suspend"}</DropdownMenuItem>
        <DropdownMenuItem>Resize compute</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">Delete…</DropdownMenuItem>
      </RowActions>
    ),
  },
];

const SORTS: Record<string, (a: Database, b: Database) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  branches: (a, b) => a.branches - b.branches,
  storage: (a, b) => a.storageMb - b.storageMb,
};

function Databases({
  all = DATABASES,
  state,
  start = "",
}: {
  all?: readonly Database[];
  state?: DataTableState;
  start?: string;
}) {
  const [query, setQuery] = useState(start);
  const [sort, setSort] = useState<DataTableSort>({ columnId: "name", direction: "asc" });
  const [opened, setOpened] = useState<string | null>(null);
  const wanted = query.trim().toLowerCase();
  const rows = all.filter((row) => row.name.includes(wanted));
  const order = sort ? SORTS[sort.columnId] : undefined;
  const sorted = order
    ? [...rows].sort((a, b) => (sort?.direction === "desc" ? order(b, a) : order(a, b)))
    : rows;
  const ready = state === undefined || state.kind === "ready";
  return (
    <>
      <PageHeader
        title="Databases"
        description="Each database is a PostgreSQL server with branches of its own."
        actions={
          <Button>
            <PlusIcon /> New database
          </Button>
        }
      />
      <DataTable
        caption="Databases"
        rows={sorted}
        columns={COLUMNS}
        getRowId={(row) => row.name}
        {...(state ? { state } : {})}
        sort={sort}
        onSortChange={setSort}
        onRowClick={(row) => setOpened(row.name)}
        toolbar={
          <ListToolbar
            count={
              ready && all.length > 0
                ? wanted
                  ? `${rows.length} of ${all.length}`
                  : `${all.length} databases`
                : undefined
            }
          >
            <SearchInput label="Search databases" value={query} onChange={setQuery} />
          </ListToolbar>
        }
        empty={
          <Empty
            size="compact"
            icon={<DatabaseIcon />}
            title="No databases yet"
            action={
              <Button>
                <PlusIcon /> New database
              </Button>
            }
          >
            Create one to get a connection string in under a minute.
          </Empty>
        }
        filteredEmpty={
          wanted ? (
            <Empty
              size="compact"
              title={`No database has "${query.trim()}" in its name`}
              action={
                <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                  Clear the search
                </Button>
              }
            />
          ) : undefined
        }
        footer={
          ready && sorted.length > 0 ? (
            <Pager from={1} to={sorted.length} total={all.length} noun="Databases" />
          ) : undefined
        }
      />
      <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
        {opened ? `The route would open #/databases/${opened}` : " "}
      </p>
    </>
  );
}

export const Default: Story = { render: () => <Databases /> };

// Typing narrows the list and the count follows; a row opens by a click
// anywhere on it that is not a control.
export const SearchedAndOpened: Story = {
  render: () => <Databases />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("textbox", { name: "Search databases" }), "in");
    await expect(canvas.getByText("3 of 6")).toBeVisible();
    await userEvent.click(canvas.getByText("2 vCPU, 8 GB"));
    await expect(canvas.getByText("The route would open #/databases/search-index")).toBeVisible();
  },
};

export const NothingMatches: Story = { render: () => <Databases start="warehouse" /> };

export const NoDatabases: Story = { render: () => <Databases all={[]} /> };

export const Loading: Story = { render: () => <Databases state={{ kind: "loading" }} /> };

export const Failed: Story = {
  render: () => (
    <Databases
      state={{
        kind: "error",
        message: "The list of databases could not be loaded. The databases are not affected.",
        onRetry: () => {},
      }}
    />
  ),
};
