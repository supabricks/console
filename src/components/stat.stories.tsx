import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chip } from "@/ui/chip";
import { Sparkline, Stat, StatStrip } from "./stat";

const meta: Meta<typeof StatStrip> = { title: "Patterns/StatStrip", component: StatStrip };
export default meta;
type Story = StoryObj<typeof StatStrip>;

const RISING = [12, 14, 13, 17, 19, 18, 22, 25, 24, 29];
const FLAT = [8, 8, 9, 8, 8, 8, 9, 8, 8, 8];

export const FourUp: Story = {
  render: () => (
    <StatStrip>
      <Stat label="Databases" value="4" sub="2 running" />
      <Stat label="Storage" value="18.4 GB" sub="of 50 GB" spark={RISING} />
      <Stat label="Queries today" value="12,408" spark={FLAT} sparkColor="var(--olap)" />
      <Stat label="Open alerts" value="3" tag={<Chip>1 new</Chip>} href="#/alerts" />
    </StatStrip>
  ),
};

export const ThreeUp: Story = {
  render: () => (
    <StatStrip columns={3}>
      <Stat label="Live" value="41" />
      <Stat label="API only" value="12" />
      <Stat label="Needs backend" value="15" />
    </StatStrip>
  ),
};

// A figure can be words, and a figure that is not known yet is a dash.
export const WordsAndUnknown: Story = {
  render: () => (
    <StatStrip>
      <Stat label="Last backup" value="2 hours ago" sub="14 November 2026 at 09:41 UTC" />
      <Stat label="Next run" value="After the next sync" />
      <Stat label="Lag" value="—" sub="No data yet" />
      <Stat label="Replicas" value="0" />
    </StatStrip>
  ),
};

// In half the width, long values and labels wrap inside their own column.
export const Narrow: Story = {
  render: () => (
    <div className="max-w-md">
      <StatStrip>
        <Stat label="Rows written in the last 24 hours" value="1,204,880,412" spark={RISING} />
        <Stat label="Storage" value="18.4 GB" sub="of 50 GB, 37 percent" />
        <Stat label="Open alerts" value="3" href="#/alerts" />
      </StatStrip>
    </div>
  ),
};

export const SparklineAlone: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <Sparkline data={RISING} />
      <Sparkline data={FLAT} color="var(--olap)" />
      <Sparkline data={[5, 5, 5, 5]} color="var(--success)" />
    </div>
  ),
};
