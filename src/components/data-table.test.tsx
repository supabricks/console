import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { DropdownMenuItem } from "@/ui/dropdown-menu";
import { TooltipProvider } from "@/ui/tooltip";
import { DataTable } from "./data-table";
import type { DataTableColumn, DataTableProps, DataTableSort } from "./data-table";
import { ListToolbar } from "./list-toolbar";
import { Pager } from "./pager";
import { RowActions } from "./row-actions";
import { SearchInput } from "./search-input";

// jsdom has no layout: what the menu asks of an element is not there.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

interface Job {
  readonly id: string;
  readonly name: string;
  readonly runs: number;
}
const JOBS: readonly Job[] = [
  { id: "j1", name: "nightly-rollup", runs: 412 },
  { id: "j2", name: "export-orders", runs: 9 },
];
const COLUMNS: readonly DataTableColumn<Job>[] = [
  { id: "name", header: "Job", cell: (job) => job.name, sortable: true },
  { id: "runs", header: "Runs", cell: (job) => job.runs, align: "end", sortable: true },
  { id: "plain", header: "Owner", cell: () => "ops" },
];

function table(props: Partial<DataTableProps<Job>> = {}) {
  return render(
    <TooltipProvider>
      <DataTable
        caption="Jobs"
        rows={JOBS}
        columns={COLUMNS}
        getRowId={(job) => job.id}
        empty="No jobs yet"
        {...props}
      />
    </TooltipProvider>,
  );
}

const bodyRows = () => screen.getAllByRole("row").slice(1);

test("a table has its name, its headings and a row for each thing", () => {
  table();
  expect(screen.getByRole("table", { name: "Jobs" })).toBeInTheDocument();
  expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
    "Job",
    "Runs",
    "Owner",
  ]);
  expect(bodyRows().map((row) => row.textContent)).toEqual([
    "nightly-rollup412ops",
    "export-orders9ops",
  ]);
  // Numbers are set to the right, under their heading.
  expect(screen.getByRole("columnheader", { name: "Runs" })).toHaveClass("text-right");
  expect(screen.getByRole("cell", { name: "412" })).toHaveClass("text-right");
});

test("with no rows it shows what the page gave for that", () => {
  table({ rows: [] });
  const message = screen.getByRole("cell", { name: "No jobs yet" });
  expect(message).toHaveAttribute("colspan", "3");
  expect(bodyRows()).toHaveLength(1);
});

test("when a filter hides every row it shows the filter's message, not the empty one", () => {
  table({ rows: [], filteredEmpty: 'No job matches "x"' });
  expect(screen.getByText('No job matches "x"')).toBeInTheDocument();
  expect(screen.queryByText("No jobs yet")).toBeNull();
});

test("the filter's message is not shown while there are rows", () => {
  table({ filteredEmpty: 'No job matches "x"' });
  expect(screen.queryByText('No job matches "x"')).toBeNull();
  expect(bodyRows()).toHaveLength(2);
});

test("while loading it is busy, says so in its name and shows no rows of its own", () => {
  table({ state: { kind: "loading" } });
  const loading = screen.getByRole("table", { name: "Jobs, loading" });
  expect(loading).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByText("nightly-rollup")).toBeNull();
  expect(screen.queryByText("No jobs yet")).toBeNull();
  // The placeholder rows are not read out.
  expect(bodyRows()).toHaveLength(0);
  expect(loading.querySelectorAll("tbody tr[aria-hidden='true']")).toHaveLength(5);
});

test("a failure is an alert with the way to try again, in place of the rows", async () => {
  const onRetry = vi.fn();
  table({ state: { kind: "error", message: "The jobs could not be loaded.", onRetry } });
  expect(screen.getByRole("alert")).toHaveTextContent("The jobs could not be loaded.");
  expect(screen.queryByText("nightly-rollup")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

test("a failure with no way to try again has no button", () => {
  table({ state: { kind: "error", message: "You may not list jobs." } });
  expect(screen.getByRole("alert")).toHaveTextContent("You may not list jobs.");
  expect(screen.queryByRole("button")).toBeNull();
});

test("a sortable heading asks for its order: up, then down, then none", async () => {
  const asked: DataTableSort[] = [];
  function Sorted() {
    const [sort, setSort] = useState<DataTableSort>(null);
    return (
      <DataTable
        caption="Jobs"
        rows={JOBS}
        columns={COLUMNS}
        getRowId={(job) => job.id}
        empty="No jobs yet"
        sort={sort}
        onSortChange={(next) => {
          asked.push(next);
          setSort(next);
        }}
      />
    );
  }
  render(<Sorted />);
  const runs = () => screen.getByRole("columnheader", { name: "Runs" });
  expect(runs()).toHaveAttribute("aria-sort", "none");
  // A column that cannot be sorted says nothing about order.
  expect(screen.getByRole("columnheader", { name: "Owner" })).not.toHaveAttribute("aria-sort");

  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Runs" }));
  expect(runs()).toHaveAttribute("aria-sort", "ascending");
  await user.click(screen.getByRole("button", { name: "Runs" }));
  expect(runs()).toHaveAttribute("aria-sort", "descending");
  // Another column starts from ascending and takes the mark.
  await user.click(screen.getByRole("button", { name: "Job" }));
  expect(runs()).toHaveAttribute("aria-sort", "none");
  expect(screen.getByRole("columnheader", { name: "Job" })).toHaveAttribute("aria-sort", "ascending");
  await user.click(screen.getByRole("button", { name: "Job" }));
  await user.click(screen.getByRole("button", { name: "Job" }));
  expect(asked).toEqual([
    { columnId: "runs", direction: "asc" },
    { columnId: "runs", direction: "desc" },
    { columnId: "name", direction: "asc" },
    { columnId: "name", direction: "desc" },
    null,
  ]);
  // The table does not sort: the rows are in the order they were given.
  expect(bodyRows()[0]).toHaveTextContent("nightly-rollup");
});

test("without a handler for sorting the headings are plain text", () => {
  table({ sort: { columnId: "runs", direction: "asc" } });
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByRole("columnheader", { name: "Runs" })).not.toHaveAttribute("aria-sort");
});

test("rows that open are chosen by a click anywhere in them, and by the button in the first cell", async () => {
  const onRowClick = vi.fn();
  table({ onRowClick, selectedRowId: "j2" });
  const user = userEvent.setup();
  await user.click(screen.getByRole("cell", { name: "412" }));
  expect(onRowClick).toHaveBeenLastCalledWith(JOBS[0]);

  // The keyboard reaches the row through a button in its first cell.
  await user.tab();
  expect(screen.getByRole("button", { name: "nightly-rollup" })).toHaveFocus();
  await user.keyboard("{Enter}");
  // One press is one choice: the button's click does not count twice.
  expect(onRowClick).toHaveBeenCalledTimes(2);

  expect(bodyRows()[1]).toHaveAttribute("data-state", "selected");
  expect(bodyRows()[0]).not.toHaveAttribute("data-state");
});

test("a table whose rows do not open has no buttons in them", () => {
  table();
  expect(screen.queryByRole("button", { name: "nightly-rollup" })).toBeNull();
  expect(bodyRows()[0]).not.toHaveClass("cursor-pointer");
});

test("a click on a row's own button, link or menu does not choose the row", async () => {
  const onRowClick = vi.fn();
  const onRun = vi.fn();
  const onPause = vi.fn();
  const columns: DataTableColumn<Job>[] = [
    ...COLUMNS,
    {
      id: "docs",
      header: "Docs",
      cell: (job) => <a href={`#${job.id}`}>About {job.name}</a>,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      cell: (job) => (
        <RowActions
          label={`Actions for ${job.name}`}
          primary={<button onClick={onRun}>Run {job.name}</button>}
        >
          <DropdownMenuItem onSelect={onPause}>Pause</DropdownMenuItem>
        </RowActions>
      ),
    },
  ];
  table({ columns, onRowClick });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Run export-orders" }));
  expect(onRun).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("link", { name: "About export-orders" }));
  await user.click(screen.getByRole("button", { name: "Actions for export-orders" }));
  await user.click(await screen.findByRole("menuitem", { name: "Pause" }));
  expect(onPause).toHaveBeenCalledTimes(1);
  expect(onRowClick).not.toHaveBeenCalled();
  expect(screen.getByRole("columnheader", { name: "Actions" })).toBeInTheDocument();
});

test("the toolbar is above the table and the footer under its rows", () => {
  table({ toolbar: <p>the toolbar</p>, footer: <p>the footer</p> });
  const order = screen.getByText("the toolbar").compareDocumentPosition(screen.getByRole("table"));
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const after = screen.getByRole("table").compareDocumentPosition(screen.getByText("the footer"));
  expect(after & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("a flush table has no box of its own", () => {
  const { container, unmount } = table({ flush: true });
  expect(container.querySelector(".rounded-lg.border")).toBeNull();
  unmount();
  expect(table().container.querySelector(".rounded-lg.border")).not.toBeNull();
});

test("the search field reports what is typed, and its button empties it and returns focus", async () => {
  function Field() {
    const [value, setValue] = useState("");
    return <SearchInput label="Filter jobs" value={value} onChange={setValue} />;
  }
  render(<Field />);
  const field = screen.getByRole("textbox", { name: "Filter jobs" });
  expect(field).toHaveAttribute("placeholder", "Filter jobs");
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  const user = userEvent.setup();
  await user.type(field, "night");
  expect(field).toHaveValue("night");
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(field).toHaveValue("");
  expect(field).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});

test("the toolbar's count is a status, and there is none when no count is given", () => {
  const { rerender } = render(
    <ListToolbar count="2 of 12" actions={<button>Export</button>}>
      <SearchInput label="Filter jobs" value="" onChange={() => {}} />
    </ListToolbar>,
  );
  expect(screen.getByRole("status")).toHaveTextContent("2 of 12");
  expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
  rerender(<ListToolbar>filters</ListToolbar>);
  expect(screen.queryByRole("status")).toBeNull();
  // A count of nothing is still a count.
  rerender(<ListToolbar count={0} />);
  expect(screen.getByRole("status")).toHaveTextContent("0");
});

test("row actions with no items have no menu", () => {
  render(
    <TooltipProvider>
      <RowActions label="Actions for x" primary={<button>Run</button>} />
    </TooltipProvider>,
  );
  expect(screen.getByRole("button", { name: "Run" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Actions for x" })).toBeNull();
});

test("the pager says which rows are shown and goes each way it can", async () => {
  const onPrevious = vi.fn();
  const onNext = vi.fn();
  const pager = (props: Partial<Parameters<typeof Pager>[0]>) => (
    <TooltipProvider>
      <Pager from={1001} to={1050} total={12400} {...props} />
    </TooltipProvider>
  );
  const { rerender } = render(pager({ onPrevious, onNext }));
  const nav = screen.getByRole("navigation", { name: "Pages of rows" });
  expect(nav).toHaveTextContent("Rows 1,001 to 1,050 of 12,400");
  const user = userEvent.setup();
  await user.click(within(nav).getByRole("button", { name: "Next page" }));
  await user.click(within(nav).getByRole("button", { name: "Previous page" }));
  expect(onNext).toHaveBeenCalledTimes(1);
  expect(onPrevious).toHaveBeenCalledTimes(1);

  // Where there is no page that way, the button is disabled.
  rerender(pager({ onNext, approximate: true }));
  expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
  expect(nav).toHaveTextContent("of about 12,400");

  rerender(pager({ total: undefined, noun: "Entries" }));
  expect(screen.getByRole("navigation", { name: "Pages of entries" })).toHaveTextContent(
    /^Entries 1,001 to 1,050$/,
  );
  rerender(pager({ from: 1, to: 0, total: undefined }));
  expect(screen.getByRole("navigation")).toHaveTextContent(/^No rows$/);
});
