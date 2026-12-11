import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

// jsdom lacks what Radix asks of a browser.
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

interface Handlers {
  onRename?: () => void;
  onDelete?: () => void;
  onReset?: () => void;
}

function Actions({ onRename, onDelete, onReset }: Handlers) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Branch main</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
          <DropdownMenuItem disabled onSelect={onReset}>
            Reset
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

test("the trigger says it opens a menu, and opens it", async () => {
  render(<Actions />);
  const trigger = screen.getByRole("button", { name: "Actions" });
  expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menu = screen.getByRole("menu");
  expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
    "Rename",
    "Reset",
    "Delete",
  ]);
  expect(within(menu).getByRole("separator")).toBeInTheDocument();
});

test("choosing an item runs it, closes the menu and returns focus to the trigger", async () => {
  const onRename = vi.fn();
  render(<Actions onRename={onRename} />);
  const trigger = screen.getByRole("button", { name: "Actions" });
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
  expect(onRename).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(trigger).toHaveFocus();
});

test("works from the keyboard: open, move past a disabled item, choose", async () => {
  const onDelete = vi.fn();
  const onReset = vi.fn();
  render(<Actions onDelete={onDelete} onReset={onReset} />);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(onReset).not.toHaveBeenCalled();
});

test("a disabled item says so and cannot be chosen", async () => {
  const onReset = vi.fn();
  render(<Actions onReset={onReset} />);
  await userEvent.click(screen.getByRole("button", { name: "Actions" }));
  const reset = screen.getByRole("menuitem", { name: "Reset" });
  expect(reset).toHaveAttribute("aria-disabled", "true");
  await userEvent.click(reset);
  expect(onReset).not.toHaveBeenCalled();
});

test("Escape closes the menu without running anything", async () => {
  const onRename = vi.fn();
  render(<Actions onRename={onRename} />);
  const trigger = screen.getByRole("button", { name: "Actions" });
  await userEvent.click(trigger);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(onRename).not.toHaveBeenCalled();
});

test("typing a letter moves to the item that starts with it", async () => {
  render(<Actions />);
  await userEvent.click(screen.getByRole("button", { name: "Actions" }));
  await userEvent.keyboard("d");
  expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
});

test("a destructive item is marked for its styles", async () => {
  render(<Actions />);
  await userEvent.click(screen.getByRole("button", { name: "Actions" }));
  expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveAttribute("data-variant", "destructive");
});

test("checkbox and radio items report their state and their changes", async () => {
  const onCheckedChange = vi.fn();
  const onValueChange = vi.fn();
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>View</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuCheckboxItem checked onCheckedChange={onCheckedChange}>
          Size
        </DropdownMenuCheckboxItem>
        <DropdownMenuRadioGroup value="name" onValueChange={onValueChange}>
          <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="size">By size</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
  await userEvent.click(screen.getByRole("button", { name: "View" }));
  expect(screen.getByRole("menuitemcheckbox", { name: "Size" })).toBeChecked();
  expect(screen.getByRole("menuitemradio", { name: "Name" })).toBeChecked();
  expect(screen.getByRole("menuitemradio", { name: "By size" })).not.toBeChecked();
  await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "Size" }));
  expect(onCheckedChange).toHaveBeenCalledWith(false);
  await userEvent.click(screen.getByRole("button", { name: "View" }));
  await userEvent.click(screen.getByRole("menuitemradio", { name: "By size" }));
  expect(onValueChange).toHaveBeenCalledWith("size");
});

test("a submenu opens with the right arrow and closes with the left", async () => {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Project checkout</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
  );
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  const sub = screen.getByRole("menuitem", { name: "Move to" });
  expect(sub).toHaveFocus();
  expect(sub).toHaveAttribute("aria-haspopup", "menu");
  await userEvent.keyboard("{ArrowRight}");
  expect(await screen.findByRole("menuitem", { name: "Project checkout" })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  expect(screen.queryByRole("menuitem", { name: "Project checkout" })).toBeNull();
  expect(sub).toHaveFocus();
});
