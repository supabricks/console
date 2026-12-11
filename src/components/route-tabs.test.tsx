import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { type RouteTab, resolveRouteTab } from "./route-tab";
import { RouteTabs } from "./route-tabs";

const TABS: readonly RouteTab[] = [
  { id: "overview", label: "Overview" },
  { id: "branches", label: "Branches" },
  { id: "settings", label: "Settings" },
];
const href = (id: string) => `#/databases/checkout/${id}`;

test("the tabs are links in a named navigation landmark", () => {
  render(<RouteTabs tabs={TABS} value="overview" href={href} label="Database" />);
  const nav = screen.getByRole("navigation", { name: "Database" });
  const links = within(nav).getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual(["Overview", "Branches", "Settings"]);
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "#/databases/checkout/overview",
    "#/databases/checkout/branches",
    "#/databases/checkout/settings",
  ]);
  expect(within(nav).getAllByRole("listitem")).toHaveLength(3);
  // They are not a tab list: each one is an address.
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
});

test("the tab being shown is the current page, and only that one", () => {
  const { rerender } = render(
    <RouteTabs tabs={TABS} value="overview" href={href} label="Database" />,
  );
  const current = () =>
    screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.textContent);
  expect(current()).toEqual(["Overview"]);
  rerender(<RouteTabs tabs={TABS} value="settings" href={href} label="Database" />);
  expect(current()).toEqual(["Settings"]);
});

test("a link keeps its place and focus when the tab changes", () => {
  const { rerender } = render(
    <RouteTabs tabs={TABS} value="overview" href={href} label="Database" />,
  );
  const branches = screen.getByRole("link", { name: "Branches" });
  branches.focus();
  rerender(<RouteTabs tabs={TABS} value="branches" href={href} label="Database" />);
  expect(screen.getByRole("link", { name: "Branches" })).toBe(branches);
  expect(branches).toHaveFocus();
  expect(branches).toHaveAttribute("aria-current", "page");
});

test("a tab's icon does not change its name", () => {
  render(
    <RouteTabs
      tabs={[{ id: "explorer", label: "Tables", icon: <svg aria-hidden="true" /> }]}
      value="explorer"
      href={(id) => `#/catalog/${id}`}
      label="Catalog"
    />,
  );
  expect(screen.getByRole("link", { name: "Tables" }).querySelector("svg")).not.toBeNull();
});

test("the current tab is brought into view in a row that scrolls", () => {
  const { rerender } = render(
    <RouteTabs tabs={TABS} value="overview" href={href} label="Database" />,
  );
  const row = screen.getByRole("list");
  // jsdom lays nothing out, so the row and its tabs are given sizes here:
  // a row 100 wide with three tabs of 80.
  Object.defineProperty(row, "clientWidth", { value: 100 });
  screen.getAllByRole("listitem").forEach((item, index) => {
    Object.defineProperty(item, "offsetLeft", { value: index * 80 });
    Object.defineProperty(item, "offsetWidth", { value: 80 });
  });
  rerender(<RouteTabs tabs={TABS} value="settings" href={href} label="Database" />);
  // With 24 of the neighbour left showing.
  expect(row.scrollLeft).toBe(164);
  rerender(<RouteTabs tabs={TABS} value="branches" href={href} label="Database" />);
  expect(row.scrollLeft).toBe(56);
  // A tab already in view moves nothing.
  row.scrollLeft = 60;
  rerender(<RouteTabs tabs={TABS} value="overview" href={href} label="Database" />);
  expect(row.scrollLeft).toBe(0);
  row.scrollLeft = 70;
  rerender(<RouteTabs tabs={TABS} value="branches" href={href} label="Database" />);
  expect(row.scrollLeft).toBe(70);
});

test("no segment means the first tab", () => {
  expect(resolveRouteTab(TABS, undefined)).toEqual({ id: "overview", redirect: false });
  expect(resolveRouteTab(TABS, "")).toEqual({ id: "overview", redirect: false });
});

test("a segment that names a tab is that tab", () => {
  expect(resolveRouteTab(TABS, "settings")).toEqual({ id: "settings", redirect: false });
});

test("a segment that names no tab is the first tab, and asks for a redirect", () => {
  expect(resolveRouteTab(TABS, "setings")).toEqual({ id: "overview", redirect: true });
  // The match is exact.
  expect(resolveRouteTab(TABS, "Settings")).toEqual({ id: "overview", redirect: true });
  expect(resolveRouteTab(TABS, "__proto__")).toEqual({ id: "overview", redirect: true });
});

test("a page with no tabs is a mistake", () => {
  expect(() => resolveRouteTab([], "overview")).toThrow("at least one tab");
});
