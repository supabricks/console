import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { PlayIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/ui/dropdown-menu";
import { TooltipProvider } from "@/ui/tooltip";
import { RowActions } from "./row-actions";

const meta: Meta<typeof RowActions> = {
  title: "Patterns/RowActions",
  component: RowActions,
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="flex h-44 w-72 items-start justify-end">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof RowActions>;

const items = (
  <>
    <DropdownMenuItem>Pause</DropdownMenuItem>
    <DropdownMenuItem>Settings</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem variant="destructive">Delete…</DropdownMenuItem>
  </>
);

export const MenuOnly: Story = {
  args: { label: "Actions for nightly-rollup", children: items },
};

// One action is worth a button of its own; the rest are in the menu.
export const WithAButton: Story = {
  args: {
    label: "Actions for nightly-rollup",
    primary: (
      <Button variant="ghost" size="sm">
        <PlayIcon /> Run now
      </Button>
    ),
    children: items,
  },
};

// The open menu covers the rest of the page for assistive technology and
// keeps focus inside itself, as every menu does: see DropdownMenu's stories.
export const MenuOpen: Story = {
  args: { label: "Actions for nightly-rollup", children: items },
  parameters: { a11y: { skip: ["aria-hidden-focus"] } },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Actions for nightly-rollup" }),
    );
    const menu = within(document.body).getByRole("menu");
    await expect(within(menu).getAllByRole("menuitem")).toHaveLength(3);
  },
};
