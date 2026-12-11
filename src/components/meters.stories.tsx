import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { TooltipProvider } from "@/ui/tooltip";
import { Meter } from "./meter";
import { SlotMeter } from "./slot-meter";
import { StackedBar } from "./stacked-bar";

const meta: Meta = {
  title: "Patterns/Meters",
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="grid max-w-md gap-6">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

const gb = (value: number) => `${value.toFixed(1)} GB`;

// How much of something limited is used.
export const MeterUnderItsMark: Story = {
  render: () => (
    <>
      <Meter label="Storage" value={18.2} max={200} valueText="18.2 GB of 200 GB" />
      <Meter
        label="Sync budget"
        value={41}
        max={64}
        valueText="41 MiB of 64 MiB"
        color="var(--olap)"
        threshold={{ at: 51.2, label: "Pressure begins at 51 MiB" }}
      />
      <Meter label="Connections" value={0} max={100} valueText="None of 100" />
    </>
  ),
};

// At or past the mark the bar changes colour, and a sign says so too.
export const MeterPastItsMark: Story = {
  render: () => (
    <Meter
      label="Sync budget"
      value={58}
      max={64}
      valueText="58 MiB of 64 MiB"
      color="var(--olap)"
      threshold={{ at: 51.2, label: "Pressure begins at 51 MiB" }}
    />
  ),
};

// Beside a figure that already says the measure, the bar goes alone.
export const MeterWithoutItsLabel: Story = {
  render: () => (
    <div>
      <div className="text-[0.8125rem] text-muted-foreground">Memory</div>
      <div className="mt-1 mb-2.5 text-2xl leading-none font-semibold">5.1 GB</div>
      <Meter hideLabel label="Memory" value={5.1} max={8} valueText="5.1 GB of 8 GB" />
    </div>
  ),
};

// Capacity in whole units.
export const Slots: Story = {
  render: () => (
    <>
      <SlotMeter label="Capacity" used={3} total={4} color="var(--olap)" />
      <SlotMeter label="Seats" used={0} total={8} valueText="No seats taken of 8" />
      <SlotMeter label="Capacity" used={4} total={4} valueText="Full: 4 of 4 slots in use" />
    </>
  ),
};

const PARTS = [
  { label: "PostgreSQL data", value: 61.2, color: "var(--oltp)" },
  { label: "Restore history", value: 14.8, color: "color-mix(in oklab, var(--oltp) 65%, var(--card))" },
  { label: "Branches", value: 0.4, color: "color-mix(in oklab, var(--oltp) 40%, var(--card))" },
  { label: "Analytical tables", value: 38.5, color: "var(--olap)" },
  { label: "Backups", value: 0, color: "var(--chart-3)" },
];

// One whole in parts, against the size of the disk, with its legend.
export const Stacked: Story = {
  render: () => (
    <StackedBar legend label="Storage by kind" parts={PARTS} max={200} format={gb} />
  ),
};

// Without a maximum the parts fill the bar.
export const StackedToItsSum: Story = {
  render: () => <StackedBar legend label="Storage by kind" parts={PARTS} format={gb} />,
};

export const StackedWithNothing: Story = {
  render: () => (
    <StackedBar
      label="Storage by kind"
      parts={PARTS.map((part) => ({ ...part, value: 0 }))}
      format={gb}
    />
  ),
};

// The pointer on a part names it, with its amount and its share.
export const StackedPartNamed: Story = {
  render: () => <StackedBar label="Storage by kind" parts={PARTS} max={200} format={gb} />,
  play: async ({ canvasElement }) => {
    const bar = within(canvasElement).getByRole("img");
    await expect(bar).toHaveAccessibleName(
      "Storage by kind. PostgreSQL data: 61.2 GB, 31%. Restore history: 14.8 GB, 7%. Branches: 0.4 GB, under 1%. Analytical tables: 38.5 GB, 19%",
    );
    await userEvent.hover(bar.querySelectorAll("[data-slot='stacked-bar-part']")[3]!);
    await expect(
      await within(document.body).findByRole("tooltip"),
    ).toHaveTextContent("Analytical tables: 38.5 GB, 19%");
  },
};
