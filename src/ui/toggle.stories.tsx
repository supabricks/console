import type { Meta, StoryObj } from "@storybook/react-vite";
import { BoldIcon, PinIcon } from "lucide-react";
import { Toggle } from "./toggle";

const meta: Meta<typeof Toggle> = { title: "Primitives/Toggle", component: Toggle };
export default meta;
type Story = StoryObj<typeof Toggle>;

export const States: Story = {
  render: () => (
    <div className="grid gap-3">
      {(["default", "outline"] as const).map((variant) => (
        <div key={variant} className="flex items-center gap-3">
          <Toggle variant={variant}>Off</Toggle>
          <Toggle variant={variant} defaultPressed>
            On
          </Toggle>
          <Toggle variant={variant} disabled>
            Off, disabled
          </Toggle>
          <Toggle variant={variant} defaultPressed disabled>
            On, disabled
          </Toggle>
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      {(["sm", "default", "lg"] as const).map((size) => (
        <Toggle key={size} size={size} variant="outline" defaultPressed={size === "default"}>
          <PinIcon data-icon="inline-start" />
          Pin
        </Toggle>
      ))}
    </div>
  ),
};

// With an icon alone the name comes from aria-label.
export const IconOnly: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Toggle aria-label="Bold">
        <BoldIcon />
      </Toggle>
      <Toggle aria-label="Bold" defaultPressed>
        <BoldIcon />
      </Toggle>
    </div>
  ),
};
