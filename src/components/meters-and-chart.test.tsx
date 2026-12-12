import { render, screen, within } from "@testing-library/react";
import { beforeAll, expect, test } from "vitest";
import { TooltipProvider } from "@/ui/tooltip";
import { Meter } from "./meter";
import { MetricChart } from "./metric-chart";
import { SlotMeter } from "./slot-meter";
import { StackedBar } from "./stacked-bar";

// jsdom has no layout: the chart's container asks for its size.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test("a meter is named, says its measure in words and fills in proportion", () => {
  render(<Meter label="Storage" value={50} max={200} valueText="50 GB of 200 GB" />);
  const meter = screen.getByRole("meter", { name: "Storage" });
  expect(meter).toHaveAttribute("aria-valuenow", "50");
  expect(meter).toHaveAttribute("aria-valuemin", "0");
  expect(meter).toHaveAttribute("aria-valuemax", "200");
  expect(meter).toHaveAttribute("aria-valuetext", "50 GB of 200 GB");
  expect(meter.querySelector<HTMLElement>("[data-slot='meter-fill']")!.style.width).toBe("25%");
  expect(meter.querySelector("[data-slot='meter-mark']")).toBeNull();
  // The label and the measure are shown.
  expect(screen.getByText("Storage")).toBeVisible();
  expect(screen.getByText("50 GB of 200 GB")).toBeVisible();
});

test("a meter with nothing shows nothing, a little shows a little, and too much is full", () => {
  const fill = () =>
    document.querySelector<HTMLElement>("[data-slot='meter-fill']")!.style.width;
  const { rerender } = render(<Meter label="Used" value={0} valueText="None" />);
  expect(fill()).toBe("0%");
  rerender(<Meter label="Used" value={0.2} valueText="A little" />);
  expect(fill()).toBe("1%");
  rerender(<Meter label="Used" value={340} valueText="Too much" />);
  expect(fill()).toBe("100%");
  expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "100");
  // A scale of nothing does not divide by it.
  rerender(<Meter label="Used" value={3} max={0} valueText="No limit set" />);
  expect(fill()).toBe("1%");
});

test("a meter's mark is where its value is, and past it the meter says so without colour", () => {
  const mark = { at: 160, label: "Pressure begins at 160 GB" };
  const { rerender } = render(
    <Meter label="Storage" value={100} max={200} valueText="100 GB of 200 GB" threshold={mark} />,
  );
  const state = () => document.querySelector("[data-slot='meter']")!.getAttribute("data-state");
  const placed = document.querySelector<HTMLElement>("[data-slot='meter-mark']")!;
  expect(placed.style.left).toBe("80%");
  expect(placed).toHaveAttribute("title", "Pressure begins at 160 GB");
  expect(state()).toBe("under");
  expect(document.querySelector("svg")).toBeNull();

  rerender(
    <Meter label="Storage" value={160} max={200} valueText="160 GB of 200 GB" threshold={mark} />,
  );
  expect(state()).toBe("over");
  expect(screen.getByRole("meter")).toHaveAttribute(
    "aria-valuetext",
    "160 GB of 200 GB. Past the mark: Pressure begins at 160 GB",
  );
  // A sign beside the measure, for the eye.
  expect(document.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
});

test("a meter without its label still has its name and its measure", () => {
  render(<Meter hideLabel label="Memory" value={5} max={8} valueText="5 GB of 8 GB" />);
  expect(screen.queryByText("Memory")).toBeNull();
  expect(screen.getByRole("meter", { name: "Memory" })).toHaveAttribute(
    "aria-valuetext",
    "5 GB of 8 GB",
  );
});

test("a slot meter draws one block for each slot and says how many are used", () => {
  const { rerender } = render(<SlotMeter label="Capacity" used={3} total={4} />);
  const meter = screen.getByRole("meter", { name: "Capacity" });
  const used = () => meter.querySelectorAll("[data-slot='slot'][data-used]").length;
  expect(meter.querySelectorAll("[data-slot='slot']")).toHaveLength(4);
  expect(used()).toBe(3);
  expect(meter).toHaveAttribute("aria-valuenow", "3");
  expect(meter).toHaveAttribute("aria-valuemax", "4");
  expect(meter).toHaveAttribute("aria-valuetext", "3 of 4 slots in use");
  expect(screen.getByText("3 of 4 slots in use")).toBeVisible();

  // More than there are is all of them; less than none is none.
  rerender(<SlotMeter label="Capacity" used={9} total={4} />);
  expect(used()).toBe(4);
  expect(meter).toHaveAttribute("aria-valuetext", "4 of 4 slots in use");
  rerender(<SlotMeter label="Capacity" used={-1} total={4} valueText="Nothing running" />);
  expect(used()).toBe(0);
  expect(meter).toHaveAttribute("aria-valuetext", "Nothing running");
});

const PARTS = [
  { label: "Data", value: 60, color: "red" },
  { label: "History", value: 0, color: "green" },
  { label: "Tables", value: 20, color: "blue" },
  { label: "Scraps", value: 0.5, color: "grey" },
];
const stacked = (props: Partial<Parameters<typeof StackedBar>[0]> = {}) =>
  render(
    <TooltipProvider>
      <StackedBar label="Storage" parts={PARTS} format={(value) => `${value} GB`} {...props} />
    </TooltipProvider>,
  );
const widths = () =>
  [...document.querySelectorAll<HTMLElement>("[data-slot='stacked-bar-part']")].map(
    (part) => part.style.width,
  );

test("a stacked bar names every part with its amount and share, and draws no part of nothing", () => {
  stacked({ max: 200 });
  expect(screen.getByRole("img")).toHaveAccessibleName(
    "Storage. Data: 60 GB, 30%. Tables: 20 GB, 10%. Scraps: 0.5 GB, under 1%",
  );
  expect(widths()).toEqual(["30%", "10%", "0.25%"]);
});

test("without a maximum the parts fill the bar, and a maximum under their sum does not overflow it", () => {
  const { unmount } = stacked();
  const shares = widths().map(Number.parseFloat);
  expect(shares[0]).toBeCloseTo((60 / 80.5) * 100, 3);
  expect(shares[1]).toBeCloseTo((20 / 80.5) * 100, 3);
  expect(shares.reduce((total, width) => total + width, 0)).toBeCloseTo(100, 3);
  unmount();
  stacked({ max: 10 });
  expect(
    widths()
      .map(Number.parseFloat)
      .reduce((total, width) => total + width, 0),
  ).toBeCloseTo(100, 3);
});

test("a stacked bar of nothing says so", () => {
  stacked({ parts: PARTS.map((part) => ({ ...part, value: 0 })) });
  expect(screen.getByRole("img")).toHaveAccessibleName("Storage: nothing");
  expect(widths()).toEqual([]);
});

test("a stacked bar's legend lists every part with its amount, the empty ones too", () => {
  stacked({ legend: true });
  const legend = document.querySelector("[data-slot='stacked-bar-legend']")!;
  expect([...legend.querySelectorAll("li")].map((item) => item.textContent)).toEqual([
    "Data60 GB",
    "History0 GB",
    "Tables20 GB",
    "Scraps0.5 GB",
  ]);
  // The bar's name has said it all to a screen reader already.
  expect(legend).toHaveAttribute("aria-hidden", "true");
});

const POINTS = [
  { t: "14:00", pg: 4.25, spark: 12000 },
  { t: "14:05", pg: 5, spark: 12480.4 },
  { t: "14:10", pg: 0, spark: "late" },
];
const SERIES = [
  { key: "pg", label: "PostgreSQL", color: "var(--oltp)" },
  { key: "spark", label: "Analytics", color: "var(--olap)" },
];

test("a chart is a figure with its title, its figure, a legend and every value in a table", () => {
  render(
    <MetricChart
      title="Storage, last hour"
      value="12.5 GB"
      unit=" GB"
      data={POINTS}
      series={SERIES}
      target={{ value: 16, label: "Disk: 16 GB" }}
    />,
  );
  const figure = screen.getByRole("figure", { name: "Storage, last hour" });
  expect(within(figure).getByText("12.5 GB")).toBeVisible();
  expect(within(figure).getByText("Disk: 16 GB")).toBeVisible();
  expect(
    within(figure)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["PostgreSQL", "Analytics"]);

  const table = within(figure).getByRole("table", { name: "Storage, last hour" });
  expect(
    within(table)
      .getAllByRole("row")
      .map((row) => [...row.children].map((cell) => cell.textContent)),
  ).toEqual([
    ["Time", "PostgreSQL", "Analytics"],
    ["14:00", "4.25 GB", "12,000 GB"],
    ["14:05", "5 GB", "12,480 GB"],
    // Nothing is a value; a missing one is said to be missing.
    ["14:10", "0 GB", "No value"],
  ]);
});

test("a chart of one series has no legend", () => {
  render(
    <MetricChart title="Lag" value="4 s" data={POINTS} series={SERIES.slice(0, 1)} kind="line" />,
  );
  expect(screen.queryByRole("list")).toBeNull();
  expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
    "Time",
    "PostgreSQL",
  ]);
});

test("with fewer than two points a chart says there is nothing to draw, and keeps its height", () => {
  render(
    <MetricChart
      title="Connections"
      value="3"
      data={POINTS.slice(0, 1)}
      series={SERIES.slice(0, 1)}
      height={120}
    />,
  );
  const empty = screen.getByText("Not enough data to draw yet");
  expect(empty.style.height).toBe("120px");
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.getByText("3")).toBeVisible();
});
