import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Checkbox } from "./checkbox";
import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import { Switch } from "./switch";

test("a checkbox is named by its label and toggles on a click on either", async () => {
  const onCheckedChange = vi.fn();
  render(
    <>
      <Checkbox id="protect" onCheckedChange={onCheckedChange} />
      <Label htmlFor="protect">Protect this branch</Label>
    </>,
  );
  const box = screen.getByRole("checkbox", { name: "Protect this branch" });
  expect(box).not.toBeChecked();
  await userEvent.click(box);
  expect(box).toBeChecked();
  await userEvent.click(screen.getByText("Protect this branch"));
  expect(box).not.toBeChecked();
  expect(onCheckedChange.mock.calls).toEqual([[true], [false]]);
});

test("a checkbox is reached with Tab and toggled with Space", async () => {
  render(<Checkbox aria-label="Select all rows" />);
  await userEvent.tab();
  const box = screen.getByRole("checkbox", { name: "Select all rows" });
  expect(box).toHaveFocus();
  await userEvent.keyboard(" ");
  expect(box).toBeChecked();
});

test("a disabled checkbox does not toggle", async () => {
  const onCheckedChange = vi.fn();
  render(<Checkbox aria-label="Select all rows" disabled onCheckedChange={onCheckedChange} />);
  await userEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(onCheckedChange).not.toHaveBeenCalled();
});

test("a controlled checkbox shows the value it is given", () => {
  const view = render(<Checkbox aria-label="Select all rows" checked={false} />);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  view.rerender(<Checkbox aria-label="Select all rows" checked />);
  expect(screen.getByRole("checkbox")).toBeChecked();
});

test("a switch has the role switch, is named by its label and toggles", async () => {
  const onCheckedChange = vi.fn();
  render(
    <>
      <Switch id="pooled" onCheckedChange={onCheckedChange} />
      <Label htmlFor="pooled">Pooled connection</Label>
    </>,
  );
  const toggle = screen.getByRole("switch", { name: "Pooled connection" });
  expect(toggle).not.toBeChecked();
  await userEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(onCheckedChange).toHaveBeenCalledWith(true);
});

test("a switch is toggled from the keyboard with Space and with Enter", async () => {
  render(<Switch aria-label="Pooled connection" />);
  await userEvent.tab();
  const toggle = screen.getByRole("switch");
  expect(toggle).toHaveFocus();
  await userEvent.keyboard(" ");
  expect(toggle).toBeChecked();
  await userEvent.keyboard("{Enter}");
  expect(toggle).not.toBeChecked();
});

test("a disabled switch does not toggle, and records its size", async () => {
  render(<Switch aria-label="Pooled connection" disabled size="sm" />);
  const toggle = screen.getByRole("switch");
  await userEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(toggle).toHaveAttribute("data-size", "sm");
});

function Modes(props: React.ComponentProps<typeof RadioGroup>) {
  return (
    <RadioGroup aria-label="Sync mode" {...props}>
      {["snapshot", "incremental", "continuous"].map((mode) => (
        <div key={mode}>
          <RadioGroupItem id={mode} value={mode} disabled={mode === "incremental"} />
          <Label htmlFor={mode}>{mode}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}

test("a radio group is named, and each radio is named by its label", () => {
  render(<Modes defaultValue="snapshot" />);
  expect(screen.getByRole("radiogroup", { name: "Sync mode" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "snapshot" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "continuous" })).not.toBeChecked();
});

test("a click chooses a radio and reports its value", async () => {
  const onValueChange = vi.fn();
  render(<Modes onValueChange={onValueChange} />);
  await userEvent.click(screen.getByText("continuous"));
  expect(screen.getByRole("radio", { name: "continuous" })).toBeChecked();
  expect(onValueChange).toHaveBeenCalledWith("continuous");
});

test("the group is one Tab stop, and the arrow keys move the choice past a disabled radio", async () => {
  const onValueChange = vi.fn();
  render(
    <>
      <Modes defaultValue="snapshot" onValueChange={onValueChange} />
      <button>After</button>
    </>,
  );
  await userEvent.tab();
  expect(screen.getByRole("radio", { name: "snapshot" })).toHaveFocus();
  // Radix chooses the radio that an arrow key moves focus to, while the key
  // is down.
  await userEvent.keyboard("{ArrowDown>}");
  expect(screen.getByRole("radio", { name: "continuous" })).toHaveFocus();
  expect(onValueChange).toHaveBeenCalledWith("continuous");
  await userEvent.keyboard("{/ArrowDown}");
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
});

test("a disabled radio cannot be chosen", async () => {
  const onValueChange = vi.fn();
  render(<Modes onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole("radio", { name: "incremental" }));
  expect(onValueChange).not.toHaveBeenCalled();
});
