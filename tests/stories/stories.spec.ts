import { expect, test } from "../pages/fixtures.ts";

// Every story of the catalogue, rendered and played in a page that the
// contract server serves under this project's profile. The fixtures watch the
// page: a refused <style> element, a message on the browser console, a failed
// or foreign request, or anything left in storage fails the story.
//
// This is where a component that works in Storybook, which has no policy,
// is shown to work in the console.
test("every story keeps to the policy", async ({ page, consoleUrl, report }) => {
  await page.goto(consoleUrl);
  const ids = JSON.parse(
    (await page.locator("#stories").textContent()) ?? "[]",
  ) as string[];
  expect(ids.length).toBeGreaterThan(0);
  test.setTimeout(30_000 + ids.length * 10_000);

  const lists = ["violations", "messages", "failed", "external", "stored"] as const;
  for (const id of ids)
    await test.step(id, async () => {
      // A new document for every story: nothing carries over.
      await page.goto("about:blank");
      await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
      await page.locator("body[data-story]").waitFor();
      const failure =
        (await page.getAttribute("body", "data-story")) === "failed"
          ? await page.locator("#failure").textContent()
          : null;
      expect.soft(failure, `${id} renders and plays`).toBeNull();
      // The policy refuses a <style> element with rules in it. None at all is
      // the stricter rule, and it does not depend on what the browser reports.
      expect.soft(await page.locator("style").count(), `${id} adds a <style> element`).toBe(0);
      // Overlays close and their styles are removed without a violation too.
      await page.keyboard.press("Escape");

      const found = Object.fromEntries(lists.map((list) => [list, [...report[list]]]));
      expect
        .soft(found, `${id} breaks a rule of the console`)
        .toEqual(Object.fromEntries(lists.map((list) => [list, []])));
      for (const list of lists) report[list].length = 0;
    });
});
