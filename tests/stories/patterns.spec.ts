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
    (id) => id.startsWith("patterns-") || id.startsWith("proving-pages-"),
  );
  expect(ids.length).toBeGreaterThan(30);
  expect(ids.filter((id) => id.startsWith("proving-pages-")).length).toBeGreaterThan(5);
  // Every story is opened, so the time this takes grows with the library.
  test.setTimeout(30_000 + ids.length * 2_000);
  await page.setViewportSize({ width: 390, height: 720 });
  const wide: string[] = [];
  for (const id of ids) {
    // Only the layout is looked at here. A story's own steps are run at the
    // usual width by stories.spec.ts, and some of them need that width.
    await page.goto("about:blank");
    await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
    await expect(page.locator("body")).toHaveAttribute("data-story", /^(done|failed)$/);
    const overflow = await page.evaluate(() => {
      // The reason a story's steps failed is printed in the page, on one
      // long line. It is not part of the pattern.
      document.getElementById("failure")?.remove();
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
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

test("a detail sheet's long body scrolls by keyboard between its title and its footer", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-detailsheet--long-content");
  const dialog = page.getByRole("dialog");
  const body = dialog.getByRole("group", { name: "Details" });
  await expect(body).toHaveAttribute("tabindex", "0");
  const footer = dialog.getByRole("button", { name: "Open run log" });
  const title = dialog.getByRole("heading", { level: 2 });
  const before = { title: (await title.boundingBox())!, footer: (await footer.boundingBox())! };

  await body.focus();
  await page.keyboard.press("End");
  await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  // The title and the footer have not moved, and the footer is in the window.
  expect((await title.boundingBox())!.y).toBe(before.title.y);
  expect((await footer.boundingBox())!.y).toBe(before.footer.y);
  expect(before.footer.y + before.footer.height).toBeLessThanOrEqual(720);
  // The long title wraps inside the sheet.
  const sheet = (await dialog.boundingBox())!;
  expect(before.title.x + before.title.width).toBeLessThanOrEqual(sheet.x + sheet.width);
});

test("a detail sheet whose body fits adds no stop to the Tab order", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-detailsheet--default");
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('[data-slot="detail-sheet-body"]')).not.toHaveAttribute("tabindex");
  await expect(dialog.getByRole("group", { name: "Details" })).toHaveCount(0);
});

test("master and detail sit side by side where there is room, and stack where not", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-masterdetail--default");
  const list = page.getByRole("list", { name: "Groups" });
  const detail = page.locator('[data-slot="master-detail-detail"]');
  let listBox = (await list.boundingBox())!;
  let detailBox = (await detail.boundingBox())!;
  expect(listBox.width).toBe(260);
  expect(detailBox.x).toBeGreaterThan(listBox.x + listBox.width);
  expect(detailBox.y).toBe(listBox.y);
  // A long name is cut inside its row.
  const long = (await list.getByRole("button").nth(3).boundingBox())!;
  expect(long.width).toBeLessThanOrEqual(listBox.width);

  // Choosing a row shows its details and marks it.
  await list.getByRole("button", { name: /finance/ }).click();
  await expect(list.getByRole("button", { name: /finance/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(page.getByRole("region", { name: "Members of finance" })).toBeVisible();

  await page.setViewportSize({ width: 600, height: 720 });
  listBox = (await list.boundingBox())!;
  detailBox = (await detail.boundingBox())!;
  expect(detailBox.x).toBe(listBox.x);
  expect(detailBox.y).toBeGreaterThan(listBox.y + listBox.height);
});

test("a form's summary is beside the form where there is room, and after it where not", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-formsummaryaside--beside-a-form");
  const summary = page.getByRole("complementary", { name: "Summary" });
  const form = page.getByRole("region", { name: "What to run" });
  let summaryBox = (await summary.boundingBox())!;
  let formBox = (await form.boundingBox())!;
  expect(summaryBox.width).toBe(320);
  expect(summaryBox.x).toBeGreaterThan(formBox.x + formBox.width);
  // Beside the first section. It keeps a rem from the top of the window,
  // which this bare page starts at, so it is not level with it.
  expect(summaryBox.y).toBeLessThan(formBox.y + formBox.height);
  await expect(summary).toHaveCSS("position", "sticky");

  await page.setViewportSize({ width: 700, height: 720 });
  summaryBox = (await summary.boundingBox())!;
  formBox = (await form.boundingBox())!;
  expect(summaryBox.x).toBe(formBox.x);
  const last = (await page.getByRole("region", { name: "Who to tell" }).boundingBox())!;
  expect(summaryBox.y).toBeGreaterThan(last.y + last.height);
});

test("a setting's control is beside its label where there is room, and under it where not", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-settingrow--controls");
  const control = page.getByRole("switch", { name: "SQL editor starts read-only" });
  const label = page.getByText("SQL editor starts read-only");
  let controlBox = (await control.boundingBox())!;
  let labelBox = (await label.boundingBox())!;
  expect(controlBox.x).toBeGreaterThan(labelBox.x + labelBox.width);

  await page.setViewportSize({ width: 390, height: 720 });
  controlBox = (await control.boundingBox())!;
  labelBox = (await label.boundingBox())!;
  expect(controlBox.x).toBe(labelBox.x);
  expect(controlBox.y).toBeGreaterThan(labelBox.y + labelBox.height);
});

test("the line between a workbench's panes resizes the side pane by dragging", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-workbenchlayout--with-bottom-pane");
  const side = page.getByRole("complementary", { name: "Tables" });
  const main = page.locator('[data-slot="workbench-main"]');
  const line = page.getByRole("separator", { name: "Resize Tables" });
  expect((await side.boundingBox())!.width).toBe(256);

  const at = (await line.boundingBox())!;
  const y = at.y + at.height / 2;
  await page.mouse.move(at.x, y);
  await page.mouse.down();
  await page.mouse.move(at.x + 60, y, { steps: 4 });
  await expect.poll(async () => (await side.boundingBox())!.width).toBe(316);
  await page.mouse.up();
  await expect(line).toHaveAttribute("aria-valuenow", "316");
  expect((await side.boundingBox())!.width).toBe(316);

  // It stops at its least and its most.
  await page.mouse.move(at.x + 60, y);
  await page.mouse.down();
  await page.mouse.move(0, y, { steps: 4 });
  await page.mouse.up();
  await expect(line).toHaveAttribute("aria-valuenow", "200");
  const least = (await line.boundingBox())!;
  await page.mouse.move(least.x, y);
  await page.mouse.down();
  await page.mouse.move(1200, y, { steps: 4 });
  await page.mouse.up();
  await expect(line).toHaveAttribute("aria-valuenow", "480");
  expect((await main.boundingBox())!.width).toBeGreaterThanOrEqual(320);
});

test("the line above a workbench's bottom pane resizes it, and the main pane keeps its least", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-workbenchlayout--with-bottom-pane");
  const bottom = page.getByRole("region", { name: "Results" });
  const main = page.locator('[data-slot="workbench-main"]');
  const line = page.getByRole("separator", { name: "Resize Results" });
  expect((await bottom.boundingBox())!.height).toBe(180);

  const at = (await line.boundingBox())!;
  const x = at.x + at.width / 2;
  await page.mouse.move(x, at.y);
  await page.mouse.down();
  await page.mouse.move(x, at.y - 50, { steps: 4 });
  await page.mouse.up();
  await expect(line).toHaveAttribute("aria-valuenow", "230");
  expect((await bottom.boundingBox())!.height).toBe(230);

  // Dragged to the top, it leaves the main pane 120 pixels.
  const now = (await line.boundingBox())!;
  await page.mouse.move(x, now.y);
  await page.mouse.down();
  await page.mouse.move(x, 0, { steps: 4 });
  await page.mouse.up();
  expect(Math.round((await main.boundingBox())!.height)).toBe(120);
});

test("a workbench without room stacks its panes and offers no side resize", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, consoleUrl, "patterns-workbenchlayout--narrow");
  const side = (await page.getByRole("complementary", { name: "Tables" }).boundingBox())!;
  const main = (await page.locator('[data-slot="workbench-main"]').boundingBox())!;
  expect(main.x).toBe(side.x);
  expect(main.y).toBeGreaterThanOrEqual(side.y + side.height);
  expect(main.width).toBe(side.width);
  await expect(page.getByRole("separator", { name: "Resize Tables" })).toHaveCount(0);
  await expect(page.getByRole("separator", { name: "Resize Results" })).toBeVisible();
});

test("on a narrow page a wide table scrolls inside its section", async ({ page, consoleUrl }) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "proving-pages-project-settings--default");
  const section = page.getByRole("region", { name: "Services" });
  const services = (await section.boundingBox())!;
  expect(services.x + services.width).toBeLessThanOrEqual(390);
  // The table is wider than the section, and its own container scrolls.
  const scroller = section.getByRole("group", { name: "Table, scrolls sideways" });
  const sizes = await scroller.evaluate((element) => ({
    scroll: element.scrollWidth,
    client: element.clientWidth,
  }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client);
  await expect(scroller).toHaveAttribute("tabindex", "0");
  // Every section is as wide as the first.
  const general = (await page.getByRole("region", { name: "General" }).boundingBox())!;
  expect(services.width).toBe(general.width);
});
