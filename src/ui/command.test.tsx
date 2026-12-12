import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeAll, expect, test, vi } from "vitest";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./command";

// jsdom lacks what cmdk and Radix ask of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

function Palette({ onSelect }: { onSelect?: (value: string) => void }) {
  return (
    <Command label="Search">
      <CommandInput placeholder="Search pages" />
      <CommandList>
        <CommandEmpty>Nothing matches that.</CommandEmpty>
        <CommandGroup heading="Project">
          <CommandItem onSelect={() => onSelect?.("overview")}>Overview</CommandItem>
          <CommandItem onSelect={() => onSelect?.("settings")}>
            Settings
            <CommandShortcut>G S</CommandShortcut>
          </CommandItem>
          <CommandItem disabled onSelect={() => onSelect?.("billing")}>
            Billing
          </CommandItem>
        </CommandGroup>
        <CommandSeparator data-testid="separator" />
        <CommandGroup heading="Databases">
          <CommandItem onSelect={() => onSelect?.("main")}>main</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

const names = () => screen.getAllByRole("option").map((option) => option.textContent);

test("it is a search field that controls a list of options in named groups", () => {
  render(<Palette />);
  const input = screen.getByRole("combobox", { name: "Search" });
  const list = screen.getByRole("listbox");
  expect(input).toHaveAttribute("aria-controls", list.id);
  expect(input).toHaveAttribute("aria-expanded", "true");
  expect(names()).toEqual(["Overview", "SettingsG S", "Billing", "main"]);
  const group = screen.getByRole("group", { name: "Project" });
  expect(within(group).getAllByRole("option")).toHaveLength(3);
  expect(screen.getByRole("option", { name: "Billing" })).toHaveAttribute("aria-disabled", "true");
});

test("typing narrows the list, and says so when nothing matches", async () => {
  render(<Palette />);
  const input = screen.getByRole("combobox");
  await userEvent.type(input, "main");
  expect(names()).toEqual(["main"]);
  expect(screen.queryByText("Nothing matches that.")).not.toBeInTheDocument();
  await userEvent.clear(input);
  await userEvent.type(input, "zzz");
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  expect(screen.getByText("Nothing matches that.")).toBeInTheDocument();
});

test("the arrow keys move through the options, past a disabled one, and Enter chooses", async () => {
  const onSelect = vi.fn();
  render(<Palette onSelect={onSelect} />);
  const input = screen.getByRole("combobox");
  input.focus();
  const active = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
  // The first option is highlighted from the start, and the field says so.
  await waitFor(() => expect(active()).toHaveTextContent("Overview"));
  await userEvent.keyboard("{ArrowDown}");
  expect(active()).toHaveTextContent("Settings");
  expect(active()).toHaveAttribute("aria-selected", "true");
  // Billing is disabled.
  await userEvent.keyboard("{ArrowDown}");
  expect(active()).toHaveTextContent("main");
  await userEvent.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("main");
  // Focus stays in the field throughout.
  expect(input).toHaveFocus();
});

test("the field names the option a search leaves highlighted", async () => {
  const onSelect = vi.fn();
  render(<Palette onSelect={onSelect} />);
  const input = screen.getByRole("combobox");
  const active = () => document.getElementById(input.getAttribute("aria-activedescendant") ?? "");
  await userEvent.type(input, "sett");
  await waitFor(() => expect(active()).toHaveTextContent("Settings"));
  expect(active()).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("settings");
  // With nothing listed there is nothing to name.
  await userEvent.clear(input);
  await userEvent.type(input, "zzz");
  await waitFor(() => expect(input).not.toHaveAttribute("aria-activedescendant"));
});

test("a click chooses an option, but not a disabled one", async () => {
  const onSelect = vi.fn();
  render(<Palette onSelect={onSelect} />);
  await userEvent.click(screen.getByRole("option", { name: "Billing" }));
  expect(onSelect).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("option", { name: "Overview" }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("overview");
});

test("the separator is decoration, and goes while a search narrows the list", async () => {
  render(<Palette />);
  // A listbox may not contain a separator, so it has no role.
  expect(screen.queryByRole("separator")).not.toBeInTheDocument();
  expect(screen.getByTestId("separator")).toHaveAttribute("role", "none");
  await userEvent.type(screen.getByRole("combobox"), "main");
  expect(screen.queryByTestId("separator")).not.toBeInTheDocument();
});

function Search() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open search</button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Jump to a page">
        <Palette />
      </CommandDialog>
    </>
  );
}

test("as a dialog it is named and described, starts in the field, and Escape closes it", async () => {
  render(<Search />);
  const opener = screen.getByRole("button", { name: "Open search" });
  // Closed, it leaves nothing in the page: no hidden title to be read.
  expect(screen.queryByText("Jump to a page")).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Search" })).not.toBeInTheDocument();
  await userEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Search" });
  expect(dialog).toHaveAccessibleDescription("Jump to a page");
  expect(within(dialog).getByRole("combobox")).toHaveFocus();
  // There is no close button unless asked for.
  expect(within(dialog).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});
