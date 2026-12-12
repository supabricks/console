import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The chart and the meters in Chrome under each profile's policy. The chart
// is Recharts, which measures and draws at run time: the fixtures fail a
// test whose page breaks the policy, so each of these is a test of that too.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

const plot = (page: Page) => page.locator('[data-slot="metric-chart"] svg.recharts-surface');
const readout = (page: Page) => page.locator('[data-slot="metric-chart-readout"]');

test("a chart is drawn without a <style> element, with round marks on its axis and none cut off", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-metricchart--large-values");
  await expect(plot(page)).toBeVisible();
  expect(await page.locator("style").count()).toBe(0);

  const marks = page.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await expect(marks).toHaveText(["0", "500K", "1M", "1.5M"]);
  const surface = (await plot(page).boundingBox())!;
  for (const mark of await marks.all()) {
    const at = (await mark.boundingBox())!;
    expect(at.x).toBeGreaterThanOrEqual(surface.x);
    expect(at.y).toBeGreaterThanOrEqual(surface.y - 0.5);
  }
  // The line is drawn, in its series' colour, inside the plot.
  const line = page.locator(".recharts-line-curve");
  await expect(line).toHaveAttribute("stroke", "var(--oltp)");
  const drawn = (await line.boundingBox())!;
  expect(drawn.width).toBeGreaterThan(300);
  expect(drawn.y + drawn.height).toBeLessThanOrEqual(surface.y + surface.height);

  await open(page, consoleUrl, "patterns-metricchart--line-with-a-target");
  await expect(page.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")).toHaveText([
    "0",
    "10",
    "20",
    "30",
    "40",
  ]);
  await expect(page.locator(".recharts-reference-line-line")).toHaveCount(1);
});

test("a font that arrives late does not leave the axis measured in the font before it", async ({
  page,
  consoleUrl,
}) => {
  // Where the plot begins, once the page's fonts are in.
  const plotLeft = async () => {
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(() => {
      const surface = document
        .querySelector('[data-slot="metric-chart"] svg.recharts-surface')!
        .getBoundingClientRect();
      const grid = document.querySelector(".recharts-cartesian-grid")!.getBoundingClientRect();
      const marks = [
        ...document.querySelectorAll(
          ".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value",
        ),
      ].map((mark) => mark.getBoundingClientRect().x - surface.x);
      return { plot: grid.x - surface.x, nearest: Math.min(...marks) };
    });
  };
  // The fonts come a second after everything else: the chart is drawn in
  // the font the browser falls back to.
  await page.route("**/*.woff2", async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await open(page, consoleUrl, "patterns-metricchart--large-values");
  await expect(plot(page)).toBeVisible();
  await expect.poll(async () => (await plotLeft()).nearest).toBeLessThan(1.5);
  const late = await plotLeft();

  await page.unroute("**/*.woff2");
  await open(page, consoleUrl, "patterns-metricchart--large-values");
  await expect(plot(page)).toBeVisible();
  await expect.poll(async () => (await plotLeft()).plot).toBe(late.plot);
  const prompt = await plotLeft();
  // The longest mark starts at the chart's edge either way, and is whole.
  expect(prompt.nearest).toBeCloseTo(late.nearest, 1);
  expect(prompt.nearest).toBeGreaterThanOrEqual(0);
});

test("the pointer reads out every series at a moment, and the chart fits a narrow page", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-metricchart--two-series");
  await expect(readout(page)).toHaveCount(0);
  const surface = (await plot(page).boundingBox())!;
  // Nowhere near either line: the pointer finds the moment, not a mark.
  await page.mouse.move(surface.x + surface.width * 0.6, surface.y + 12);
  await expect(readout(page)).toBeVisible();
  const said = await readout(page).innerText();
  expect(said).toMatch(/^Oct \d+\n/);
  expect(said).toMatch(/[\d.]+ GB\s+PostgreSQL, history and branches/);
  expect(said).toMatch(/[\d.]+ GB\s+Analytical tables/);
  await page.mouse.move(0, 0);
  await expect(readout(page)).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-metricchart--two-series");
  const figure = (await page.getByRole("figure").boundingBox())!;
  const narrow = (await plot(page).boundingBox())!;
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(figure.x + figure.width);
  expect(narrow.width).toBeGreaterThan(250);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});

test("the keyboard reaches the chart and the arrow keys read it moment by moment", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-metricchart--area");
  await page.keyboard.press("Tab");
  await expect(plot(page)).toBeFocused();
  await expect(plot(page)).toHaveAccessibleName(/^Rows published per second, last hour\. Use the/);
  await page.keyboard.press("ArrowRight");
  await expect(readout(page)).toBeVisible();
  const first = await readout(page).innerText();
  await page.keyboard.press("ArrowRight");
  await expect(readout(page)).not.toHaveText(first);
  expect(await readout(page).innerText()).toMatch(/^13:\d\d\n[\d.]+ rows\/s\s+Rows$/);
});

test("a stacked bar's parts are as wide as their share, with a gap between them", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-meters--stacked");
  const bar = (await page.getByRole("img").boundingBox())!;
  const parts = await page
    .locator('[data-slot="stacked-bar-part"]')
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
  // Four parts: the fifth is nothing and is not drawn.
  expect(parts).toHaveLength(4);
  // 61.2 GB of a 200 GB disk, less the gaps the parts give up between them.
  expect(parts[0]!.width / bar.width).toBeGreaterThan(0.29);
  expect(parts[0]!.width / bar.width).toBeLessThan(0.31);
  for (let at = 1; at < parts.length; at += 1) {
    expect(parts[at]!.left - parts[at - 1]!.right).toBeCloseTo(2, 0);
  }
  // 0.4 GB is under a pixel of the bar; it is drawn all the same.
  expect(parts[2]!.width).toBeGreaterThanOrEqual(2);
  expect(parts[3]!.right).toBeLessThan(bar.x + bar.width - 50);

  // A meter's mark is where its value is on the bar.
  await open(page, consoleUrl, "patterns-meters--meter-past-its-mark");
  const meter = (await page.getByRole("meter").boundingBox())!;
  const mark = (await page.locator('[data-slot="meter-mark"]').boundingBox())!;
  expect((mark.x - meter.x) / meter.width).toBeCloseTo(0.8, 2);
  const fill = (await page.locator('[data-slot="meter-fill"]').boundingBox())!;
  expect(fill.width / meter.width).toBeCloseTo(58 / 64, 2);
});
