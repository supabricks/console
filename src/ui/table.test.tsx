import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";

function Branches() {
  return (
    <Table>
      <TableCaption>Branches of the database</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Branch</TableHead>
          <TableHead>Size</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow data-state="selected">
          <TableCell>main</TableCell>
          <TableCell>4.2 GiB</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>preview</TableCell>
          <TableCell>4.2 GiB</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell>8.4 GiB</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

test("is a table named by its caption", () => {
  render(<Branches />);
  expect(screen.getByRole("table", { name: "Branches of the database" })).toBeInTheDocument();
});

test("has column headers and rows of cells", () => {
  render(<Branches />);
  expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual(["Branch", "Size"]);
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(4);
  expect(within(rows[1]!).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["main", "4.2 GiB"]);
});

test("the table sits in a container that scrolls sideways", () => {
  render(<Branches />);
  const container = screen.getByRole("table").parentElement!;
  expect(container).toHaveAttribute("data-slot", "table-container");
  expect(container).toHaveClass("overflow-x-auto");
});

test("a table that fits adds no stop to the Tab order", async () => {
  render(<Branches />);
  const container = screen.getByRole("table").parentElement!;
  expect(container).not.toHaveAttribute("tabindex");
  expect(screen.queryByRole("group")).toBeNull();
  await userEvent.tab();
  expect(document.body).toHaveFocus();
});

// jsdom lays nothing out, so the test supplies the two widths.
function widths(scrollWidth: number, clientWidth: number) {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(scrollWidth);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(clientWidth);
}

test("a table wider than its place can be focused, so the keyboard can scroll it", async () => {
  widths(900, 400);
  render(<Branches />);
  const container = screen.getByRole("group", { name: "Table, scrolls sideways" });
  expect(container).toContainElement(screen.getByRole("table"));
  await userEvent.tab();
  expect(container).toHaveFocus();
});

test("it follows a change of size", () => {
  const observers: (() => void)[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  widths(300, 400);
  render(<Branches />);
  expect(screen.queryByRole("group")).toBeNull();
  widths(900, 400);
  act(() => observers.forEach((notify) => notify()));
  expect(screen.getByRole("group", { name: "Table, scrolls sideways" })).toBeInTheDocument();
  vi.unstubAllGlobals();
});

test("a class from the caller reaches the table, not its container", () => {
  render(
    <Table className="text-xs">
      <TableBody>
        <TableRow>
          <TableCell>main</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  expect(screen.getByRole("table")).toHaveClass("text-xs");
  expect(screen.getByRole("table")).not.toHaveClass("text-sm");
});
