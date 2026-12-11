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

interface StorybookWindow {
  __STORYBOOK_PREVIEW__?: {
    currentRender?: {
      phase?: string;
      story?: { parameters?: { a11y?: { skip?: string[] } } };
    };
  };
}

// Accessibility rules about a whole page.
const PAGE_RULES = ["landmark-one-main", "page-has-heading-one", "region"];

// The phases of a story's render after which nothing more happens to it.
const DONE = ["completed", "afterEach", "finished", "errored", "aborted"];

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
          // A story that opens its overlay has done so when it has played.
          await page.waitForFunction(
            (done) =>
              done.includes(
                (window as unknown as StorybookWindow).__STORYBOOK_PREVIEW__?.currentRender
                  ?.phase ?? "",
              ),
            DONE,
          );
          const { phase, skipped } = await page.evaluate(() => {
            const render = (window as unknown as StorybookWindow).__STORYBOOK_PREVIEW__
              ?.currentRender;
            return {
              phase: render?.phase,
              skipped: render?.story?.parameters?.a11y?.skip ?? [],
            };
          });
          expect(phase, `${story.id} renders and plays`).not.toBe("errored");
          await page.evaluate(() => document.fonts.ready);
          if (theme === "dark")
            await expect(page.locator("html")).toHaveClass(/dark/);

          await expect
            .soft(page)
            .toHaveScreenshot(`${story.id}-${theme}.png`, { fullPage: true });

          // The story, and what it opened beside it in <body>: a dialog, a
          // list, a menu. Storybook's own hidden panels are left out.
          const { violations } = await new AxeBuilder({ page })
            .exclude(".sb-wrapper")
            .exclude(".sb-preparing-story")
            .exclude(".sb-preparing-docs")
            .exclude("#storybook-docs")
            // A story is a component, not a page of the console; and the rules
            // a story names in parameters.a11y.skip, with its reason there.
            .disableRules([...PAGE_RULES, ...skipped])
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
