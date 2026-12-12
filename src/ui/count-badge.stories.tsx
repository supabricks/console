import type { Meta, StoryObj } from "@storybook/react-vite";
import { BellIcon } from "lucide-react";
import { Button } from "./button";
import { CountBadge } from "./count-badge";

const meta: Meta<typeof CountBadge> = { title: "Primitives/CountBadge", component: CountBadge };
export default meta;
type Story = StoryObj<typeof CountBadge>;

export const Counts: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <CountBadge count={1} label="1 alert needs attention" />
      <CountBadge count={12} label="12 alerts need attention" />
      <CountBadge count={99} label="99 alerts need attention" />
      <CountBadge count={240} label="240 alerts need attention" />
      <CountBadge count={1200} max={999} label="1,200 alerts need attention" />
    </div>
  ),
};

// At the end of a navigation item. A count of zero shows nothing.
export const OnANavigationItem: Story = {
  render: () => (
    <ul className="w-56 space-y-1 text-sm">
      <li className="flex items-center gap-2 rounded-md px-2 py-1.5">
        <span>Alerts</span>
        <CountBadge count={3} className="ml-auto" label="3 need attention" />
      </li>
      <li className="flex items-center gap-2 rounded-md px-2 py-1.5">
        <span>Jobs</span>
        <CountBadge count={0} className="ml-auto" />
      </li>
    </ul>
  ),
};

// On the corner of a button. The button's own name says what the count is.
export const OnAButton: Story = {
  render: () => (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="3 alerts need attention"
      className="relative text-muted-foreground"
    >
      <BellIcon />
      <CountBadge count={3} className="absolute -top-0.5 -right-0.5" />
    </Button>
  ),
};
