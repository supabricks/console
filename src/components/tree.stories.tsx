import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { EyeIcon, HashIcon, Table2Icon } from "lucide-react";
import { SearchInput } from "./search-input";
import { Tree } from "./tree";
import type { TreeNode } from "./tree";

const meta: Meta<typeof Tree> = {
  title: "Patterns/Tree",
  component: Tree,
  decorators: [
    (Story) => (
      <div className="w-72 rounded-lg border p-1.5">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Tree>;

const column = (table: string, name: string, type: string): TreeNode => ({
  id: `${table}/${name}`,
  label: name,
  mono: true,
  trailing: <span className="font-mono">{type}</span>,
  selectable: false,
});
const table = (schema: string, name: string, columns: [string, string][]): TreeNode => ({
  id: `${schema}/table/${name}`,
  label: name,
  mono: true,
  icon: <Table2Icon />,
  selectable: true,
  children: columns.map(([column_, type]) => column(`${schema}/table/${name}`, column_, type)),
});
const view = (schema: string, name: string): TreeNode => ({
  id: `${schema}/view/${name}`,
  label: name,
  mono: true,
  icon: <EyeIcon />,
});

const PUBLIC_TABLES = [
  table("public", "customers", [
    ["id", "integer"],
    ["name", "text"],
    ["created_at", "timestamptz"],
  ]),
  table("public", "order_items", [
    ["order_id", "integer"],
    ["sku", "text"],
    ["quantity", "integer"],
  ]),
  table("public", "orders", [
    ["id", "integer"],
    ["customer_id", "integer"],
    ["total", "numeric(12,2)"],
    ["placed_at", "timestamptz"],
  ]),
];
const NODES: readonly TreeNode[] = [
  {
    id: "public",
    label: "public",
    icon: <HashIcon />,
    children: [
      { id: "public/table", label: "Tables", count: 3, children: PUBLIC_TABLES },
      {
        id: "public/view",
        label: "Views",
        count: 2,
        children: [view("public", "orders_by_region"), view("public", "recent_customers")],
      },
    ],
  },
  {
    id: "auth",
    label: "auth",
    icon: <HashIcon />,
    children: [
      {
        id: "auth/table",
        label: "Tables",
        count: 1,
        children: [table("auth", "sessions", [["token", "text"]])],
      },
    ],
  },
];

function Objects({
  open = ["public", "public/table"],
  chosen = null,
  filter,
  nodes = NODES,
}: {
  open?: string[];
  chosen?: string | null;
  filter?: string;
  nodes?: readonly TreeNode[];
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(open));
  const [selected, setSelected] = useState(chosen);
  return (
    <Tree
      label="Objects in checkout"
      nodes={nodes}
      expanded={expanded}
      onExpandedChange={setExpanded}
      selected={selected}
      onSelect={setSelected}
      filter={filter}
    />
  );
}

export const Schemas: Story = { render: () => <Objects /> };

// A table is chosen by a click and opened by its arrow, to its columns.
export const ChosenAndOpen: Story = {
  render: () => (
    <Objects open={["public", "public/table", "public/table/orders"]} chosen="public/table/orders" />
  ),
};

// The arrow keys move and open; typing a name goes to it.
export const ByKeyboard: Story = {
  render: () => <Objects open={["public"]} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("treeitem", { name: "public" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}");
    await expect(canvas.getByRole("treeitem", { name: "customers" })).toHaveFocus();
    await userEvent.keyboard("ord");
    await expect(canvas.getByRole("treeitem", { name: "order_items" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(canvas.getByRole("treeitem", { name: "orders" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  },
};

function Searched({ start }: { start: string }) {
  const [query, setQuery] = useState(start);
  return (
    <div className="grid gap-1.5">
      <SearchInput className="w-full" label="Search objects" value={query} onChange={setQuery} />
      <Objects open={[]} filter={query} />
    </div>
  );
}

// The filter keeps what matches and the branches above it, opened.
export const Filtered: Story = { render: () => <Searched start="order" /> };

export const FilteredToNothing: Story = { render: () => <Searched start="invoice" /> };

// A branch whose children the page is still fetching, and one that turned
// out to have none.
export const LoadingAndEmpty: Story = {
  render: () => (
    <Objects
      open={["lake", "lake/checkout", "lake/empty"]}
      nodes={[
        {
          id: "lake",
          label: "lake",
          icon: <HashIcon />,
          children: [
            { id: "lake/checkout", label: "checkout", branch: true, loading: true },
            { id: "lake/empty", label: "scratch", children: [] },
            { id: "lake/later", label: "billing", branch: true },
          ],
        },
      ]}
    />
  ),
};

// A long name is cut short; what is at the end of the row stays.
export const LongNames: Story = {
  render: () => (
    <Objects
      open={["public", "public/table", "public/table/long"]}
      nodes={[
        {
          id: "public",
          label: "public",
          children: [
            {
              id: "public/table",
              label: "Tables",
              count: 1204,
              children: [
                {
                  id: "public/table/long",
                  label: "orders_by_region_and_week_with_refunds_excluded",
                  mono: true,
                  icon: <Table2Icon />,
                  selectable: true,
                  children: [
                    column("public/table/long", "region_and_territory_code", "character varying(64)"),
                  ],
                },
              ],
            },
          ],
        },
      ]}
    />
  ),
};
