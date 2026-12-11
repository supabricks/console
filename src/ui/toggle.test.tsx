import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Toggle } from "./toggle";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

test("a toggle is a button that says whether it is pressed", async () => {
  const onPressedChange = vi.fn();
  render(<Toggle onPressedChange={onPressedChange}>Pin</Toggle>);
  const toggle = screen.getByRole("button", { name: "Pin" });
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(onPressedChange).toHaveBeenCalledWith(true);
});

test("a toggle is pressed from the keyboard with Space and Enter", async () => {
  render(<Toggle aria-label="Bold" />);
  await userEvent.tab();
  const toggle = screen.getByRole("button", { name: "Bold" });
  expect(toggle).toHaveFocus();
  await userEvent.keyboard(" ");
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("{Enter}");
  expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("a disabled toggle does not change", async () => {
  const onPressedChange = vi.fn();
  render(
    <Toggle disabled onPressedChange={onPressedChange}>
      Pin
    </Toggle>,
  );
  await userEvent.click(screen.getByRole("button"));
  expect(onPressedChange).not.toHaveBeenCalled();
});

function Ranges(props: { onValueChange?: (value: string) => void }) {
  return (
    <ToggleGroup type="single" defaultValue="24h" aria-label="Time range" variant="outline" size="sm" {...props}>
      <ToggleGroupItem value="1h">1h</ToggleGroupItem>
      <ToggleGroupItem value="24h">24h</ToggleGroupItem>
      <ToggleGroupItem value="7d" disabled>
        7d
      </ToggleGroupItem>
      <ToggleGroupItem value="30d">30d</ToggleGroupItem>
    </ToggleGroup>
  );
}

test("a group with one choice is a named radio group", () => {
  render(<Ranges />);
  expect(screen.getByRole("radiogroup", { name: "Time range" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "24h" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "1h" })).not.toBeChecked();
});

test("a click chooses, and a second click on the choice clears it", async () => {
  const onValueChange = vi.fn();
  render(<Ranges onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole("radio", { name: "30d" }));
  expect(onValueChange).toHaveBeenLastCalledWith("30d");
  await userEvent.click(screen.getByRole("radio", { name: "30d" }));
  expect(onValueChange).toHaveBeenLastCalledWith("");
});

test("the group is one Tab stop and the arrow keys move past a disabled item", async () => {
  render(
    <>
      <Ranges />
      <button>After</button>
    </>,
  );
  await userEvent.tab();
  expect(screen.getByRole("radio", { name: "24h" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "30d" })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
});

test("the items take the group's variant and size", () => {
  render(<Ranges />);
  const item = screen.getByRole("radio", { name: "1h" });
  expect(item).toHaveAttribute("data-variant", "outline");
  expect(item).toHaveAttribute("data-size", "sm");
});

test("a vertical group moves with the up and down arrows", async () => {
  render(
    <ToggleGroup type="single" defaultValue="left" orientation="vertical" aria-label="Alignment">
      <ToggleGroupItem value="left">Left</ToggleGroupItem>
      <ToggleGroupItem value="right">Right</ToggleGroupItem>
    </ToggleGroup>,
  );
  expect(screen.getByRole("radiogroup")).toHaveAttribute("data-orientation", "vertical");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("radio", { name: "Right" })).toHaveFocus();
  // The other axis does nothing.
  await userEvent.keyboard("{ArrowLeft}");
  expect(screen.getByRole("radio", { name: "Right" })).toHaveFocus();
});

test("a group with several choices is a named toolbar of pressed buttons", async () => {
  const onValueChange = vi.fn();
  render(
    <ToggleGroup type="multiple" defaultValue={["select"]} aria-label="Privileges" onValueChange={onValueChange}>
      <ToggleGroupItem value="select">select</ToggleGroupItem>
      <ToggleGroupItem value="insert">insert</ToggleGroupItem>
    </ToggleGroup>,
  );
  expect(screen.getByRole("toolbar", { name: "Privileges" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "select" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "insert" }));
  expect(onValueChange).toHaveBeenCalledWith(["select", "insert"]);
});
