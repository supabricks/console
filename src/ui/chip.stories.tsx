import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chip } from "./chip";

const meta: Meta<typeof Chip> = { title: "Primitives/Chip", component: Chip };
export default meta;
type Story = StoryObj<typeof Chip>;

export const Outline: Story = { args: { children: "default" } };

export const Filled: Story = { args: { variant: "filled", children: "in use" } };

export const Name: Story = { args: { variant: "name", children: "data-engineers" } };

// Beside the name it marks, as in a list of branches.
export const BesideAName: Story = {
  render: () => (
    <ul className="w-80 space-y-2 text-sm">
      <li className="flex items-center gap-2">
        <span className="min-w-0 truncate font-mono text-[12.5px] font-medium">main</span>
        <Chip>default</Chip>
        <Chip variant="filled">in use</Chip>
      </li>
      <li className="flex items-center gap-2">
        <span className="min-w-0 truncate font-mono text-[12.5px] font-medium">
          preview-checkout-with-a-very-long-branch-name-that-is-cut
        </span>
        <Chip>latest</Chip>
      </li>
    </ul>
  ),
};

// Several names, wrapping, as the groups of a person.
export const SeveralNames: Story = {
  render: () => (
    <span className="flex w-64 flex-wrap gap-1">
      <Chip variant="name">data-engineers</Chip>
      <Chip variant="name">analytics</Chip>
      <Chip variant="name">platform-on-call</Chip>
      <Chip variant="name">billing-readers</Chip>
    </span>
  ),
};
