import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "../pages/fixtures.ts";
import { CATALOGUE } from "../paths.ts";

// The stories page lists the same stories as the catalogue, under the same
// ids. A story that the page missed would not be checked against the policy.
test("the stories page has every story of the catalogue, by the same id", async ({
  page,
  consoleUrl,
}) => {
  const index = JSON.parse(readFileSync(join(CATALOGUE, "index.json"), "utf8")) as {
    entries: Record<string, { id: string; type: string }>;
  };
  const catalogue = Object.values(index.entries)
    .filter((entry) => entry.type === "story")
    .map((entry) => entry.id)
    .sort();
  expect(catalogue.length).toBeGreaterThan(0);

  await page.goto(consoleUrl);
  const listed = JSON.parse((await page.locator("#stories").textContent()) ?? "[]") as string[];
  expect(listed).toEqual(catalogue);
});
