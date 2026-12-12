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

test("the search dialog names its highlighted option, and returns focus when it closes", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-command--as-dialog");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await expect(dialog).toBeVisible();
  const field = dialog.getByRole("combobox", { name: "Search" });
  await expect(field).toBeFocused();

  // The option Enter would choose, from the start and as a search narrows.
  const active = () =>
    field.evaluate(
      (input) =>
        document.getElementById(input.getAttribute("aria-activedescendant") ?? "")?.textContent ??
        null,
    );
  await expect.poll(active).toBe("Overview");
  await field.fill("ma");
  await expect.poll(active).toBe("main");
  await field.fill("");
  await expect.poll(active).toBe("Overview");
  await page.keyboard.press("ArrowDown");
  await expect.poll(active).toContain("Settings");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open search" })).toBeFocused();
  // Closed, it leaves no hidden title in the page.
  await expect(page.getByText("Jump to a page, a database or a branch")).toHaveCount(0);
});

test("a toast has the look of sonner's stylesheet, which is part of the build", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "primitives-toaster--with-description");
  const toast = page.getByRole("region").getByRole("listitem");
  await expect(toast).toContainText("Exported 1,204 entries");
  // The rules sonner would have added at run time: the list is fixed to a
  // corner of the window, and the toast is drawn with the console's tokens.
  await expect(page.locator("[data-sonner-toaster]")).toHaveCSS("position", "fixed");
  await expect(toast).toHaveCSS("opacity", "1");
  const box = await toast.boundingBox();
  const size = page.viewportSize()!;
  expect(box!.x + box!.width).toBeGreaterThan(size.width - 80);
  expect(box!.y + box!.height).toBeGreaterThan(size.height - 80);
  const colours = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.background = "var(--popover)";
    document.body.append(probe);
    const popover = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const item = document.querySelector("[data-sonner-toast]");
    return {
      popover,
      toast: item ? getComputedStyle(item).backgroundColor : null,
      font: item ? getComputedStyle(item).fontFamily : null,
      pageFont: getComputedStyle(document.body).fontFamily,
    };
  });
  expect(colours.toast).toBe(colours.popover);
  // In the console's typeface, not the system font sonner sets.
  expect(colours.font).toBe(colours.pageFont);
});
