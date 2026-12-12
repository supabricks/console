import type { Meta, StoryObj } from "@storybook/react-vite";
import { TooltipProvider } from "@/ui/tooltip";
import { Pager } from "./pager";

const meta: Meta<typeof Pager> = {
  title: "Patterns/Pager",
  component: Pager,
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Pager>;

const go = () => {};

export const Middle: Story = {
  args: { from: 101, to: 150, total: 1204, onPrevious: go, onNext: go },
};

// On the first page there is no way back.
export const FirstPage: Story = { args: { from: 1, to: 50, total: 1204, onNext: go } };

export const LastPage: Story = { args: { from: 1201, to: 1204, total: 1204, onPrevious: go } };

// A table's row count is an estimate until it is counted.
export const ApproximateTotal: Story = {
  args: { from: 1, to: 50, total: 12_400, approximate: true, onNext: go },
};

// A list read with a cursor has no total.
export const NoTotal: Story = {
  args: { noun: "Entries", from: 51, to: 100, onPrevious: go, onNext: go },
};

export const Nothing: Story = { args: { from: 1, to: 0 } };
