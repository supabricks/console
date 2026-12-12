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

test("selecting text in a row that opens does not open it, and its menu's items do not either", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-datatable--rows-that-open");
  // The story has chosen "staging" by its button.
  const chosen = page.getByRole("status");
  await expect(chosen).toHaveText("staging");

  // Drag across a cell's text, as one does to copy it.
  const compute = (await page.getByText("4 vCPU, 16 GB").boundingBox())!;
  await page.mouse.move(compute.x + 1, compute.y + compute.height / 2);
  await page.mouse.down();
  await page.mouse.move(compute.x + compute.width - 1, compute.y + compute.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toContain("vCPU");
  await expect(chosen).toHaveText("staging");

  // The menu is drawn outside the row, but its clicks come to the row
  // through React all the same.
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await page.getByRole("button", { name: "Actions for analytics" }).click();
  await page.getByRole("menuitem", { name: "Resize compute" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(chosen).toHaveText("staging");

  // A plain click on the same cell does choose it.
  await page.getByText("4 vCPU, 16 GB").click();
  await expect(chosen).toHaveText("analytics");
});

test("a table too wide for a narrow page scrolls inside its box, and its toolbar wraps", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-datatable--list");
  const box = page.locator('[data-slot="table-container"]');
  const sizes = await box.evaluate((element) => ({
    width: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(sizes.scrollWidth).toBeGreaterThan(sizes.width);
  // A box that scrolls can be reached and scrolled with the keyboard.
  await expect(box).toHaveAttribute("tabindex", "0");
  await box.focus();
  for (let press = 0; press < 25; press += 1) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Actions for checkout" })).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);

  await open(page, consoleUrl, "patterns-listtoolbar--narrow");
  const toolbar = (await page.locator('[data-slot="list-toolbar"]').boundingBox())!;
  for (const name of ["Action type", "Outcome"]) {
    const part = (await page.getByRole("combobox", { name }).boundingBox())!;
    expect(part.x + part.width).toBeLessThanOrEqual(toolbar.x + toolbar.width + 0.5);
  }
  const action = (await page.getByRole("button", { name: "Export" }).boundingBox())!;
  expect(action.x + action.width).toBeLessThanOrEqual(toolbar.x + toolbar.width + 0.5);
  expect(toolbar.height).toBeGreaterThan(100);
});

test("labels and values keep to their columns, and what leads a row list has one width", async ({
  page,
  consoleUrl,
}) => {
  const lefts = (selector: string) =>
    page.locator(selector).evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().left)));

  // The grid: every value starts where the others do, after the longest
  // label, and a long value wraps inside the box.
  await open(page, consoleUrl, "patterns-keyvaluelist--long-values");
  const values = await lefts("dd");
  expect(new Set(values).size).toBe(1);
  const widest = Math.max(
    ...(await page.locator("dt").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().right))),
  );
  expect(values[0]).toBeGreaterThan(widest);
  const list = (await page.locator("dl").boundingBox())!;
  for (const value of await page.locator("dd").all()) {
    const at = (await value.boundingBox())!;
    expect(at.x + at.width).toBeLessThanOrEqual(list.x + list.width + 0.5);
    expect(at.height).toBeGreaterThan(30);
  }

  // The rows: the labels have the width asked for, 12rem.
  await open(page, consoleUrl, "patterns-keyvaluelist--rows-in-a-section");
  const rem = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  const widths = await page
    .locator("dt")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().width));
  expect(widths).toEqual([12 * rem, 12 * rem, 12 * rem]);

  // The row list: times of different lengths leave the text in one column.
  await open(page, consoleUrl, "patterns-rowlist--when-and-what");
  const leads = await page
    .locator('[data-slot="row-list-lead"]')
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().width));
  expect(leads).toEqual([3.5 * rem, 3.5 * rem, 3.5 * rem]);

  // A truncated title is cut short on its one line; its row is no taller.
  await open(page, consoleUrl, "patterns-rowlist--links");
  const rows = await page
    .getByRole("link")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
  expect(new Set(rows).size).toBe(1);
  const long = page.getByText("Revenue by region", { exact: false });
  expect(await long.evaluate((title) => title.scrollWidth > title.clientWidth)).toBe(true);
});

test("a timeline's line runs from each mark to the next and stops at the last", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-timeline--failed");
  const marks = await page
    .locator('[data-slot="timeline-mark"]')
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
  const lines = await page
    .locator('[data-slot="timeline-item"] > span > span[aria-hidden]')
    .evaluateAll((all) =>
      all.map((one) => ({
        shown: getComputedStyle(one).display !== "none",
        rect: one.getBoundingClientRect().toJSON() as DOMRect,
      })),
    );
  expect(marks).toHaveLength(4);
  expect(lines.map((line) => line.shown)).toEqual([true, true, true, false]);
  for (const [index, line] of lines.slice(0, 3).entries()) {
    // From under its own mark to the top of the next, with no gap, and
    // under the middle of the mark.
    expect(Math.abs(line.rect.top - marks[index]!.bottom)).toBeLessThanOrEqual(1);
    expect(Math.abs(line.rect.bottom - marks[index + 1]!.top)).toBeLessThanOrEqual(1.5);
    const middle = marks[index]!.left + marks[index]!.width / 2;
    expect(Math.abs(line.rect.left + line.rect.width / 2 - middle)).toBeLessThanOrEqual(1);
  }
  // The server's message keeps its line break and wraps inside the list.
  const error = page.locator('[data-slot="timeline-error"]');
  expect(await error.evaluate((box) => getComputedStyle(box).whiteSpace)).toBe("pre-wrap");
  const list = (await page.getByRole("list", { name: "Load" }).boundingBox())!;
  const at = (await error.boundingBox())!;
  expect(at.x + at.width).toBeLessThanOrEqual(list.x + list.width + 0.5);
});

test("a tree's rows step in by their level, a long name gives way last, and the keys work in a browser", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-tree--chosen-and-open");
  const left = (name: string) =>
    page
      .getByRole("treeitem", { name, exact: true })
      .locator("span.truncate")
      .first()
      .evaluate((label) => label.getBoundingClientRect().left);
  // A row without an icon starts its label where a row with one starts
  // its icon, so a deeper level is always further in.
  expect(await left("orders")).toBeGreaterThan(await left("Tables 3"));
  const rows = await page
    .getByRole("treeitem")
    .evaluateAll((all) => all.map((row) => Number.parseFloat(getComputedStyle(row).paddingLeft)));
  expect(rows.slice(0, 3)).toEqual([6, 20, 34]);

  // The whole row is the target, to the tree's edge.
  const tree = (await page.getByRole("tree").boundingBox())!;
  const row = (await page.getByRole("treeitem", { name: "customers" }).boundingBox())!;
  expect(row.width).toBeCloseTo(tree.width, 0);
  await page.mouse.click(tree.x + tree.width - 6, row.y + row.height / 2);
  await expect(page.getByRole("treeitem", { name: "customers" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // The keys, in a real browser: focus is visible on the row moved to.
  await page.keyboard.press("ArrowDown");
  const focused = page.getByRole("treeitem", { name: "order_items" });
  await expect(focused).toBeFocused();
  expect(await focused.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
  await page.keyboard.press("ArrowRight");
  await expect(focused).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("treeitem", { name: "sku text" })).toBeVisible();

  // A long name is cut short, and so is what follows it; neither pushes
  // the row past the tree.
  await open(page, consoleUrl, "patterns-tree--long-names");
  const wide = (await page.getByRole("tree").boundingBox())!;
  for (const one of await page.getByRole("treeitem").all()) {
    const at = (await one.boundingBox())!;
    expect(at.x + at.width).toBeLessThanOrEqual(wide.x + wide.width + 0.5);
  }
  const column = page.getByRole("treeitem", { name: /^region_and_territory_code/ });
  const parts = await column.evaluate((element) =>
    [...element.querySelectorAll("span.truncate")].map((part) => part.getBoundingClientRect().width),
  );
  const whole = (await column.boundingBox())!.width;
  expect(parts[1]!).toBeLessThanOrEqual(whole * 0.4 + 0.5);
  expect(parts[0]!).toBeGreaterThan(60);
});

test("a flow runs in one line where there is room, and from top to bottom where there is not", async ({
  page,
  consoleUrl,
}) => {
  const boxes = (slot: string) =>
    page
      .locator(`[data-slot="${slot}"]`)
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));

  await open(page, consoleUrl, "patterns-flowdiagram--pipeline");
  let nodes = await boxes("flow-node");
  let lines = await boxes("flow-edge-line");
  expect(nodes).toHaveLength(3);
  // One line: each node right of the one before, all centred on one height,
  // and each of the width the nodes share.
  for (let at = 1; at < nodes.length; at += 1) {
    expect(nodes[at]!.left).toBeGreaterThan(nodes[at - 1]!.right);
    const middle = (node: DOMRect) => node.top + node.height / 2;
    expect(Math.abs(middle(nodes[at]!) - middle(nodes[0]!))).toBeLessThanOrEqual(1);
    expect(nodes[at]!.width).toBe(nodes[0]!.width);
  }
  // Each edge's line lies between its two nodes and runs across.
  for (const [at, line] of lines.entries()) {
    expect(line.width).toBeGreaterThan(60);
    expect(line.height).toBeLessThanOrEqual(1.5);
    expect(line.left).toBeGreaterThan(nodes[at]!.right);
    expect(line.right).toBeLessThan(nodes[at + 1]!.left);
  }

  await open(page, consoleUrl, "patterns-flowdiagram--narrow");
  nodes = await boxes("flow-node");
  lines = await boxes("flow-edge-line");
  for (let at = 1; at < nodes.length; at += 1) {
    expect(nodes[at]!.top).toBeGreaterThan(nodes[at - 1]!.bottom);
    expect(nodes[at]!.left).toBe(nodes[0]!.left);
  }
  for (const [at, line] of lines.entries()) {
    expect(line.height).toBeGreaterThan(20);
    expect(line.top).toBeGreaterThanOrEqual(nodes[at]!.bottom);
    expect(line.bottom).toBeLessThanOrEqual(nodes[at + 1]!.top);
  }
  // A stopped edge's line is broken, not solid.
  const styles = await page
    .locator('[data-slot="flow-edge-line"]')
    .evaluateAll((all) =>
      all.map((one) => {
        const style = getComputedStyle(one);
        return style.borderLeftWidth === "0px" ? "solid fill" : style.borderLeftStyle;
      }),
    );
  expect(styles).toEqual(["solid fill", "dashed"]);

  // The same diagram follows the page's width.
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, consoleUrl, "patterns-flowdiagram--pipeline");
  nodes = await boxes("flow-node");
  expect(nodes[1]!.top).toBeGreaterThan(nodes[0]!.bottom);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});

test("a page of data keeps its parts in their places, wide and narrow", async ({ page, consoleUrl }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, consoleUrl, "proving-pages-pipeline-detail--blocked");
  const box = async (selector: string, nth = 0) =>
    (await page.locator(selector).nth(nth).boundingBox())!;

  // The flow is one line, and the two charts are side by side.
  const nodes = page.locator('[data-slot="flow-node"]');
  expect((await nodes.nth(2).boundingBox())!.x).toBeGreaterThan(
    (await nodes.nth(0).boundingBox())!.x + 400,
  );
  const first = await box('[data-slot="metric-chart"]', 0);
  const second = await box('[data-slot="metric-chart"]', 1);
  expect(second.x).toBeGreaterThan(first.x + first.width);
  expect(second.y).toBe(first.y);
  expect(second.width).toBeCloseTo(first.width, 0);

  // A list of labels and values beside something taller keeps its rows
  // together: it does not spread them over the height.
  const labels = await page
    .getByRole("region", { name: "Settings" })
    .locator("dt")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top));
  expect(labels).toHaveLength(5);
  for (let at = 1; at < labels.length; at += 1) {
    expect(labels[at]! - labels[at - 1]!).toBeLessThan(32);
  }

  // The failed step's reason is under its step, and the meter is past its mark.
  const steps = page.getByRole("list", { name: "Steps of run_9f31" });
  await expect(steps.getByRole("listitem").nth(2)).toContainText("Failed: Commit the table version");
  await expect(page.getByRole("meter", { name: "Changes kept in PostgreSQL" })).toHaveAttribute(
    "aria-valuetext",
    /Past the mark/,
  );

  // Narrow: the flow and the charts are stacked and nothing widens the page.
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, consoleUrl, "proving-pages-pipeline-detail--blocked");
  expect((await nodes.nth(1).boundingBox())!.y).toBeGreaterThan(
    (await nodes.nth(0).boundingBox())!.y + 40,
  );
  expect((await box('[data-slot="metric-chart"]', 1)).y).toBeGreaterThan(
    (await box('[data-slot="metric-chart"]', 0)).y + 100,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});

test("a workbench holds a tree, an editor and a grid, each scrolling for itself", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, consoleUrl, "proving-pages-sql-workbench--default");
  const tree = page.getByRole("tree", { name: "Objects in checkout" });
  const editor = page.getByRole("textbox", { name: "SQL statement" });
  const grid = page.getByRole("grid", { name: "Result of the statement" });
  const [treeBox, editorBox, gridBox] = [
    (await tree.boundingBox())!,
    (await editor.boundingBox())!,
    (await grid.boundingBox())!,
  ];
  // The tree is at the left; the editor is beside it, above the grid.
  expect(editorBox.x).toBeGreaterThan(treeBox.x + treeBox.width);
  expect(gridBox.x).toBeGreaterThan(treeBox.x + treeBox.width);
  expect(gridBox.y).toBeGreaterThan(editorBox.y + 40);

  // The page does not scroll: forty rows scroll inside the grid's pane.
  const page_ = await page.evaluate(() => ({
    tall: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(page_.wide).toBe(0);
  const scroller = await grid.evaluate((element) => {
    let at: HTMLElement | null = element as HTMLElement;
    while (at && at.scrollHeight <= at.clientHeight + 1) at = at.parentElement;
    return at ? { scroll: at.scrollHeight, client: at.clientHeight, tag: at.tagName } : null;
  });
  expect(scroller).not.toBeNull();
  expect(scroller!.tag).not.toBe("HTML");
  expect(scroller!.tag).not.toBe("BODY");

  // The search narrows the tree to what matches, with what is above it.
  await page.getByRole("textbox", { name: "Search objects" }).fill("item");
  await expect(tree.getByRole("treeitem")).toHaveText([/^public/, /^Tables/, /^order_items/]);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(tree.getByRole("treeitem", { name: "customers" })).toBeVisible();

  // A click in the tree chooses a table; the keys move through it; and
  // Tab goes on to the editor's pane, not to the next row.
  await tree.getByRole("treeitem", { name: "customers" }).click();
  await expect(tree.getByRole("treeitem", { name: "customers" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowDown");
  await expect(tree.getByRole("treeitem", { name: "order_items" })).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await tree.evaluate((element) => element.contains(document.activeElement))).toBe(false);
});
