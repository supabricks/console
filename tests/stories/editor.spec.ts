import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The code editor in Chrome under each profile's policy: real typing, the
// colours, and where its rules come from. The fixtures fail a test whose
// page breaks the policy, so each of these is also a test of that.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

const editor = (page: Page) => page.getByRole("textbox", { name: "SQL statement" });

test("the editor's rules arrive in a stylesheet made by script, not in a <style> element", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-codeeditor--sql");
  await expect(editor(page)).toBeVisible();
  expect(await page.locator("style").count()).toBe(0);
  const adopted = await page.evaluate(() =>
    document.adoptedStyleSheets.map((sheet) => sheet.cssRules.length),
  );
  // CodeMirror's own rules and the editor's theme: some dozens of rules.
  expect(Math.max(...adopted)).toBeGreaterThan(40);

  // And they are in force: the theme sets the face, the size and the line
  // numbers' gutter.
  const look = await page.evaluate(() => {
    const scroller = getComputedStyle(document.querySelector(".cm-scroller")!);
    const gutters = getComputedStyle(document.querySelector(".cm-gutters")!);
    return {
      family: scroller.fontFamily,
      ligatures: scroller.fontFeatureSettings,
      size: getComputedStyle(document.querySelector(".cm-editor")!).fontSize,
      rule: gutters.borderRightWidth,
    };
  });
  expect(look.family).toContain("JetBrains Mono");
  expect(look.ligatures).toContain('"calt" 0');
  expect(look.size).toBe("13px");
  expect(look.rule).toBe("1px");
});

test("typing is highlighted as it is typed, and the theme's colours are the tokens'", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-codeeditor--empty");
  await expect(page.getByText("Write a statement, then press Ctrl Enter to run it")).toBeVisible();
  await editor(page).click();
  await page.keyboard.type("select 'a' from t -- x");
  await expect(editor(page)).toHaveText("select 'a' from t -- x");
  await expect(page.getByText("Write a statement, then press Ctrl Enter to run it")).toHaveCount(0);

  const colour = (text: string) =>
    editor(page)
      .locator("span", { hasText: text })
      .first()
      .evaluate((span) => getComputedStyle(span).color);
  const token = (name: string) =>
    page.evaluate((property) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${property})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    }, name);
  expect(await colour("select")).toBe(await token("--primary"));
  expect(await colour("'a'")).toBe(await token("--success"));
  expect(await colour("-- x")).toBe(await token("--muted-foreground"));
});

test("Tab indents, and Escape then Tab leaves the editor", async ({ page, consoleUrl }) => {
  await open(page, consoleUrl, "patterns-codeeditor--empty");
  await editor(page).click();
  await page.keyboard.type("a");
  await page.keyboard.press("Home");
  await page.keyboard.press("Tab");
  await expect(editor(page)).toBeFocused();
  expect(await editor(page).evaluate((box) => box.textContent)).toBe("  a");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(editor(page)).not.toBeFocused();
});

test("names are offered as they are typed, and Enter takes one", async ({ page, consoleUrl }) => {
  await open(page, consoleUrl, "patterns-codeeditor--completions");
  // The story has typed "ord" and opened the list.
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  await expect(list.getByRole("option").first()).toHaveText("order_itemstable");
  // The list may be taller than the editor: it is not cut off by its box.
  const box = (await page.locator('[data-slot="code-editor"]').boundingBox())!;
  const at = (await list.boundingBox())!;
  expect(at.height).toBeGreaterThan(60);
  expect(at.y).toBeGreaterThan(box.y);
  const shown = await list.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + 20, rect.bottom - 6);
    return element.contains(top);
  });
  expect(shown).toBe(true);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(list).toHaveCount(0);
  await expect(editor(page)).toHaveText("SELECT *FROM ordered_at");
});

test("a short editor scrolls inside its box, and a long line does not widen the page", async ({
  page,
  consoleUrl,
}) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-codeeditor--scrolling");
  const sizes = await page.locator(".cm-scroller").evaluate((scroller) => ({
    height: scroller.clientHeight,
    scrollHeight: scroller.scrollHeight,
    width: scroller.clientWidth,
    scrollWidth: scroller.scrollWidth,
  }));
  expect(sizes.scrollHeight).toBeGreaterThan(sizes.height);
  expect(sizes.scrollWidth).toBeGreaterThan(sizes.width);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});
