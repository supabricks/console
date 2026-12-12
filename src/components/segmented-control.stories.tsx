import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { FileCode2Icon, ListOrderedIcon, NetworkIcon } from "lucide-react";
import { SegmentedControl } from "./segmented-control";

const meta: Meta = { title: "Patterns/SegmentedControl" };
export default meta;
type Story = StoryObj;

type View = "graph" | "list" | "file";

function Views({ size }: { size?: "sm" | "default" }) {
  const [view, setView] = useState<View>("graph");
  return (
    <div className="grid gap-3">
      <SegmentedControl
        label="View"
        size={size}
        value={view}
        onValueChange={setView}
        options={[
          { value: "graph", label: "Graph", icon: <NetworkIcon /> },
          { value: "list", label: "Apply order", icon: <ListOrderedIcon /> },
          { value: "file", label: "supabricks.toml", icon: <FileCode2Icon /> },
        ]}
      />
      <output className="text-xs text-muted-foreground">Showing: {view}</output>
    </div>
  );
}

// Which view of one thing.
export const ViewSwitch: Story = {
  render: () => <Views />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("radio", { name: "Apply order" }));
    await expect(canvas.getByText("Showing: list")).toBeVisible();
    // Pressing the chosen one again leaves it chosen.
    await userEvent.click(canvas.getByRole("radio", { name: "Apply order" }));
    await expect(canvas.getByRole("radio", { name: "Apply order" })).toBeChecked();
    await expect(canvas.getByText("Showing: list")).toBeVisible();
  },
};

export const DefaultSize: Story = { render: () => <Views size="default" /> };

type Shown = "open" | "acknowledged" | "resolved";

function Filter() {
  const [shown, setShown] = useState<Shown>("open");
  return (
    <SegmentedControl
      label="Alerts to show"
      value={shown}
      onValueChange={setShown}
      options={[
        { value: "open", label: "Open", count: 3 },
        { value: "acknowledged", label: "Acknowledged", count: 1 },
        { value: "resolved", label: "Resolved", count: 128 },
      ]}
    />
  );
}

// Which part of a list, with how many are in each.
export const FilterWithCounts: Story = { render: () => <Filter /> };

export const OneNotOffered: Story = {
  render: () => (
    <SegmentedControl
      label="Range"
      value="1h"
      onValueChange={() => {}}
      options={[
        { value: "1h", label: "1 hour" },
        { value: "24h", label: "24 hours" },
        { value: "7d", label: "7 days" },
        { value: "30d", label: "30 days", disabled: true },
      ]}
    />
  ),
};

// Where there is no room, the words are cut short before the page is widened.
export const Narrow: Story = {
  render: () => (
    <div className="w-56">
      <Views />
    </div>
  ),
};
