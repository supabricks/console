import type { Meta, StoryObj } from "@storybook/react-vite";
import { Slider } from "./slider";

const meta: Meta<typeof Slider> = {
  title: "Primitives/Slider",
  component: Slider,
  decorators: [
    (Story) => (
      <div className="w-72 py-3">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Slider>;

export const OneValue: Story = { args: { "aria-label": "Restore point", defaultValue: [40] } };

export const AtTheEnds: Story = {
  render: () => (
    <div className="grid gap-6">
      <Slider aria-label="At the start" defaultValue={[0]} />
      <Slider aria-label="At the end" defaultValue={[100]} />
    </div>
  ),
};

export const Range: Story = {
  args: { thumbLabels: ["Smallest compute size", "Largest compute size"], defaultValue: [25, 75] },
};

export const Disabled: Story = {
  args: { "aria-label": "Restore point", defaultValue: [40], disabled: true },
};

export const Vertical: Story = {
  args: { "aria-label": "Restore point", defaultValue: [40], orientation: "vertical" },
  decorators: [
    (Story) => (
      <div className="h-48">
        <Story />
      </div>
    ),
  ],
};
