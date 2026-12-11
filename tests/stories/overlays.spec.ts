import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The fixes that replace what the libraries would do with a <style> element
// have their effect, in a real browser, under the policy. stories.spec.ts
// shows that nothing is refused; this shows that the page still behaves.

async function open(page: Page, url: string, id: string) {
  await page.goto(`${url}#${id}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

test("an open dialog locks the page's scrolling, and releases it when it closes", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-dialog--open");
  await expect(page.getByRole("dialog", { name: "Rename branch" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(1);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
  expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(0);
  await expect(page.getByRole("button", { name: "Rename branch" })).toBeFocused();
});

test("an open select hides its list's scrollbar and still scrolls", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-select--long-list");
  const viewport = page.locator("[data-radix-select-viewport]");
  await expect(viewport).toHaveCSS("scrollbar-width", "none");
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  await page.keyboard.press("End");
  await expect(page.getByRole("option", { name: "public.table_40" })).toBeFocused();
  await expect(page.getByRole("option", { name: "public.table_40" })).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Table" })).toHaveText("public.table_40");
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
});

test("an open sheet locks the page's scrolling and releases it when it closes", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-sheet--right");
  await expect(page.getByRole("dialog", { name: "Run 4,812" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

  await page.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
  await expect(page.getByRole("button", { name: "Show run 4,812" })).toBeFocused();
});

test("an open menu locks the page's scrolling, and its submenu opens beside it", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-dropdownmenu--submenu");
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  const item = page.getByRole("menuitem", { name: "Project checkout" });
  await expect(item).toBeVisible();
  const parent = await page.getByRole("menuitem", { name: "Move to" }).boundingBox();
  const child = await item.boundingBox();
  expect(child!.x).toBeGreaterThan(parent!.x + parent!.width - 8);

  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
});

test("a popover is placed beside its trigger and does not lock the page", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-popover--open");
  const popover = page.getByRole("dialog", { name: "Autosuspend" });
  await expect(popover).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "visible");
  const trigger = await page.getByRole("button", { name: "Autosuspend" }).boundingBox();
  const box = await popover.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(trigger!.y + trigger!.height);
});
