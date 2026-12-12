import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { FlowDiagram, FlowEdge, FlowNode } from "./flow-diagram";

test("a flow is a named list, read in the order it runs", () => {
  render(
    <FlowDiagram label="How checkout reaches the lake">
      <FlowNode tone="oltp" kind="PostgreSQL" title="checkout / main" sub="at 0/3A" mono />
      <FlowEdge tone="oltp" label="Capture" sub="caught up" />
      <FlowNode kind="Captured changes" title="2.1 MB waiting" />
      <FlowEdge stopped label="Publish" sub="Paused" />
      <FlowNode tone="olap" kind="Delta tables" title="4 tables" href="#catalog" />
    </FlowDiagram>,
  );
  const flow = screen.getByRole("list", { name: "How checkout reaches the lake" });
  expect(flow.tagName).toBe("OL");
  expect(
    within(flow)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    "PostgreSQLcheckout / mainat 0/3A",
    "Capturecaught up",
    "Captured changes2.1 MB waiting",
    // An edge on which nothing moves says so before its words.
    "Stopped. PublishPaused",
    "Delta tables4 tables",
  ]);
  const items = within(flow).getAllByRole("listitem");
  expect(items.map((item) => item.getAttribute("data-slot"))).toEqual([
    "flow-node",
    "flow-edge",
    "flow-node",
    "flow-edge",
    "flow-node",
  ]);
  expect(items[1]).toHaveAttribute("data-state", "flowing");
  expect(items[3]).toHaveAttribute("data-state", "stopped");
  expect(items[0]).toHaveAttribute("data-tone", "oltp");
  expect(items[2]).toHaveAttribute("data-tone", "plain");
});

test("a node with an address is one link, and one without is not", () => {
  render(
    <FlowDiagram label="Flow">
      <FlowNode kind="Notebook" title="Revenue by region" sub="2 readers" href="#notebook" />
      <FlowNode title="No analytical tables" tone="missing" />
    </FlowDiagram>,
  );
  const link = screen.getByRole("link", { name: "Notebook Revenue by region 2 readers" });
  expect(link).toHaveAttribute("href", "#notebook");
  expect(screen.getAllByRole("link")).toHaveLength(1);
  // A place where nothing is has a broken edge and no weight.
  const missing = screen.getByText("No analytical tables");
  expect(missing).not.toHaveClass("font-medium");
  expect(missing.parentElement).toHaveClass("border-dashed");
});

test("an edge with no words still says that one thing leads to the next", () => {
  render(
    <FlowDiagram label="Flow">
      <FlowNode title="public.orders" />
      <FlowEdge />
      <FlowNode title="lake.checkout.orders" />
    </FlowDiagram>,
  );
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "public.orders",
    "Leads to",
    "lake.checkout.orders",
  ]);
  // The line and its arrowhead are drawing.
  const line = document.querySelector("[data-slot='flow-edge-line']")!;
  expect(line).toHaveAttribute("aria-hidden", "true");
});

test("an icon is decoration beside the kind", () => {
  render(
    <FlowDiagram label="Flow">
      <FlowNode icon={<svg data-testid="icon" />} kind="PostgreSQL" title="checkout" />
    </FlowDiagram>,
  );
  expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
});
