import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";

export interface MetricSeries {
  // The name of this series' value in each point.
  readonly key: string;
  readonly label: string;
  // Any CSS colour. The colour belongs to what is measured, on every chart
  // that shows it: "var(--oltp)" for PostgreSQL, "var(--olap)" for the
  // analytical engine.
  readonly color: string;
}

// One moment: `t` is its label on the time axis ("14:05", "Oct 9"), and
// each series has its value under its key.
export interface MetricPoint {
  readonly t: string;
  readonly [series: string]: number | string;
}

export interface MetricChartProps {
  // What the chart shows, and over what time: "Connections, last hour".
  readonly title: string;
  // The figure the chart leads with: usually the latest value.
  readonly value: ReactNode;
  // Oldest first. With fewer than two points the chart says there is not
  // enough to draw.
  readonly data: readonly MetricPoint[];
  // One or two; each keeps its colour wherever it is shown.
  readonly series: readonly MetricSeries[];
  // Written after each value: " ms", " GB".
  readonly unit?: string;
  // "area" for amounts, "line" for rates and times. Left out, "area".
  readonly kind?: "area" | "line";
  // A line across the chart at a value that matters, and what it is:
  // "Target: under 30 s".
  readonly target?: { readonly value: number; readonly label: string };
  // At the end of the title's line.
  readonly tag?: ReactNode;
  // The plot's height in pixels, axis included. Left out, 150.
  readonly height?: number;
  readonly className?: string;
}

const TICK = { fontSize: 11, fill: "var(--muted-foreground)" };

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fine = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

// A value as it is written in the tooltip and the table: two decimals for
// small values, none for large ones.
const written = (value: number, unit: string) =>
  `${(Math.abs(value) < 10 ? fine : whole).format(value)}${unit}`;

// The marks of the value axis: round numbers, at most six of them, from
// nothing (or the lowest value, when it is below nothing) to just past the
// highest.
function scale(lowest: number, highest: number): number[] {
  const span = highest - Math.min(0, lowest);
  if (!(span > 0)) return [0, 1];
  const rough = span / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((times) => times * power).find((one) => one >= rough) ?? rough;
  const from = Math.floor(Math.min(0, lowest) / step);
  const to = Math.ceil(highest / step);
  return Array.from({ length: to - from + 1 }, (_, at) => Number(((from + at) * step).toPrecision(12)));
}

// The key beside a series' name: a stroke for a line, a block for an area.
// How many times the page's fonts have finished loading. The axis is as
// wide as its marks measured in the font of the moment; when the page's own
// font arrives after the chart is drawn, the marks are measured again.
let fontLoads = 0;
function onFontLoad(changed: () => void) {
  const fonts = typeof document === "undefined" ? undefined : document.fonts;
  if (!fonts?.addEventListener) return () => {};
  const done = () => {
    fontLoads += 1;
    changed();
  };
  fonts.addEventListener("loadingdone", done);
  return () => fonts.removeEventListener("loadingdone", done);
}
const readFontLoads = () => fontLoads;

function Key({ color, kind }: { color: string; kind: "area" | "line" }) {
  return (
    <span
      aria-hidden="true"
      className={kind === "line" ? "h-0.5 w-3 rounded-full" : "size-2 rounded-xs"}
      style={{ backgroundColor: color }}
    />
  );
}

interface ReadoutProps {
  readonly active?: boolean;
  readonly label?: string | number;
  readonly payload?: readonly { readonly dataKey?: unknown; readonly value?: unknown }[];
  readonly series: readonly MetricSeries[];
  readonly unit: string;
}

// What is shown at the pointer: the moment, then every series' value
// there. The value leads; the name is beside it.
function Readout({ active, label, payload, series, unit }: ReadoutProps) {
  if (!active || !payload?.length) return null;
  return (
    <div
      data-slot="metric-chart-readout"
      className="rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
    >
      <div className="mb-1 text-muted-foreground">{label}</div>
      {series.map((one) => {
        const at = payload.find((entry) => entry.dataKey === one.key)?.value;
        return (
          <div key={one.key} className="tabular flex items-center gap-2">
            <Key color={one.color} kind="line" />
            <span className="font-medium">
              {typeof at === "number" ? written(at, unit) : "No value"}
            </span>
            <span className="ml-auto pl-3 text-muted-foreground">{one.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// A small panel of how one measure moved over time: what it is, its figure
// now, and the chart.
//
// The pointer, or the arrow keys once the chart has focus, read out every
// series at a moment. The same values are in a table for a screen reader,
// so nothing is said by colour or by the pointer alone.
export function MetricChart({
  title,
  value,
  data,
  series,
  unit = "",
  kind = "area",
  target,
  tag,
  height = 150,
  className,
}: MetricChartProps) {
  const Chart = kind === "area" ? AreaChart : LineChart;
  const fontEpoch = useSyncExternalStore(onFontLoad, readFontLoads, readFontLoads);
  const values = data.flatMap((point) =>
    series.flatMap((one) => {
      const here = point[one.key];
      return typeof here === "number" && Number.isFinite(here) ? [here] : [];
    }),
  );
  if (target) values.push(target.value);
  const ticks = scale(Math.min(0, ...values), Math.max(0, ...values));
  const top = ticks.at(-1) ?? 1;
  const tick = (at: number) => (top >= 10_000 ? compact : fine).format(at);
  return (
    <figure
      data-slot="metric-chart"
      aria-label={title}
      className={cn("min-w-0 rounded-lg border bg-card p-4", className)}
    >
      <figcaption>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[0.8125rem] text-muted-foreground">{title}</div>
          {tag}
        </div>
        <div className="mt-0.5 mb-2 flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
          {value}
          {target && (
            <span className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
              <span aria-hidden="true" className="w-4 border-t border-dashed border-warning" />
              {target.label}
            </span>
          )}
        </div>
        {series.length > 1 && (
          <ul
            data-slot="metric-chart-legend"
            className="mb-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground"
          >
            {series.map((one) => (
              <li key={one.key} className="flex items-center gap-1.5">
                <Key color={one.color} kind={kind} />
                {one.label}
              </li>
            ))}
          </ul>
        )}
      </figcaption>
      {data.length < 2 ? (
        <p
          data-slot="metric-chart-empty"
          className="flex items-center justify-center text-[0.8125rem] text-muted-foreground"
          style={{ height }}
        >
          Not enough data to draw yet
        </p>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={height}>
            <Chart
              data={data as MetricPoint[]}
              // The axis is as wide as its longest mark to the nearest pixel:
              // one pixel at the left keeps the mark whole.
              margin={{ top: 6, right: 4, bottom: 0, left: 1 }}
              // The chart takes focus, and the arrow keys move the readout
              // from one moment to the next.
              accessibilityLayer
              aria-label={`${title}. Use the left and right arrow keys to read each moment.`}
            >
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="t" tick={TICK} tickLine={false} axisLine={false} minTickGap={40} />
              <YAxis
                key={fontEpoch}
                tick={TICK}
                tickLine={false}
                axisLine={false}
                // As wide as its longest mark, so none is cut off.
                width="auto"
                ticks={ticks}
                domain={[ticks[0] ?? 0, top]}
                tickFormatter={tick}
              />
              <Tooltip
                isAnimationActive={false}
                content={<Readout series={series} unit={unit} />}
                cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              />
              {target && (
                <ReferenceLine y={target.value} stroke="var(--warning)" strokeDasharray="4 4" />
              )}
              {series.map((one) =>
                kind === "area" ? (
                  <Area
                    key={one.key}
                    type="monotone"
                    dataKey={one.key}
                    name={one.label}
                    stroke={one.color}
                    fill={one.color}
                    fillOpacity={0.1}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    isAnimationActive={false}
                    activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                  />
                ) : (
                  <Line
                    key={one.key}
                    type="monotone"
                    dataKey={one.key}
                    name={one.label}
                    stroke={one.color}
                    dot={false}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    isAnimationActive={false}
                    activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                  />
                ),
              )}
            </Chart>
          </ResponsiveContainer>
          <table data-slot="metric-chart-table" className="sr-only">
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                {series.map((one) => (
                  <th key={one.key} scope="col">
                    {one.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((point, at) => (
                // Two moments can have one label: "Oct 9" twice in a week
                // of half days.
                // oxlint-disable-next-line react/no-array-index-key
                <tr key={at}>
                  <th scope="row">{point.t}</th>
                  {series.map((one) => {
                    const here = point[one.key];
                    return (
                      <td key={one.key}>
                        {typeof here === "number" ? written(here, unit) : "No value"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </figure>
  );
}
