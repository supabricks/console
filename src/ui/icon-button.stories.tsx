import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyIcon, PlayIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { expect, waitFor, within } from "storybook/test";
import { IconButton } from "./icon-button";
import { TooltipProvider } from "./tooltip";

const meta: Meta<typeof IconButton> = {
  title: "Primitives/IconButton",
  component: IconButton,
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="flex min-h-24 items-center justify-center gap-2">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof IconButton>;

export const Default: Story = {
  render: () => (
    <IconButton label="Copy the connection string">
      <CopyIcon />
    </IconButton>
  ),
};

// With the keyboard's focus on it, its name shows as a tooltip.
export const WithItsTooltip: Story = {
  render: () => (
    <IconButton label="Copy the connection string">
      <CopyIcon />
    </IconButton>
  ),
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole("button", { name: "Copy the connection string" }).focus();
    const tooltip = await within(document.body).findByRole("tooltip");
    // It fades in: visible once the animation has started.
    await waitFor(() => expect(tooltip).toBeVisible());
  },
};

export const Sizes: Story = {
  render: () => (
    <>
      <IconButton label="Run, extra small" size="icon-xs">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run, small" size="icon-sm">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run, default" size="icon">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run, large" size="icon-lg">
        <PlayIcon />
      </IconButton>
    </>
  ),
};

export const Variants: Story = {
  render: () => (
    <>
      <IconButton label="Run the cell">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run the cell" variant="outline">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run the cell" variant="secondary">
        <PlayIcon />
      </IconButton>
      <IconButton label="Run the cell" variant="default">
        <PlayIcon />
      </IconButton>
      <IconButton label="Delete the cell" variant="destructive">
        <Trash2Icon />
      </IconButton>
    </>
  ),
};

// A toolbar, as above a notebook cell. One of its buttons is disabled.
export const InAToolbar: Story = {
  render: () => (
    <div role="toolbar" aria-label="Cell" className="flex items-center gap-0.5 rounded-lg border p-0.5">
      <IconButton label="Run the cell">
        <PlayIcon />
      </IconButton>
      <IconButton label="Stop the cell" disabled>
        <SquareIcon />
      </IconButton>
      <IconButton label="Copy the cell">
        <CopyIcon />
      </IconButton>
      <IconButton label="Delete the cell">
        <Trash2Icon />
      </IconButton>
    </div>
  ),
};
