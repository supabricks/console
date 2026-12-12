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

test("a radio card is chosen by a click anywhere on it and by the arrow keys, and cards in a row are one height", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-radiocards--across-the-page");
  const cards = page.locator('[data-slot="radio-card"]');
  const boxes = await cards.evaluateAll((all) =>
    all.map((card) => card.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect(boxes).toHaveLength(3);
  // One row, one height, though the first has a pill and more words.
  expect(new Set(boxes.map((box) => box.top)).size).toBe(1);
  expect(new Set(boxes.map((box) => Math.round(box.height))).size).toBe(1);

  // The far corner of the third card, away from its words.
  const third = boxes[2]!;
  await page.mouse.click(third.right - 6, third.top + 6);
  await expect(page.getByRole("radio", { name: "Full copy" })).toBeChecked();

  // The arrow keys move the choice, and the card shows where focus is.
  // The key is held until focus has moved, as a finger holds it: the group
  // moves focus a moment after the key goes down, and chooses if it is
  // still down then.
  await page.getByRole("radio", { name: "Full copy" }).focus();
  const scheduled = page.getByRole("radio", { name: "On a schedule" });
  await page.keyboard.down("ArrowLeft");
  await expect(scheduled).toBeFocused();
  await page.keyboard.up("ArrowLeft");
  await expect(scheduled).toBeChecked();
  const ring = await cards.nth(1).evaluate((card) => getComputedStyle(card).boxShadow);
  expect(ring).not.toBe("none");

  // What the chosen card holds is inside its border, under its label.
  await open(page, consoleUrl, "patterns-radiocards--with-settings-inside");
  const chosen = (await page.locator('[data-slot="radio-card"][data-state="checked"]').boundingBox())!;
  const inside = (await page.getByRole("textbox", { name: "LSN" }).boundingBox())!;
  expect(inside.x).toBeGreaterThan(chosen.x);
  expect(inside.y + inside.height).toBeLessThan(chosen.y + chosen.height);
  // A click in the field does not choose again or move focus to the radio.
  await page.getByRole("textbox", { name: "LSN" }).click();
  await expect(page.getByRole("textbox", { name: "LSN" })).toBeFocused();
});

test("a toggle card keeps its switch at its corner and a long name inside it", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-togglecard--long-name");
  const card = (await page.locator('[data-slot="toggle-card"]').boundingBox())!;
  const toggle = (await page.getByRole("switch").boundingBox())!;
  const title = (await page.locator("label").boundingBox())!;
  expect(toggle.x + toggle.width).toBeLessThanOrEqual(card.x + card.width);
  expect(toggle.y - card.y).toBeLessThan(20);
  // The name breaks rather than push the switch out.
  expect(title.x + title.width).toBeLessThanOrEqual(toggle.x);
  expect(title.height).toBeGreaterThan(24);

  // A click on the title turns the switch.
  await open(page, consoleUrl, "patterns-togglecard--one-rule");
  const rule = page.getByRole("switch", { name: "Replication lag" });
  await expect(rule).toBeChecked();
  await page.getByText("Replication lag", { exact: true }).click();
  await expect(rule).not.toBeChecked();
});

test("a segmented control shortens its words where there is no room, and the keys choose", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-segmentedcontrol--narrow");
  const control = page.getByRole("radiogroup", { name: "View" });
  const box = (await control.boundingBox())!;
  const parent = (await control.locator("xpath=..").boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(parent.width + 0.5);
  // Every option is still there and can be pressed.
  for (const option of await control.getByRole("radio").all()) {
    const at = (await option.boundingBox())!;
    expect(at.width).toBeGreaterThan(24);
    expect(at.x + at.width).toBeLessThanOrEqual(box.x + box.width + 0.5);
  }
  expect(
    await control
      .getByRole("radio", { name: "supabricks.toml" })
      .locator("span.truncate")
      .evaluate((label) => label.scrollWidth > label.clientWidth),
  ).toBe(true);

  await open(page, consoleUrl, "patterns-segmentedcontrol--filter-with-counts");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Open 3" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Acknowledged 1" })).toBeFocused();
  // Moving does not choose.
  await expect(page.getByRole("radio", { name: "Open 3" })).toBeChecked();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "Acknowledged 1" })).toBeChecked();
  // The chosen one differs from the others by more than its colour: a bar
  // along its foot. Focus is put elsewhere first, since its ring is a
  // shadow too, and the bar is waited for, since it arrives over a moment.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect
    .poll(() =>
      page
        .getByRole("radio")
        .evaluateAll((all) => all.map((one) => getComputedStyle(one).boxShadow !== "none")),
    )
    .toEqual([false, true, false]);
});
