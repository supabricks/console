import type { Meta, StoryObj } from "@storybook/react-vite";
import { MetricChart } from "./metric-chart";
import type { MetricPoint } from "./metric-chart";

const meta: Meta<typeof MetricChart> = {
  title: "Patterns/MetricChart",
  component: MetricChart,
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof MetricChart>;

// The same figures every time: a story's screenshot must not change.
const wave = (at: number, base: number, swing: number, drift = 0) =>
  Math.round((base + Math.sin(at / 3) * swing + Math.cos(at / 1.7) * swing * 0.4 + at * drift) * 100) / 100;
const clock = (at: number) => {
  const minutes = 13 * 60 + 5 + at * 2;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};
const hour = (values: (at: number) => Record<string, number>): MetricPoint[] =>
  Array.from({ length: 31 }, (_, at) => ({ t: clock(at), ...values(at) }));

// One series as an area: an amount.
export const Area: Story = {
  args: {
    title: "Rows published per second, last hour",
    value: "50 rows/s",
    unit: " rows/s",
    data: hour((at) => ({ rows: wave(at, 48, 9) })),
    series: [{ key: "rows", label: "Rows", color: "var(--oltp)" }],
  },
};

// A line, with the value it should stay under.
export const LineWithATarget: Story = {
  args: {
    title: "Lag behind PostgreSQL, last hour",
    value: "4.2 s",
    unit: " s",
    kind: "line",
    data: hour((at) => ({ lag: Math.max(0.4, wave(at, 9, 7) + (at > 18 && at < 24 ? 22 : 0)) })),
    series: [{ key: "lag", label: "Lag", color: "var(--olap)" }],
    target: { value: 30, label: "Target: under 30 s" },
  },
};

// Two series have a legend, and each keeps its engine's colour.
export const TwoSeries: Story = {
  args: {
    title: "Storage over time, last 14 days",
    value: "262.4 GB",
    unit: " GB",
    data: Array.from({ length: 14 }, (_, at) => ({
      t: `Oct ${at + 1}`,
      oltp: wave(at, 40, 2, 0.9),
      olap: wave(at, 190, 4, 1.6),
    })),
    series: [
      { key: "oltp", label: "PostgreSQL, history and branches", color: "var(--oltp)" },
      { key: "olap", label: "Analytical tables", color: "var(--olap)" },
    ],
  },
};

// Large values are written short on the axis and in full in the readout.
export const LargeValues: Story = {
  args: {
    title: "Rows read, last hour",
    value: "1,284,019",
    unit: " rows",
    kind: "line",
    data: hour((at) => ({ rows: Math.round(wave(at, 900_000, 240_000, 9_000)) })),
    series: [{ key: "rows", label: "Rows", color: "var(--oltp)" }],
  },
};

// With one point or none there is nothing to draw, and the panel says so.
export const NotEnoughData: Story = {
  args: {
    title: "Connections, last hour",
    value: "3",
    data: [{ t: "14:05", connections: 3 }],
    series: [{ key: "connections", label: "Connections", color: "var(--oltp)" }],
  },
};
