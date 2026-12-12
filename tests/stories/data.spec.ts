import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The patterns that show data, in Chrome under each profile's policy: what
// depends on real layout and scrolling, which the unit tests cannot see.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

// Where the focused cell is, and where the grid's header and scrolling box
// are.
const where = (page: Page) =>
  page.evaluate(() => {
    const cell = document.activeElement!;
    const grid = cell.closest('[data-slot="data-grid"]')!;
    const head = grid.querySelector("thead")!.getBoundingClientRect();
    const box = grid.firstElementChild!.getBoundingClientRect();
    const at = cell.getBoundingClientRect();
    return {
      cell: cell.getAttribute("data-cell"),
      top: Math.round(at.top),
      bottom: Math.round(at.bottom),
      headTop: Math.round(head.top),
      headBottom: Math.round(head.bottom),
      boxTop: Math.round(box.top),
      boxBottom: Math.round(box.bottom),
    };
  });

test("a grid's header stays while its rows scroll, and the keys keep the cell in view", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-datagrid--thousand-rows");
  await page.keyboard.press("Tab");
  expect((await where(page)).cell).toBe("0:0");

  // To the last cell of the last row: the box scrolls both ways to show it.
  await page.keyboard.press("Control+End");
  let at = await where(page);
  expect(at.cell).toBe("999:11");
  expect(at.headTop).toBe(at.boxTop);
  expect(at.bottom).toBeLessThanOrEqual(at.boxBottom);

  // Back up a page, then a row at a time past the top of the box: the cell
  // the keys are on is never under the header, and the rows scroll by one
  // row, not by half a box.
  const keys = ["PageUp", ...Array.from({ length: 14 }, () => "ArrowUp"), "PageUp", "ArrowUp"];
  for (const key of keys) {
    const before = at.cell;
    await page.keyboard.press(key);
    at = await where(page);
    expect(at.cell, key).not.toBe(before);
    expect(at.top, `${key} to ${at.cell}`).toBeGreaterThanOrEqual(at.headBottom);
    expect(at.bottom, `${key} to ${at.cell}`).toBeLessThanOrEqual(at.boxBottom);
    expect(at.headTop).toBe(at.boxTop);
  }
  expect(at.top - at.headBottom).toBeLessThanOrEqual(1);
  // And down again: the cell comes to rest at the bottom of the box.
  for (let press = 0; press < 16; press += 1) await page.keyboard.press("ArrowDown");
  at = await where(page);
  expect(at.boxBottom - at.bottom).toBeLessThan(18);
  expect(at.bottom).toBeLessThanOrEqual(at.boxBottom);
  // A page is less than what fits, so the place is not lost.
  await page.keyboard.press("Control+End");
  await page.keyboard.press("PageUp");
  const row = Number((await where(page)).cell!.split(":")[0]);
  expect(row).toBeGreaterThan(980);
  expect(row).toBeLessThan(995);

  // The header is reached from the first row, at the top.
  await page.keyboard.press("Control+Home");
  await page.keyboard.press("ArrowUp");
  at = await where(page);
  expect(at.cell).toBe("-1:0");
  expect(at.top).toBe(at.boxTop);
});

test("a thousand rows are moved through without rendering them all again", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-datagrid--thousand-rows");
  await expect(page.locator('[data-slot="data-grid-row"]')).toHaveCount(1000);
  await page.keyboard.press("Tab");
  // What one press of an arrow key costs, with the rendering it causes, which
  // React does before the next task.
  const cost = await page.evaluate(async () => {
    const nextTask = () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(0);
      });
    const times: number[] = [];
    for (let press = 0; press < 60; press += 1) {
      const start = performance.now();
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      );
      await nextTask();
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return { median: times[30]!, cell: document.activeElement!.getAttribute("data-cell") };
  });
  expect(cost.cell).toBe("60:0");
  // Measured on a laptop: under half a millisecond when only the two rows
  // that changed are rendered, and over six when all thousand are. The line
  // is drawn between, with room for a slower machine.
  expect(cost.median).toBeLessThan(4);
});

test("a grid in a small box scrolls inside it, both ways", async ({ page, consoleUrl }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-datagrid--in-a-small-box");
  const sizes = await page.locator('[data-slot="data-grid"] > div').first().evaluate((box) => ({
    width: box.clientWidth,
    height: box.clientHeight,
    scrollWidth: box.scrollWidth,
    scrollHeight: box.scrollHeight,
  }));
  expect(sizes.scrollWidth).toBeGreaterThan(sizes.width);
  expect(sizes.scrollHeight).toBeGreaterThan(sizes.height);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});
