import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "./popover";

// jsdom lacks what Radix asks of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function Example({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <>
      <Popover {...(onOpenChange ? { onOpenChange } : {})}>
        <PopoverTrigger>Autosuspend</PopoverTrigger>
        <PopoverContent aria-label="Autosuspend">
          <PopoverHeader>
            <PopoverTitle>Autosuspend</PopoverTitle>
            <PopoverDescription>Compute stops after this long.</PopoverDescription>
          </PopoverHeader>
          <input aria-label="Minutes" />
        </PopoverContent>
      </Popover>
      <button>Outside</button>
    </>
  );
}

test("the trigger says whether the popover is open, and opens it as a named dialog", async () => {
  render(<Example />);
  const trigger = screen.getByRole("button", { name: "Autosuspend" });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await userEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  const popover = screen.getByRole("dialog", { name: "Autosuspend" });
  expect(popover).toHaveTextContent("Compute stops after this long.");
  expect(trigger).toHaveAttribute("aria-controls", popover.id);
});

test("focus moves into the popover, and Escape closes it and returns focus", async () => {
  const onOpenChange = vi.fn();
  render(<Example onOpenChange={onOpenChange} />);
  const trigger = screen.getByRole("button", { name: "Autosuspend" });
  await userEvent.click(trigger);
  expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test("a click outside closes it", async () => {
  render(<Example />);
  await userEvent.click(screen.getByRole("button", { name: "Autosuspend" }));
  await userEvent.click(screen.getByRole("button", { name: "Outside" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the rest of the page stays reachable while it is open: a popover is not modal", async () => {
  render(<Example />);
  await userEvent.click(screen.getByRole("button", { name: "Autosuspend" }));
  expect(screen.getByRole("button", { name: "Outside" }).closest("[aria-hidden='true']")).toBeNull();
});

test("opens from the keyboard", async () => {
  render(<Example />);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("dialog", { name: "Autosuspend" })).toBeInTheDocument();
});
