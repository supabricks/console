import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Tree } from "./tree";
import type { TreeNode } from "./tree";

const NODES: readonly TreeNode[] = [
  {
    id: "public",
    label: "public",
    children: [
      {
        id: "public/tables",
        label: "Tables",
        count: 2,
        children: [
          {
            id: "public/customers",
            label: <b>customers</b>,
            text: "customers",
            selectable: true,
            children: [
              { id: "public/customers/id", label: "id", trailing: "integer", selectable: false },
            ],
          },
          { id: "public/orders", label: "orders" },
        ],
      },
      { id: "public/views", label: "Views", children: [{ id: "public/recent", label: "recent" }] },
    ],
  },
  { id: "auth", label: "auth", children: [{ id: "auth/sessions", label: "sessions" }] },
];

interface Options {
  readonly open?: string[];
  readonly chosen?: string | null;
  readonly filter?: string;
  readonly nodes?: readonly TreeNode[];
  readonly onExpanded?: (ids: string[]) => void;
  readonly onSelect?: (id: string) => void;
}

function Objects({ open = [], chosen = null, filter, nodes = NODES, onExpanded, onSelect }: Options) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set(open));
  const [selected, setSelected] = useState(chosen);
  return (
    <Tree
      label="Objects"
      nodes={nodes}
      expanded={expanded}
      onExpandedChange={(next) => {
        onExpanded?.([...next].sort());
        setExpanded(next);
      }}
      selected={selected}
      onSelect={(id) => {
        onSelect?.(id);
        setSelected(id);
      }}
      filter={filter}
    />
  );
}

const item = (name: string) => screen.getByRole("treeitem", { name: new RegExp(`^${name}`) });
const shown = () =>
  screen
    .getAllByRole("treeitem")
    .map((row) => `${"  ".repeat(Number(row.getAttribute("aria-level")) - 1)}${row.textContent}`);

test("a tree shows its top nodes closed, and says where each row is", () => {
  render(<Objects />);
  expect(screen.getByRole("tree", { name: "Objects" })).toBeInTheDocument();
  expect(shown()).toEqual(["public", "auth"]);
  expect(item("public")).toHaveAttribute("aria-expanded", "false");
  expect(item("public")).toHaveAttribute("aria-level", "1");
  expect(item("public")).toHaveAttribute("aria-posinset", "1");
  expect(item("auth")).toHaveAttribute("aria-posinset", "2");
  expect(item("auth")).toHaveAttribute("aria-setsize", "2");
});

test("the open branches are the page's, and an open branch shows what is under it", () => {
  render(<Objects open={["public", "public/tables", "public/customers"]} />);
  expect(shown()).toEqual([
    "public",
    "  Tables2",
    "    customers",
    "      idinteger",
    "    orders",
    "  Views",
    "auth",
  ]);
  expect(item("public")).toHaveAttribute("aria-expanded", "true");
  expect(item("Views")).toHaveAttribute("aria-expanded", "false");
  // A leaf is neither open nor closed.
  expect(item("orders")).not.toHaveAttribute("aria-expanded");
  expect(item("orders")).toHaveAttribute("aria-level", "3");
});

test("a click on a branch opens and closes it, and a click on a leaf chooses it", async () => {
  const onExpanded = vi.fn();
  const onSelect = vi.fn();
  render(<Objects open={["public"]} onExpanded={onExpanded} onSelect={onSelect} />);
  const user = userEvent.setup();
  await user.click(item("Tables"));
  expect(onExpanded).toHaveBeenLastCalledWith(["public", "public/tables"]);
  expect(onSelect).not.toHaveBeenCalled();
  await user.click(item("orders"));
  expect(onSelect).toHaveBeenLastCalledWith("public/orders");
  expect(item("orders")).toHaveAttribute("aria-selected", "true");
  expect(item("Tables")).toHaveAttribute("aria-selected", "false");
  await user.click(item("Tables"));
  expect(onExpanded).toHaveBeenLastCalledWith(["public"]);
});

test("a branch that can be chosen is chosen by a click and opened by its arrow", async () => {
  const onExpanded = vi.fn();
  const onSelect = vi.fn();
  render(<Objects open={["public", "public/tables"]} onExpanded={onExpanded} onSelect={onSelect} />);
  const user = userEvent.setup();
  await user.click(item("customers"));
  expect(onSelect).toHaveBeenLastCalledWith("public/customers");
  expect(onExpanded).not.toHaveBeenCalled();
  await user.click(item("customers").querySelector("[data-slot='tree-chevron']")!);
  expect(onExpanded).toHaveBeenLastCalledWith(["public", "public/customers", "public/tables"]);
  expect(onSelect).toHaveBeenCalledTimes(1);
  // A row that cannot be chosen is not, and has nothing to open.
  await user.click(item("id"));
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test("Tab comes to one row: the chosen one, or the first", async () => {
  const { unmount } = render(<Objects open={["public", "public/tables"]} chosen="public/orders" />);
  const tabbable = () =>
    screen.getAllByRole("treeitem").filter((row) => row.getAttribute("tabindex") === "0");
  expect(tabbable()).toEqual([item("orders")]);
  unmount();
  render(<Objects />);
  expect(tabbable()).toEqual([item("public")]);
  await userEvent.tab();
  expect(item("public")).toHaveFocus();
});

test("the arrow keys move through the rows shown, open and close, and go to the parent", async () => {
  const onExpanded = vi.fn();
  render(<Objects onExpanded={onExpanded} />);
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard("{ArrowDown}");
  expect(item("auth")).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(item("auth")).toHaveFocus();
  await user.keyboard("{ArrowUp}");
  expect(item("public")).toHaveFocus();

  // Right opens; right again goes in.
  await user.keyboard("{ArrowRight}");
  expect(onExpanded).toHaveBeenLastCalledWith(["public"]);
  expect(item("public")).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(item("Tables")).toHaveFocus();
  await user.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
  expect(item("orders")).toHaveFocus();
  // Right on a leaf does nothing.
  await user.keyboard("{ArrowRight}");
  expect(item("orders")).toHaveFocus();

  // Left goes to the parent; left again closes it.
  await user.keyboard("{ArrowLeft}");
  expect(item("Tables")).toHaveFocus();
  await user.keyboard("{ArrowLeft}");
  expect(onExpanded).toHaveBeenLastCalledWith(["public"]);
  expect(item("Tables")).toHaveFocus();
  expect(item("Tables")).toHaveAttribute("aria-expanded", "false");

  await user.keyboard("{End}");
  expect(item("auth")).toHaveFocus();
  await user.keyboard("{Home}");
  expect(item("public")).toHaveFocus();
  // The row moved to is the one Tab comes back to.
  expect(item("public")).toHaveAttribute("tabindex", "0");
  expect(item("auth")).toHaveAttribute("tabindex", "-1");
});

test("Enter and Space choose a row that can be chosen and open one that cannot", async () => {
  const onExpanded = vi.fn();
  const onSelect = vi.fn();
  render(<Objects open={["public", "public/tables"]} onExpanded={onExpanded} onSelect={onSelect} />);
  const user = userEvent.setup();
  item("orders").focus();
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenLastCalledWith("public/orders");
  item("Views").focus();
  await user.keyboard(" ");
  expect(onExpanded).toHaveBeenLastCalledWith(["public", "public/tables", "public/views"]);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test("typing goes to the next row whose name begins with it", async () => {
  render(<Objects open={["public", "public/tables", "public/views"]} />);
  const user = userEvent.setup();
  item("public").focus();
  await user.keyboard("or");
  expect(item("orders")).toHaveFocus();
  // A label that is not a string is found by its text.
  await user.keyboard("{Home}");
  await new Promise((done) => setTimeout(done, 650));
  await user.keyboard("c");
  expect(item("customers")).toHaveFocus();
  // The same letter again goes on to the next, and round to the first.
  await new Promise((done) => setTimeout(done, 650));
  await user.keyboard("a");
  expect(item("auth")).toHaveFocus();
  // A key held with Control is the browser's.
  await user.keyboard("{Control>}p{/Control}");
  expect(item("auth")).toHaveFocus();
});

test("a filter keeps what matches with the branches above it, opened, and a branch that matches whole", () => {
  const { rerender } = render(<Objects filter="ORD" />);
  expect(shown()).toEqual(["public", "  Tables2", "    orders"]);
  expect(item("public")).toHaveAttribute("aria-expanded", "true");

  // "tables" is a branch: everything under it stays, and it is as open as
  // the page has it.
  rerender(<Objects filter="tables" />);
  expect(shown()).toEqual(["public", "  Tables2"]);
  expect(item("Tables")).toHaveAttribute("aria-expanded", "false");
  rerender(<Objects filter="sess" />);
  expect(shown()).toEqual(["auth", "  sessions"]);
  // Without the filter the tree is as the page has it again.
  rerender(<Objects filter="  " />);
  expect(shown()).toEqual(["public", "auth"]);
});

test("a filter that leaves nothing says so, and so does a tree of nothing", () => {
  const { rerender } = render(<Objects filter="invoice" />);
  expect(screen.queryByRole("tree")).toBeNull();
  expect(screen.getByText("Nothing matches")).toBeVisible();
  rerender(<Objects nodes={[]} />);
  expect(screen.getByText("Nothing here yet")).toBeVisible();
  rerender(
    <Tree
      label="Objects"
      nodes={[]}
      expanded={new Set()}
      onExpandedChange={() => {}}
      empty="No tables are synced yet"
    />,
  );
  expect(screen.getByText("No tables are synced yet")).toBeVisible();
});

test("a branch whose children are not known says it is loading, and an empty one that it is empty", async () => {
  const onExpanded = vi.fn();
  const lazy: TreeNode[] = [
    { id: "a", label: "alpha", branch: true },
    { id: "b", label: "beta", branch: true, loading: true },
    { id: "c", label: "gamma", children: [] },
    { id: "d", label: "delta" },
  ];
  render(<Objects nodes={lazy} open={["b", "c"]} onExpanded={onExpanded} />);
  expect(shown()).toEqual(["alpha", "beta", "  Loading…", "gamma", "  Nothing here", "delta"]);
  expect(item("beta")).toHaveAttribute("aria-busy", "true");
  // The page hears that the branch was opened, and fetches.
  const user = userEvent.setup();
  await user.click(item("alpha"));
  expect(onExpanded).toHaveBeenLastCalledWith(["a", "b", "c"]);
  expect(shown().slice(0, 2)).toEqual(["alpha", "  Loading…"]);

  // The notes are not rows to stop on: the arrow keys pass them.
  item("beta").focus();
  await user.keyboard("{ArrowDown}");
  expect(item("gamma")).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(item("delta")).toHaveFocus();
  await user.keyboard("{ArrowUp}{ArrowUp}{ArrowRight}");
  expect(item("beta")).toHaveFocus();
});

test("when the row Tab came to is gone, Tab comes to the first", async () => {
  const { rerender } = render(<Objects open={["public", "public/tables"]} />);
  const user = userEvent.setup();
  item("orders").focus();
  await user.keyboard("{ArrowUp}");
  expect(item("customers")).toHaveAttribute("tabindex", "0");
  rerender(<Objects open={["public", "public/tables"]} filter="sess" />);
  expect(item("auth")).toHaveAttribute("tabindex", "0");
});
