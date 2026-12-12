import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./select";

// jsdom lacks what Radix Select asks of a browser.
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

function Regions(props: React.ComponentProps<typeof Select>) {
  return (
    <Select {...props}>
      <SelectTrigger aria-label="Region">
        <SelectValue placeholder="Choose a region" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Europe</SelectLabel>
          <SelectItem value="fra">Frankfurt</SelectItem>
          <SelectItem value="dub">Dublin</SelectItem>
          <SelectItem value="par" disabled>
            Paris
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

test("is a combobox with a name that shows its placeholder, then its value", () => {
  const view = render(<Regions />);
  const trigger = screen.getByRole("combobox", { name: "Region" });
  expect(trigger).toHaveTextContent("Choose a region");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  view.unmount();
  render(<Regions defaultValue="dub" />);
  expect(screen.getByRole("combobox", { name: "Region" })).toHaveTextContent("Dublin");
});

test("opens a listbox of options, with the group named by its label", async () => {
  render(<Regions defaultValue="dub" />);
  await userEvent.click(screen.getByRole("combobox"));
  const list = screen.getByRole("listbox");
  expect(within(list).getAllByRole("option").map((option) => option.textContent)).toEqual([
    "Frankfurt",
    "Dublin",
    "Paris",
  ]);
  expect(within(list).getByRole("group", { name: "Europe" })).toBeInTheDocument();
  expect(within(list).getByRole("option", { name: "Dublin" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("choosing an option reports it, shows it and returns focus to the trigger", async () => {
  const onValueChange = vi.fn();
  render(<Regions onValueChange={onValueChange} />);
  const trigger = screen.getByRole("combobox");
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole("option", { name: "Frankfurt" }));
  expect(onValueChange).toHaveBeenCalledWith("fra");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(trigger).toHaveTextContent("Frankfurt");
  expect(trigger).toHaveFocus();
});

test("works from the keyboard: open, move, choose", async () => {
  const onValueChange = vi.fn();
  render(<Regions defaultValue="fra" onValueChange={onValueChange} />);
  await userEvent.tab();
  expect(screen.getByRole("combobox")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("option", { name: "Frankfurt" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { name: "Dublin" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onValueChange).toHaveBeenCalledWith("dub");
});

test("a disabled option is skipped by the keyboard and cannot be chosen", async () => {
  const onValueChange = vi.fn();
  render(<Regions defaultValue="dub" onValueChange={onValueChange} />);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { name: "Dublin" })).toHaveFocus();
  expect(screen.getByRole("option", { name: "Paris" })).toHaveAttribute("aria-disabled", "true");
  await userEvent.keyboard("{Escape}");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("Escape closes the list without a change", async () => {
  const onValueChange = vi.fn();
  render(<Regions defaultValue="dub" onValueChange={onValueChange} />);
  const trigger = screen.getByRole("combobox");
  await userEvent.click(trigger);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(trigger).toHaveTextContent("Dublin");
  expect(onValueChange).not.toHaveBeenCalled();
});

test("a disabled select does not open", async () => {
  render(<Regions disabled />);
  const trigger = screen.getByRole("combobox");
  expect(trigger).toBeDisabled();
  await userEvent.click(trigger);
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("records its size for its styles", () => {
  render(
    <Select>
      <SelectTrigger aria-label="Region" size="sm">
        <SelectValue />
      </SelectTrigger>
    </Select>,
  );
  expect(screen.getByRole("combobox")).toHaveAttribute("data-size", "sm");
});
