import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The sidebar in Chrome under each profile's policy: its widths come from
// custom properties set through a style attribute, and its narrow layout is a
// sheet, which locks the page's scrolling.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto(`${consoleUrl}#${id}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

// The sidebar's widths are in rem: 16 expanded, 3 as icons, 18 as a sheet.
const rem = (page: Page, count: number) =>
  page.evaluate(
    (n) => n * parseFloat(getComputedStyle(document.documentElement).fontSize),
    count,
  );

const trigger = (page: Page) => page.locator('[data-slot="sidebar-trigger"]');
const gap = (page: Page) => page.locator('[data-slot="sidebar-gap"]');

test("the sidebar collapses to its icons and the page takes the room", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "primitives-sidebar--expanded");
  const expanded = await rem(page, 16);
  const icons = await rem(page, 3);
  await expect(gap(page)).toHaveCSS("width", `${expanded}px`);
  const main = page.getByRole("main");
  expect((await main.boundingBox())!.x).toBe(expanded);

  await page.keyboard.press("Control+b");
  await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");
  await expect(gap(page)).toHaveCSS("width", `${icons}px`);
  await expect.poll(async () => (await main.boundingBox())!.x).toBe(icons);

  // Collapsed, a button shows its name as a tooltip.
  await page.getByRole("button", { name: "Usage" }).focus();
  await expect(page.getByRole("tooltip")).toHaveText("Usage");
});

test("in a narrow window the sidebar is a sheet: one Escape closes it and focus returns", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 600, height: 720 });
  await open(page, consoleUrl, "primitives-sidebar--expanded");
  await expect(page.getByRole("button", { name: "Overview" })).toHaveCount(0);
  await expect(trigger(page)).toHaveAttribute("aria-expanded", "false");

  await trigger(page).click();
  const sheet = page.getByRole("dialog", { name: "Sidebar" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveCSS("width", `${await rem(page, 18)}px`);
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await expect(sheet.getByRole("button", { name: "Overview" })).toBeVisible();
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
  await expect(trigger(page)).toBeFocused();
});
