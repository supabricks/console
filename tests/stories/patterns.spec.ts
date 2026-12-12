import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The patterns in Chrome under each profile's policy: what depends on real
// layout, which the unit tests cannot see.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

const box = async (page: Page, selector: string, index = 0) =>
  (await page.locator(selector).nth(index).boundingBox())!;

test("no pattern makes a narrow page scroll sideways", async ({ page, consoleUrl }) => {
  await page.goto(consoleUrl);
  const ids = (JSON.parse((await page.locator("#stories").textContent()) ?? "[]") as string[]).filter(
    (id) => id.startsWith("patterns-"),
  );
  expect(ids.length).toBeGreaterThan(30);
  await page.setViewportSize({ width: 390, height: 720 });
  const wide: string[] = [];
  for (const id of ids) {
    await open(page, consoleUrl, id);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) wide.push(`${id} is ${overflow}px too wide`);
  }
  expect(wide).toEqual([]);
});

test("a stat strip is four wide where it has room and two wide where not", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-statstrip--four-up");
  const tops = async () =>
    page.locator('[data-slot="stat"]').evaluateAll((stats) =>
      stats.map((stat) => Math.round(stat.getBoundingClientRect().top)),
    );
  expect(new Set(await tops()).size).toBe(1);

  // The strip follows its own width, so a narrow window makes it two wide.
  await page.setViewportSize({ width: 600, height: 720 });
  const narrow = await tops();
  expect(narrow[0]).toBe(narrow[1]);
  expect(narrow[2]).toBe(narrow[3]);
  expect(narrow[2]).toBeGreaterThan(narrow[0]!);
});

test("a value too wide for its column does not run into the next stat", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-statstrip--narrow");
  const first = await box(page, '[data-slot="stat"]', 0);
  const second = await box(page, '[data-slot="stat"]', 1);
  const value = await box(page, '[data-slot="stat"] dd .tabular', 0);
  const spark = await box(page, '[data-slot="sparkline"]', 0);
  expect(value.x + value.width).toBeLessThanOrEqual(first.x + first.width);
  expect(spark.x + spark.width).toBeLessThanOrEqual(second.x);
  // The sparkline has moved under the value.
  expect(spark.y).toBeGreaterThanOrEqual(value.y + value.height);
});

test("a row of tabs that does not fit scrolls, and shows the current tab", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-routetabs--overflowing");
  const row = page.getByRole("navigation", { name: "Database" }).getByRole("list");
  const sizes = await row.evaluate((list) => ({
    scroll: list.scrollWidth,
    client: list.clientWidth,
    left: list.scrollLeft,
  }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client);
  expect(sizes.left).toBeGreaterThan(0);
  const rowBox = (await row.boundingBox())!;
  const current = (await page.getByRole("link", { name: "Operations" }).boundingBox())!;
  expect(current.x).toBeGreaterThanOrEqual(rowBox.x - 0.5);
  expect(current.x + current.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 0.5);
  // The first tab is scrolled out of the row, not out of the page.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("the current tab's line lies on the row's hairline", async ({ page, consoleUrl }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-routetabs--default");
  const nav = (await page.getByRole("navigation", { name: "Database" }).boundingBox())!;
  const link = page.getByRole("link", { name: "Overview" });
  await expect(link).toHaveAttribute("aria-current", "page");
  const line = await link.evaluate((element) => {
    const style = getComputedStyle(element, "::after");
    const rect = element.getBoundingClientRect();
    return { bottom: rect.bottom, height: style.height, opacity: style.opacity };
  });
  // The line is an eighth of a rem thick, as under the tabs of the Tabs
  // primitive.
  const eighth = await page.evaluate(
    () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 8,
  );
  expect(line.height).toBe(`${eighth}px`);
  expect(line.opacity).toBe("1");
  expect(Math.abs(line.bottom - (nav.y + nav.height))).toBeLessThan(0.5);
  // Another tab has no line.
  const other = await page
    .getByRole("link", { name: "Branches" })
    .evaluate((element) => getComputedStyle(element, "::after").opacity);
  expect(other).toBe("0");
});
