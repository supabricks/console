import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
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
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const meta: Meta<typeof DropdownMenu> = {
  title: "Primitives/DropdownMenu",
  component: DropdownMenu,
  decorators: [
    (Story) => (
      <div className="min-h-72">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof DropdownMenu>;

// Opens the menu, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  const menu = await within(document.body).findByRole("menu");
  // It fades in: visible once the animation has started.
  await waitFor(() => expect(menu).toBeVisible());
};

// While the menu is open Radix hides the rest of the page from assistive
// technology and keeps focus inside the menu, so the trigger cannot be
// reached. The accessibility check sees a focusable trigger inside a hidden
// region and, unlike for a dialog, does not recognise the open menu as the
// reason. src/ui/dropdown-menu.test.tsx checks where focus goes.
const openMenu = { a11y: { skip: ["aria-hidden-focus"] } };

function Trigger() {
  return (
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="icon" aria-label="Actions for the branch main">
        <MoreHorizontalIcon />
      </Button>
    </DropdownMenuTrigger>
  );
}

export const Actions: Story = {
  render: () => (
    <DropdownMenu>
      <Trigger />
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Branch main</DropdownMenuLabel>
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <PencilIcon />
            Rename
            <DropdownMenuShortcut>F2</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem>
            <CopyIcon />
            Copy the connection string
          </DropdownMenuItem>
          <DropdownMenuItem disabled>Reset from parent</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2Icon />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: open,
  parameters: openMenu,
};

export const Choices: Story = {
  render: () => (
    <DropdownMenu>
      <Trigger />
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuLabel>Columns</DropdownMenuLabel>
        <DropdownMenuCheckboxItem checked>Size</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={false}>Created</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked disabled>
          Name
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuRadioGroup value="name">
          <DropdownMenuRadioItem value="name">Name</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="size">Size</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: open,
  parameters: openMenu,
};

export const Inset: Story = {
  render: () => (
    <DropdownMenu>
      <Trigger />
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuLabel inset>Branch main</DropdownMenuLabel>
        <DropdownMenuItem inset>Rename</DropdownMenuItem>
        <DropdownMenuItem>
          <CopyIcon />
          Copy
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger inset>Move to</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Project checkout</DropdownMenuItem>
            <DropdownMenuItem>Project billing</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: open,
  parameters: openMenu,
};

// A submenu opens beside its item.
export const Submenu: Story = {
  render: () => (
    <DropdownMenu>
      <Trigger />
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuItem>Rename</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Project checkout</DropdownMenuItem>
            <DropdownMenuItem>Project billing</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async (context) => {
    await open(context);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}");
    const item = await within(document.body).findByRole("menuitem", { name: "Project checkout" });
    await waitFor(() => expect(item).toBeVisible());
  },
  parameters: openMenu,
};

export const LongItems: Story = {
  render: () => (
    <DropdownMenu>
      <Trigger />
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem>
          <span className="truncate">analytics-warehouse-production-eu-central-replica</span>
        </DropdownMenuItem>
        <DropdownMenuItem>main</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: open,
  parameters: openMenu,
};
