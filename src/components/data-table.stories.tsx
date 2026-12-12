import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { CableIcon, DatabaseIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/ui/dropdown-menu";
import { IconButton } from "@/ui/icon-button";
import { TooltipProvider } from "@/ui/tooltip";
import { DataTable } from "./data-table";
import type { DataTableColumn, DataTableSort } from "./data-table";
import { Empty } from "./empty";
import { ListToolbar } from "./list-toolbar";
import { Pager } from "./pager";
import { RowActions } from "./row-actions";
import { SearchInput } from "./search-input";
import { Section } from "./section";

const meta: Meta = {
  title: "Patterns/DataTable",
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="max-w-5xl">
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
  readonly state: "Running" | "Suspended";
  readonly version: string;
  readonly compute: string;
  readonly branches: number;
  readonly storageMb: number;
  readonly lastActive: string;
}

const DATABASES: readonly Database[] = [
  { name: "checkout", state: "Running", version: "17", compute: "2 vCPU, 8 GB", branches: 4, storageMb: 18_432, lastActive: "Now" },
  { name: "analytics", state: "Running", version: "17", compute: "4 vCPU, 16 GB", branches: 2, storageMb: 212_480, lastActive: "Now" },
  { name: "billing", state: "Suspended", version: "16", compute: "1 vCPU, 4 GB", branches: 1, storageMb: 2_048, lastActive: "3 hours ago" },
  { name: "search-index", state: "Running", version: "17", compute: "2 vCPU, 8 GB", branches: 1, storageMb: 40_960, lastActive: "12 minutes ago" },
  { name: "staging", state: "Suspended", version: "17", compute: "1 vCPU, 4 GB", branches: 7, storageMb: 512, lastActive: "Yesterday" },
];

const storage = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`);

const name: DataTableColumn<Database> = {
  id: "name",
  header: "Name",
  cell: (row) => <span className="font-medium">{row.name}</span>,
  sortable: true,
};
const COLUMNS: readonly DataTableColumn<Database>[] = [
  name,
  {
    id: "state",
    header: "Status",
    cell: (row) => (
      <Badge variant={row.state === "Running" ? "secondary" : "outline"}>{row.state}</Badge>
    ),
  },
  { id: "version", header: "Version", cell: (row) => `PostgreSQL ${row.version}` },
  { id: "compute", header: "Compute", cell: (row) => row.compute },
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
];
const ACTIONS: DataTableColumn<Database> = {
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
      <DropdownMenuItem>{row.state === "Running" ? "Suspend" : "Resume"}</DropdownMenuItem>
      <DropdownMenuItem>Resize compute</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive">Delete…</DropdownMenuItem>
    </RowActions>
  ),
};

const none = (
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
    A database is a PostgreSQL server with branches of its own.
  </Empty>
);

const byName = (row: Database) => row.name;

// A list with its toolbar: the field narrows it, and the count follows.
function Filtered({ start = "" }: { start?: string }) {
  const [query, setQuery] = useState(start);
  const shown = DATABASES.filter((row) => row.name.includes(query.toLowerCase()));
  return (
    <DataTable
      caption="Databases"
      rows={shown}
      columns={[...COLUMNS, ACTIONS]}
      getRowId={byName}
      empty={none}
      filteredEmpty={
        query === "" ? undefined : (
          <Empty
            size="compact"
            title={`No database matches "${query}"`}
            action={
              <Button variant="outline" onClick={() => setQuery("")}>
                Clear the filter
              </Button>
            }
          />
        )
      }
      toolbar={
        <ListToolbar count={`${shown.length} of ${DATABASES.length}`}>
          <SearchInput label="Filter databases" value={query} onChange={setQuery} />
        </ListToolbar>
      }
    />
  );
}

export const List: Story = { render: () => <Filtered /> };

// The filter hides every row. The table says which filter, and clears it.
export const FilteredToNothing: Story = {
  render: () => <Filtered start="orders" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No database matches "orders"')).toBeVisible();
    await expect(canvas.getByRole("status")).toHaveTextContent("0 of 5");
  },
};

const ORDER: Record<string, (a: Database, b: Database) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  branches: (a, b) => a.branches - b.branches,
  storage: (a, b) => a.storageMb - b.storageMb,
};

function Sorted({ start }: { start: DataTableSort }) {
  const [sort, setSort] = useState<DataTableSort>(start);
  const order = sort ? ORDER[sort.columnId] : undefined;
  const rows = order
    ? [...DATABASES].sort((a, b) => (sort?.direction === "desc" ? order(b, a) : order(a, b)))
    : DATABASES;
  return (
    <DataTable
      caption="Databases"
      rows={rows}
      columns={COLUMNS}
      getRowId={byName}
      empty={none}
      sort={sort}
      onSortChange={setSort}
    />
  );
}

// The page sorts. A heading asks for its order: up, then down, then none.
export const Sortable: Story = {
  render: () => <Sorted start={{ columnId: "storage", direction: "desc" }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const first = () => within(canvas.getAllByRole("row")[1]!).getAllByRole("cell")[0];
    await expect(first()).toHaveTextContent("analytics");
    await expect(canvas.getByRole("columnheader", { name: "Storage" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Branches" }));
    await expect(first()).toHaveTextContent("billing");
    await expect(canvas.getByRole("columnheader", { name: "Branches" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  },
};

function Chosen() {
  const [chosen, setChosen] = useState<string | null>("billing");
  return (
    <>
      <DataTable
        caption="Databases"
        rows={DATABASES}
        columns={[...COLUMNS, ACTIONS]}
        getRowId={byName}
        empty={none}
        onRowClick={(row) => setChosen(row.name)}
        selectedRowId={chosen}
      />
      <p className="mt-3 text-sm text-muted-foreground">
        Chosen: <output>{chosen ?? "none"}</output>
      </p>
    </>
  );
}

// A click anywhere in a row chooses it, and so does the button in its first
// cell. A click on the row's own buttons does not.
export const RowsThatOpen: Story = {
  render: () => <Chosen />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("4 vCPU, 16 GB"));
    await expect(canvas.getByRole("status")).toHaveTextContent("analytics");
    await userEvent.click(canvas.getByRole("button", { name: "Connect to staging" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("analytics");
    await userEvent.click(canvas.getByRole("button", { name: "staging" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("staging");
  },
};

export const Loading: Story = {
  render: () => (
    <DataTable
      caption="Databases"
      rows={[]}
      columns={COLUMNS}
      getRowId={byName}
      empty={none}
      state={{ kind: "loading" }}
    />
  ),
};

export const Failed: Story = {
  render: () => (
    <DataTable
      caption="Databases"
      rows={[]}
      columns={COLUMNS}
      getRowId={byName}
      empty={none}
      state={{
        kind: "error",
        message: "The databases could not be loaded. The control plane did not answer.",
        onRetry: () => {},
      }}
    />
  ),
};

export const NoRowsYet: Story = {
  render: () => (
    <DataTable caption="Databases" rows={[]} columns={COLUMNS} getRowId={byName} empty={none} />
  ),
};

// A long list read a page at a time: the footer says where one is.
export const Paged: Story = {
  render: () => (
    <DataTable
      caption="Databases"
      rows={DATABASES}
      columns={COLUMNS}
      getRowId={byName}
      empty={none}
      footer={<Pager className="ml-auto" noun="Databases" from={6} to={10} total={23} onPrevious={() => {}} onNext={() => {}} />}
    />
  ),
};

// Inside a flush Section the table has no box of its own.
export const FlushInASection: Story = {
  render: () => (
    <Section
      flush
      title="Databases"
      description="PostgreSQL databases in this project."
      actions={
        <Button variant="outline">
          <PlusIcon /> New database
        </Button>
      }
    >
      <DataTable
        flush
        caption="Databases"
        rows={DATABASES.slice(0, 3)}
        columns={COLUMNS.slice(0, 5)}
        getRowId={byName}
        empty={none}
      />
    </Section>
  ),
};
