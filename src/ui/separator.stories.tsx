import type { Meta, StoryObj } from "@storybook/react-vite";
import { Separator } from "./separator";

const meta: Meta<typeof Separator> = { title: "Primitives/Separator", component: Separator };
export default meta;
type Story = StoryObj<typeof Separator>;

export const Horizontal: Story = {
  render: () => (
    <div className="w-64">
      <p>Branches</p>
      <Separator className="my-3" />
      <p>Roles</p>
    </div>
  ),
};

export const Vertical: Story = {
  render: () => (
    <div className="flex h-5 items-center gap-3">
      <span>main</span>
      <Separator orientation="vertical" />
      <span>eu-central</span>
      <Separator orientation="vertical" />
      <span>PostgreSQL 17</span>
    </div>
  ),
};
