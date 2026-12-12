import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOGUE } from "../paths.ts";
import { serve } from "./static-server.ts";

interface Entry {
  id: string;
  type: string;
  title: string;
  name: string;
}

// Every story of the catalogue, in each theme: a screenshot compared with the
// one in this folder, and an automated accessibility check.
for (const theme of ["light", "dark"] as const)
  test(`every story, ${theme} theme`, async ({ page }) => {
    const index = JSON.parse(
      readFileSync(join(CATALOGUE, "index.json"), "utf8"),
    ) as { entries: Record<string, Entry> };
    const stories = Object.values(index.entries).filter(
      (entry) => entry.type === "story",
    );
    expect(stories.length).toBeGreaterThan(0);
    test.setTimeout(30_000 + stories.length * 10_000);

    const server = await serve(CATALOGUE);
    try {
      for (const story of stories)
        await test.step(`${story.title}: ${story.name}`, async () => {
          await page.goto(
            `${server.origin}/iframe.html?id=${story.id}&viewMode=story&globals=theme:${theme}`,
          );
          await page.locator("#storybook-root > *").first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          if (theme === "dark")
            await expect(page.locator("html")).toHaveClass(/dark/);

          await expect
            .soft(page)
            .toHaveScreenshot(`${story.id}-${theme}.png`, { fullPage: true });

          const { violations } = await new AxeBuilder({ page })
            .include("#storybook-root")
            .analyze();
          expect
            .soft(
              violations.map(
                (violation) =>
                  `${violation.id}: ${violation.help} (${violation.nodes
                    .map((node) => node.target.join(" "))
                    .join("; ")})`,
              ),
              `accessibility of ${story.id}, ${theme}`,
            )
            .toEqual([]);
        });
    } finally {
      await server.close();
    }
  });
