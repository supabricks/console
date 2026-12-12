import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ResizeHandle } from "./resize-handle";
import { PaneHeader, WorkbenchLayout } from "./workbench-layout";

function Handle({
  onCommit,
  ...props
}: Partial<React.ComponentProps<typeof ResizeHandle>> & { onCommit?: (value: number) => void }) {
  const [value, setValue] = useState(256);
  return (
    <ResizeHandle
      orientation="vertical"
      label="Resize Tables"
      min={200}
      max={480}
      {...props}
      value={value}
      onChange={setValue}
      {...(onCommit ? { onCommit } : {})}
    />
  );
}

const handle = () => screen.getByRole("separator");

test("the handle is a separator with a value, a range and a name", () => {
  render(<Handle controls="side" />);
  const separator = screen.getByRole("separator", { name: "Resize Tables" });
  expect(separator).toHaveAttribute("aria-orientation", "vertical");
  expect(separator).toHaveAttribute("aria-valuenow", "256");
  expect(separator).toHaveAttribute("aria-valuemin", "200");
  expect(separator).toHaveAttribute("aria-valuemax", "480");
  expect(separator).toHaveAttribute("aria-controls", "side");
  expect(separator).toHaveAttribute("tabindex", "0");
});

test("the arrow keys resize in steps, Shift in larger ones, within the range", async () => {
  const onCommit = vi.fn();
  render(<Handle onCommit={onCommit} />);
  handle().focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(handle()).toHaveAttribute("aria-valuenow", "272");
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(handle()).toHaveAttribute("aria-valuenow", "240");
  await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
  expect(handle()).toHaveAttribute("aria-valuenow", "304");
  await userEvent.keyboard("{Home}");
  expect(handle()).toHaveAttribute("aria-valuenow", "200");
  await userEvent.keyboard("{End}");
  expect(handle()).toHaveAttribute("aria-valuenow", "480");
  expect(onCommit.mock.calls.map(([value]) => value)).toEqual([272, 256, 240, 304, 200, 480]);

  // At an end of the range a key does nothing, and says nothing.
  await userEvent.keyboard("{ArrowRight}{End}");
  expect(handle()).toHaveAttribute("aria-valuenow", "480");
  expect(onCommit).toHaveBeenCalledTimes(6);
  // The other arrows are left alone.
  await userEvent.keyboard("{ArrowUp}{ArrowDown}");
  expect(handle()).toHaveAttribute("aria-valuenow", "480");
});

test("a handle that grows backwards, and a horizontal one, take the arrows that fit", async () => {
  const { unmount } = render(<Handle grows="backwards" />);
  handle().focus();
  await userEvent.keyboard("{ArrowLeft}");
  expect(handle()).toHaveAttribute("aria-valuenow", "272");
  unmount();

  // The line above a bottom pane: up makes the pane taller.
  render(<Handle orientation="horizontal" grows="backwards" />);
  expect(handle()).toHaveAttribute("aria-orientation", "horizontal");
  handle().focus();
  await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowDown}");
  expect(handle()).toHaveAttribute("aria-valuenow", "272");
  await userEvent.keyboard("{ArrowLeft}{ArrowRight}");
  expect(handle()).toHaveAttribute("aria-valuenow", "272");
});

test("dragging resizes as the pointer moves and commits once, when it is let go", () => {
  const onCommit = vi.fn();
  render(<Handle onCommit={onCommit} />);
  fireEvent.pointerDown(handle(), { button: 0, clientX: 300, pointerId: 1 });
  expect(handle()).toHaveAttribute("data-dragging");
  fireEvent.pointerMove(handle(), { clientX: 340, pointerId: 1 });
  expect(handle()).toHaveAttribute("aria-valuenow", "296");
  fireEvent.pointerMove(handle(), { clientX: 900, pointerId: 1 });
  expect(handle()).toHaveAttribute("aria-valuenow", "480");
  fireEvent.pointerMove(handle(), { clientX: 280, pointerId: 1 });
  expect(handle()).toHaveAttribute("aria-valuenow", "236");
  expect(onCommit).not.toHaveBeenCalled();
  fireEvent.pointerUp(handle(), { clientX: 280, pointerId: 1 });
  expect(onCommit).toHaveBeenCalledExactlyOnceWith(236);
  expect(handle()).not.toHaveAttribute("data-dragging");

  // Moving without a button down does nothing, and nor does another button.
  fireEvent.pointerMove(handle(), { clientX: 400, pointerId: 1 });
  fireEvent.pointerDown(handle(), { button: 2, clientX: 300, pointerId: 1 });
  fireEvent.pointerMove(handle(), { clientX: 400, pointerId: 1 });
  expect(handle()).toHaveAttribute("aria-valuenow", "236");
});

function Workbench({
  onSide = () => {},
  onBottom = () => {},
}: {
  onSide?: (size: number) => void;
  onBottom?: (size: number) => void;
}) {
  const [width, setWidth] = useState(256);
  const [height, setHeight] = useState(180);
  return (
    <WorkbenchLayout
      side={{
        content: <PaneHeader title="Tables in checkout" actions={<button>New table</button>} />,
        label: "Tables",
        size: width,
        onSizeChange: (size) => {
          setWidth(size);
          onSide(size);
        },
      }}
      bottom={{
        content: <p>12,408 rows</p>,
        label: "Results",
        size: height,
        onSizeChange: (size) => {
          setHeight(size);
          onBottom(size);
        },
      }}
    >
      <p>The editor</p>
    </WorkbenchLayout>
  );
}

const frame = () => document.querySelector<HTMLElement>('[data-slot="workbench"]')!;

test("the workbench has a named side pane, a main pane and a named bottom pane", () => {
  render(<Workbench />);
  const side = screen.getByRole("complementary", { name: "Tables" });
  expect(within(side).getByRole("heading", { level: 2, name: "Tables in checkout" })).toBeInTheDocument();
  expect(within(side).getByRole("button", { name: "New table" })).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Results" })).toHaveTextContent("12,408 rows");
  expect(document.querySelector('[data-slot="workbench-main"]')).toHaveTextContent("The editor");

  const lines = screen.getAllByRole("separator");
  expect(lines.map((line) => line.getAttribute("aria-label"))).toEqual([
    "Resize Tables",
    "Resize Results",
  ]);
  expect(lines[0]).toHaveAttribute("aria-controls", side.id);
  expect(lines[1]).toHaveAttribute("aria-controls", screen.getByRole("region").id);
  expect(frame().style.getPropertyValue("--workbench-side")).toBe("256px");
  expect(frame().style.getPropertyValue("--workbench-bottom")).toBe("180px");
});

test("the caller hears of a drag once, when it ends, and the pane follows meanwhile", () => {
  const onSide = vi.fn();
  render(<Workbench onSide={onSide} />);
  const line = screen.getByRole("separator", { name: "Resize Tables" });
  fireEvent.pointerDown(line, { button: 0, clientX: 256, pointerId: 1 });
  fireEvent.pointerMove(line, { clientX: 300, pointerId: 1 });
  fireEvent.pointerMove(line, { clientX: 330, pointerId: 1 });
  expect(frame().style.getPropertyValue("--workbench-side")).toBe("330px");
  expect(onSide).not.toHaveBeenCalled();
  fireEvent.pointerUp(line, { clientX: 330, pointerId: 1 });
  expect(onSide).toHaveBeenCalledExactlyOnceWith(330);
  expect(frame().style.getPropertyValue("--workbench-side")).toBe("330px");
});

test("a press on a line that moves nothing is not a resize", () => {
  const onSide = vi.fn();
  render(<Workbench onSide={onSide} />);
  const line = screen.getByRole("separator", { name: "Resize Tables" });
  fireEvent.pointerDown(line, { button: 0, clientX: 256, pointerId: 1 });
  fireEvent.pointerUp(line, { clientX: 256, pointerId: 1 });
  // Nor is a drag that ends where it began.
  fireEvent.pointerDown(line, { button: 0, clientX: 256, pointerId: 1 });
  fireEvent.pointerMove(line, { clientX: 300, pointerId: 1 });
  expect(frame().style.getPropertyValue("--workbench-side")).toBe("300px");
  fireEvent.pointerMove(line, { clientX: 256, pointerId: 1 });
  fireEvent.pointerUp(line, { clientX: 256, pointerId: 1 });
  expect(onSide).not.toHaveBeenCalled();
  expect(frame().style.getPropertyValue("--workbench-side")).toBe("256px");
  expect(line).not.toHaveAttribute("data-dragging");
});

test("the bottom pane grows upwards", async () => {
  const onBottom = vi.fn();
  render(<Workbench onBottom={onBottom} />);
  const line = screen.getByRole("separator", { name: "Resize Results" });
  line.focus();
  await userEvent.keyboard("{ArrowUp}");
  expect(onBottom).toHaveBeenCalledExactlyOnceWith(196);
  expect(frame().style.getPropertyValue("--workbench-bottom")).toBe("196px");
  fireEvent.pointerDown(line, { button: 0, clientY: 400, pointerId: 1 });
  fireEvent.pointerMove(line, { clientY: 360, pointerId: 1 });
  expect(frame().style.getPropertyValue("--workbench-bottom")).toBe("236px");
  fireEvent.pointerUp(line, { clientY: 360, pointerId: 1 });
  expect(onBottom).toHaveBeenLastCalledWith(236);
});

test("a workbench without a bottom pane has one line", () => {
  render(
    <WorkbenchLayout side={{ content: "x", label: "Objects", size: 288, onSizeChange: () => {} }}>
      main
    </WorkbenchLayout>,
  );
  expect(screen.getAllByRole("separator")).toHaveLength(1);
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

test("a pane header without actions is a heading alone", () => {
  render(<PaneHeader title="Results" />);
  expect(screen.getByRole("heading", { level: 2, name: "Results" })).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
