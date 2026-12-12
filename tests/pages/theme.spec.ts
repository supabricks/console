import { expect, test } from "./fixtures.ts";

const LIGHT = "rgb(255, 255, 255)";
const DARK = "rgb(13, 21, 24)";

test.describe("on a light system", () => {
  test.use({ colorScheme: "light" });

  test("starts light and follows a change to dark", async ({ page, consoleUrl }) => {
    await page.goto(consoleUrl);
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("body")).toHaveCSS("background-color", DARK);
  });
});

test.describe("on a dark system", () => {
  test.use({ colorScheme: "dark" });

  test("starts dark and follows a change to light", async ({ page, consoleUrl }) => {
    await page.goto(consoleUrl);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("body")).toHaveCSS("background-color", DARK);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT);
  });
});
