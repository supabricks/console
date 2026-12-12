import { expect, test } from "./fixtures.ts";

test("the new console starts", async ({ page, consoleUrl }) => {
  await page.goto(consoleUrl);
  await expect(
    page.getByRole("heading", { level: 1, name: "Supabricks console" }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Supabricks console");
});

test("the style nonce is on the local page only", async ({ page, consoleUrl, profile }) => {
  await page.goto(consoleUrl);
  await expect(page.locator('meta[name="supabricks-style-nonce"]')).toHaveCount(
    profile === "local" ? 1 : 0,
  );
});

test("the tokens and the interface font apply", async ({ page, consoleUrl, server }) => {
  const fonts: string[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".woff2")) fonts.push(response.url());
  });
  await page.goto(consoleUrl);
  await expect(page.locator("html")).toHaveCSS("font-size", "14px");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(14, 27, 32)");
  await expect(page.locator("body")).toHaveCSS("font-family", /^"Hanken Grotesk Variable"/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "22.4px");
  await page.evaluate(() => document.fonts.ready);
  // A file of the build, and only the subset the text needs.
  expect(fonts).toHaveLength(1);
  expect(fonts[0]).toContain(`${server.origin}/assets/hanken-grotesk-latin-wght-normal-`);
});

test("an address with a query string is refused, as on the platform", async ({ page, consoleUrl, report }) => {
  report.expect(/^403 GET /);
  report.expect(/status of 403/);
  const response = await page.goto(consoleUrl + "?tab=1");
  expect(response?.status()).toBe(403);
});
