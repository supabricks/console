import type { Meta, StoryObj } from "@storybook/react-vite";
import { Progress } from "./progress";

const meta: Meta<typeof Progress> = {
  title: "Primitives/Progress",
  component: Progress,
  decorators: [
    (Story) => (
      <div className="grid w-72 gap-4">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Progress>;

export const Values: Story = {
  render: () => (
    <>
      {[0, 8, 50, 92, 100].map((value) => (
        <Progress key={value} aria-label={`Storage used, ${value} percent`} value={value} />
      ))}
    </>
  ),
};

// Without a value the amount is not known.
export const Indeterminate: Story = {
  render: () => <Progress aria-label="Restoring" value={null} />,
};

export const Thicker: Story = {
  render: () => <Progress aria-label="CPU" value={64} className="h-1.5" />,
};
