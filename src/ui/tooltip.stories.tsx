import type { Meta, StoryObj } from "@storybook/react-vite";
import { CopyIcon } from "lucide-react";
import { Button } from "./button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

const meta: Meta<typeof Tooltip> = {
  title: "Primitives/Tooltip",
  component: Tooltip,
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="flex min-h-40 items-center justify-center gap-24 p-16">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Tooltip>;

// Open from the start, so that the screenshot and the checks see it.
export const Open: Story = {
  render: () => (
    <Tooltip defaultOpen>
      <TooltipTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Copy the connection string">
          <CopyIcon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Copy the connection string</TooltipContent>
    </Tooltip>
  ),
};

export const Sides: Story = {
  render: () => (
    <>
      {(["top", "right", "bottom", "left"] as const).map((side) => (
        <Tooltip key={side} defaultOpen>
          <TooltipTrigger asChild>
            <Button variant="outline">{side}</Button>
          </TooltipTrigger>
          <TooltipContent side={side}>On the {side}</TooltipContent>
        </Tooltip>
      ))}
    </>
  ),
};

// Long text wraps at the tooltip's widest.
export const LongText: Story = {
  render: () => (
    <Tooltip defaultOpen>
      <TooltipTrigger asChild>
        <Button variant="outline">Restore</Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Restoring replaces the branch with its state at the chosen moment and keeps the present
        state as a new branch for seven days.
      </TooltipContent>
    </Tooltip>
  ),
};
