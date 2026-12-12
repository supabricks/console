import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { KeyValue, KeyValueList } from "./key-value-list";
import { RowList, RowListItem } from "./row-list";
import { Timeline, TimelineItem } from "./timeline";

test("a key-value list is a description list: each value is with its label", () => {
  render(
    <KeyValueList>
      <KeyValue label="Version">PostgreSQL 17</KeyValue>
      <KeyValue label="Ran" mono>
        orders_daily.py
      </KeyValue>
    </KeyValueList>,
  );
  const list = document.querySelector("dl")!;
  expect(list).toHaveAttribute("data-layout", "grid");
  const terms = screen.getAllByRole("term");
  const values = screen.getAllByRole("definition");
  expect(terms.map((term) => term.textContent)).toEqual(["Version", "Ran"]);
  expect(values.map((value) => value.textContent)).toEqual(["PostgreSQL 17", "orders_daily.py"]);
  // Each pair is one group of the list, so the two are read together.
  expect(terms[0]!.parentElement).toBe(values[0]!.parentElement);
  expect(terms[0]!.parentElement!.parentElement).toBe(list);
  expect(values[1]).toHaveClass("font-mono");
  expect(values[0]).not.toHaveClass("font-mono");
});

test("the rows layout has a box and a width for its labels, and can go without the box", () => {
  const { rerender } = render(
    <KeyValueList layout="rows">
      <KeyValue label="Mode">Continuous</KeyValue>
    </KeyValueList>,
  );
  const list = () => document.querySelector("dl")!;
  expect(list()).toHaveClass("border", "rounded-lg");
  expect(list().style.getPropertyValue("--label-width")).toBe("10rem");
  rerender(
    <KeyValueList layout="rows" flush labelWidth="12rem">
      <KeyValue label="Mode">Continuous</KeyValue>
    </KeyValueList>,
  );
  expect(list()).not.toHaveClass("border");
  expect(list().style.getPropertyValue("--label-width")).toBe("12rem");
  // The other layouts set no width.
  rerender(
    <KeyValueList layout="inline">
      <KeyValue label="Mode">Continuous</KeyValue>
    </KeyValueList>,
  );
  expect(list().style.getPropertyValue("--label-width")).toBe("");
});

test("a row list is a named list, and a row with an address is one link with all its text", () => {
  render(
    <RowList label="Recent">
      <RowListItem href="#orders" lead="14:02" title="public.orders" sub="checkout / main" trail="2 min ago" />
      <RowListItem title="Compute started" trail="16:20" />
    </RowList>,
  );
  const list = screen.getByRole("list", { name: "Recent" });
  const rows = within(list).getAllByRole("listitem");
  expect(rows).toHaveLength(2);
  const link = within(rows[0]!).getByRole("link");
  expect(link).toHaveAttribute("href", "#orders");
  expect(link).toHaveTextContent("14:02public.orderscheckout / main2 min ago");
  // A row without an address is not a link and cannot be focused.
  expect(within(rows[1]!).queryByRole("link")).toBeNull();
  expect(rows[1]).toHaveTextContent("Compute started16:20");
  expect(rows[1]!.querySelector("[tabindex]")).toBeNull();
});

test("a row's parts are there only when given", () => {
  render(
    <RowList>
      <RowListItem title="Created" />
    </RowList>,
  );
  const row = screen.getByRole("listitem");
  expect(row.querySelector("[data-slot='row-list-lead']")).toBeNull();
  expect(row.querySelector("[data-slot='row-list-trail']")).toBeNull();
  expect(screen.getByRole("list")).not.toHaveAttribute("aria-label");
  expect(screen.getByRole("list").style.getPropertyValue("--lead-width")).toBe("");
});

test("a row list can give what leads its rows one width", () => {
  render(
    <RowList leadWidth="4rem">
      <RowListItem lead="14:02" title="Created" />
    </RowList>,
  );
  expect(screen.getByRole("list").style.getPropertyValue("--lead-width")).toBe("4rem");
});

test("a timeline says each step's state in words, and marks the one in progress", () => {
  render(
    <Timeline label="Load">
      <TimelineItem state="done" title="Send the file" sub="48 MiB" />
      <TimelineItem state="active" title="Copy rows">
        <progress value={64} max={100} aria-label="Rows copied" />
      </TimelineItem>
      <TimelineItem state="failed" title="Check the columns" error="Row 3: not a number" />
      <TimelineItem state="pending" title="Commit" />
    </Timeline>,
  );
  const steps = within(screen.getByRole("list", { name: "Load" })).getAllByRole("listitem");
  expect(steps.map((step) => step.textContent)).toEqual([
    "Done: Send the file48 MiB",
    "In progress: Copy rows",
    "Failed: Check the columnsRow 3: not a number",
    "Not started: Commit",
  ]);
  expect(steps.map((step) => step.getAttribute("aria-current"))).toEqual([null, "step", null, null]);
  expect(steps.map((step) => step.getAttribute("data-state"))).toEqual([
    "done",
    "active",
    "failed",
    "pending",
  ]);
  expect(within(steps[1]!).getByRole("progressbar", { name: "Rows copied" })).toBeInTheDocument();
  // The marks' icons are pictures of what the words say.
  for (const icon of document.querySelectorAll("svg")) {
    expect(icon).toHaveAttribute("aria-hidden", "true");
  }
});

test("the events of a timeline have no state to say", () => {
  render(
    <Timeline>
      <TimelineItem title="Alert opened" sub="14:05" />
      <TimelineItem title="Acknowledged" sub="14:11" />
    </Timeline>,
  );
  const events = screen.getAllByRole("listitem");
  expect(events.map((event) => event.textContent)).toEqual(["Alert opened14:05", "Acknowledged14:11"]);
  expect(events[0]).toHaveAttribute("data-state", "event");
  expect(events[0]).not.toHaveAttribute("aria-current");
  expect(document.querySelector("[data-slot='timeline-error']")).toBeNull();
});
