import type { Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The forms, dialogs and feedback of wave 4 in Chrome, under each profile's
// policy: what depends on layout, on focus, or on a real browser's form.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

test("a field's label goes to its control, and fields side by side start on one line", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-formfield--with-a-hint");
  await page.getByText("Batch interval", { exact: true }).click();
  await expect(page.getByRole("spinbutton", { name: "Batch interval" })).toBeFocused();

  // A select's trigger takes the label too. It is a button, so a click on
  // the label presses it: the list opens, and closing it leaves focus on
  // the trigger.
  await open(page, consoleUrl, "patterns-formfield--a-select");
  await expect(page.getByRole("combobox", { name: "Schedule" })).toHaveAccessibleDescription(
    "Times are UTC.",
  );
  await page.getByText("Schedule", { exact: true }).click();
  await expect(page.getByRole("option", { name: "Every day" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("combobox", { name: "Schedule" })).toBeFocused();

  // One field has a hint of two lines and the other none: the controls are
  // level all the same.
  await open(page, consoleUrl, "patterns-formfield--side-by-side");
  const first = (await page.getByRole("textbox", { name: "Freshness target" }).boundingBox())!;
  const second = (await page.getByRole("textbox", { name: "Batch interval" }).boundingBox())!;
  expect(second.y).toBe(first.y);
  expect(second.x).toBeGreaterThan(first.x + first.width);

  // A long label wraps in the field and does not push "Optional" out of it.
  await open(page, consoleUrl, "patterns-formfield--long-label");
  const field = (await page.locator('[data-slot="form-field"]').boundingBox())!;
  const optional = (await page.getByText("Optional").boundingBox())!;
  expect(optional.x + optional.width).toBeLessThanOrEqual(field.x + field.width + 0.5);
  const label = (await page.locator("label").boundingBox())!;
  expect(label.height).toBeGreaterThan(20);
});

test("the save button is level with its control, and Enter in the field saves", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-inlinesavefield--with-an-error");
  const input = (await page.getByRole("textbox", { name: "Name" }).boundingBox())!;
  const button = (await page.getByRole("button", { name: "Rename Name" }).boundingBox())!;
  // Level with the control, not with the hint and the error under it.
  expect(button.y).toBe(input.y);
  expect(button.height).toBe(input.height);
  expect(button.x).toBeGreaterThan(input.x + input.width);
  const error = (await page.locator('[data-slot="form-field-error"]').boundingBox())!;
  expect(error.y).toBeGreaterThan(input.y + input.height);

  // The browser's own form: Enter submits it, and the page does not reload.
  await open(page, consoleUrl, "patterns-inlinesavefield--changed");
  const before = page.url();
  const save = page.getByRole("button", { name: "Save Description" });
  await expect(save).toBeEnabled();
  await page.getByRole("textbox", { name: "Description" }).press("Enter");
  await expect(save).toBeDisabled();
  expect(page.url()).toBe(before);

  // Narrow: the button stays beside the control and nothing widens the page.
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, consoleUrl, "patterns-inlinesavefield--a-select");
  const trigger = (await page.getByRole("combobox", { name: "Idle timeout" }).boundingBox())!;
  const narrow = (await page.getByRole("button", { name: "Save Idle timeout" }).boundingBox())!;
  expect(narrow.y).toBe(trigger.y);
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(390);
});

test("a name's error waits until the field is left, in a real browser", async ({ page, consoleUrl }) => {
  await open(page, consoleUrl, "patterns-namefield--empty");
  const field = page.getByRole("textbox", { name: "Database name" });
  await field.pressSequentially("Orders EU");
  await expect(page.locator('[data-slot="form-field-error"]')).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(page.locator('[data-slot="form-field-error"]')).toHaveText(
    "Error: The name does not follow this rule.",
  );
  // The field's border is the error's colour, which is not the input's own.
  // The colour changes over a moment, so it is asked for until it has.
  const plain = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "border border-input";
    document.body.append(probe);
    const colour = getComputedStyle(probe).borderTopColor;
    probe.remove();
    return colour;
  });
  await expect
    .poll(() => field.evaluate((element) => getComputedStyle(element).borderTopColor))
    .not.toBe(plain);
  expect(await field.evaluate((element) => getComputedStyle(element).fontFamily)).toContain(
    "JetBrains Mono",
  );
});
