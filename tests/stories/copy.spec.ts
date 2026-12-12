import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The copy controls in Chrome, with the browser's own clipboard, under each
// profile's policy.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

const PASSWORD = "npg_example_T4kq9WzLm2Xc";

test("a covered secret is not in the page, and the copy is the whole value all the same", async ({
  page,
  consoleUrl,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(consoleUrl).origin,
  });
  await open(page, consoleUrl, "patterns-copy--field-with-a-secret");
  expect(await page.locator("body").innerHTML()).not.toContain(PASSWORD);

  const copy = page.getByRole("button", { name: "Copy connection string" });
  await copy.click();
  await expect(copy).toHaveAttribute("data-copied", "");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `postgresql://app_owner:${PASSWORD}@127.0.0.1:5432/checkout?options=branch%3Dmain`,
  );
  // The tick goes again.
  await expect(copy).not.toHaveAttribute("data-copied", "", { timeout: 3000 });

  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByRole("group", { name: "Connection string" })).toContainText(PASSWORD);
});

test("a long value is cut short on one line, and long code wraps on a narrow page", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-copy--field");
  const values = page.locator('[data-slot="copy-field-value"]');
  const long = values.nth(1);
  expect(await long.evaluate((value) => value.scrollWidth > value.clientWidth)).toBe(true);
  expect(await long.evaluate((value) => getComputedStyle(value).textOverflow)).toBe("ellipsis");
  // Cut short or not, the fields are one height.
  const heights = await page
    .getByRole("group")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
  expect(new Set(heights).size).toBe(1);

  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-copy--snippets");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await page.getByRole("tab", { name: "Node.js" }).click();
  expect(await overflow()).toBe(0);
  // Nothing in the code is out of reach: it does not scroll sideways.
  const code = page.locator('[data-slot="code-view"]');
  expect(await code.evaluate((view) => view.scrollWidth - view.clientWidth)).toBe(0);
  // The code's first line leaves room for the buttons over it.
  const buttons = (await page.getByRole("button", { name: "Show password" }).boundingBox())!;
  const first = await code.evaluate((view) => {
    const range = document.createRange();
    range.selectNodeContents(view);
    const line = range.getClientRects()[0]!;
    return { right: line.right, top: line.top };
  });
  expect(first.right).toBeLessThanOrEqual(buttons.x);
});
