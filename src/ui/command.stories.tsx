import type { Meta, StoryObj } from "@storybook/react-vite";
import { BoxesIcon, DatabaseIcon, GitBranchIcon, SettingsIcon } from "lucide-react";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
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

const meta: Meta<typeof Command> = { title: "Primitives/Command", component: Command };
export default meta;
type Story = StoryObj<typeof Command>;

function Palette() {
  return (
    <Command label="Search">
      <CommandInput placeholder="Search pages, databases, branches" />
      <CommandList>
        <CommandEmpty>Nothing matches that.</CommandEmpty>
        <CommandGroup heading="Project">
          <CommandItem>
            <BoxesIcon />
            Overview
          </CommandItem>
          <CommandItem>
            <SettingsIcon />
            Settings
            <CommandShortcut>G S</CommandShortcut>
          </CommandItem>
          <CommandItem disabled>
            <SettingsIcon />
            Billing
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Databases">
          <CommandItem>
            <DatabaseIcon />
            main
          </CommandItem>
          <CommandItem>
            <GitBranchIcon />
            analytics-warehouse-production-eu-central-replica-for-reporting
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

// In place, as in a popover or a panel.
export const Inline: Story = {
  render: () => (
    <div className="w-96 rounded-xl ring-1 ring-foreground/10">
      <Palette />
    </div>
  ),
};

export const Filtered: Story = {
  render: () => (
    <div className="w-96 rounded-xl ring-1 ring-foreground/10">
      <Palette />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole("combobox"), "main");
    await waitFor(() =>
      expect(within(canvasElement).getAllByRole("option").map((option) => option.textContent)).toEqual([
        "main",
      ]),
    );
  },
};

// With nothing to list, the list is a listbox without options, which the
// accessibility check reports. cmdk fixes the roles of the list and of the
// message, so the rule is left out here; the message is read with the page.
export const NoMatch: Story = {
  parameters: { a11y: { skip: ["aria-required-children"] } },
  render: () => (
    <div className="w-96 rounded-xl ring-1 ring-foreground/10">
      <Palette />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.type(within(canvasElement).getByRole("combobox"), "zzz");
    await within(canvasElement).findByText("Nothing matches that.");
  },
};

// As the console's search: a dialog that a button or a shortcut opens.
function Search() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open search
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search"
        description="Jump to a page, a database or a branch"
      >
        <Palette />
      </CommandDialog>
    </>
  );
}

export const AsDialog: Story = {
  render: () => <Search />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open search" }));
    const dialog = await within(document.body).findByRole("dialog");
    // It fades in: visible once the animation has started.
    await waitFor(() => expect(dialog).toBeVisible());
  },
};
