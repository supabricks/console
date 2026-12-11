import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox } from "./checkbox";
import { Input } from "./input";
import { Label } from "./label";

const meta: Meta<typeof Label> = { title: "Primitives/Label", component: Label };
export default meta;
type Story = StoryObj<typeof Label>;

export const ForAField: Story = {
  render: () => (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor="name">Branch name</Label>
      <Input id="name" defaultValue="preview-checkout" />
    </div>
  ),
};

export const BesideAControl: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <Checkbox id="protect" defaultChecked />
      <Label htmlFor="protect">Protect this branch</Label>
    </div>
  ),
};

// The label of a disabled control is dimmed with it.
export const Disabled: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <Checkbox id="locked" disabled />
      <Label htmlFor="locked">Protect this branch</Label>
    </div>
  ),
};
