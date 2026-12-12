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

test("a key-value editor keeps each row on one line in a narrow place, and focus where the work is", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-keyvalueeditor--long-values");
  const editor = (await page.getByRole("group", { name: "Parameters" }).boundingBox())!;
  for (const row of await page.locator('[data-slot="key-value-row"]').all()) {
    const name = (await row.getByRole("textbox").first().boundingBox())!;
    const value = (await row.getByRole("textbox").nth(1).boundingBox())!;
    const remove = (await row.getByRole("button").boundingBox())!;
    // One line: name, value, remove, all inside the editor.
    expect(value.y).toBe(name.y);
    expect(value.x).toBeGreaterThan(name.x + name.width);
    expect(remove.x).toBeGreaterThan(value.x + value.width);
    expect(remove.x + remove.width).toBeLessThanOrEqual(editor.x + editor.width + 0.5);
    // The value has more of the room than the name.
    expect(value.width).toBeGreaterThan(name.width);
  }

  // An error sits under its own row, above the next.
  await open(page, consoleUrl, "patterns-keyvalueeditor--with-errors");
  const second = (await page.getByRole("textbox", { name: "Name 2" }).boundingBox())!;
  const third = (await page.getByRole("textbox", { name: "Name 3" }).boundingBox())!;
  const errors = await page.locator('[data-slot="key-value-error"]').all();
  expect(errors).toHaveLength(3);
  const under = (await errors[1]!.boundingBox())!;
  expect(under.y).toBeGreaterThanOrEqual(second.y + second.height);
  expect(under.y + under.height).toBeLessThanOrEqual(third.y);

  // Changing one of the two names that are the same clears both errors.
  await page.getByRole("textbox", { name: "Name 2" }).fill("zone");
  await expect(page.locator('[data-slot="key-value-error"]')).toHaveCount(1);

  // By the keyboard alone: add a row, name it, remove the one before it.
  await open(page, consoleUrl, "patterns-keyvalueeditor--some-rows");
  await page.getByRole("button", { name: "Add parameter" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Name 4" })).toBeFocused();
  await page.keyboard.type("limit");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("textbox", { name: "Value of limit" })).toBeFocused();
  await page.getByRole("button", { name: "Remove min_total" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Remove limit" })).toBeFocused();
  await expect(page.getByRole("textbox", { name: "Name 3" })).toHaveValue("limit");
});

test("a multi-select keeps its width whatever is chosen, and its menu stays open under the keys", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-multiselectmenu--none-chosen");
  const none = (await page.getByRole("button", { name: /^Send replication lag to/ }).boundingBox())!;
  await open(page, consoleUrl, "patterns-multiselectmenu--several-chosen");
  const button = page.getByRole("button", { name: /^Send replication lag to/ });
  const several = (await button.boundingBox())!;
  expect(several.width).toBe(none.width);
  expect(several.height).toBe(none.height);
  // The names are cut short, and the whole of them is the button's name.
  expect(await button.locator("span.truncate").evaluate((names) => names.scrollWidth > names.clientWidth)).toBe(true);
  await expect(button).toHaveAccessibleName(
    "Send replication lag to: On-call webhook, Data team, ops@example.com",
  );

  await button.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  // As wide as its button at least, once it has grown to its size: it
  // opens at 95% of it.
  await expect.poll(async () => (await menu.boundingBox())!.width).toBeGreaterThanOrEqual(several.width);
  const first = page.getByRole("menuitemcheckbox", { name: /On-call webhook/ });
  await expect(first).toBeFocused();
  await page.keyboard.press("Space");
  await expect(first).not.toBeChecked();
  await expect(menu).toBeVisible();
  await expect(page.getByText("Chosen: data ops")).toBeAttached();
  // Focus moves a moment after the arrow goes down, as in the radio cards.
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemcheckbox", { name: /Data team/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemcheckbox", { name: /Data team/ })).not.toBeChecked();
  await expect(menu).toBeVisible();
  // Escape closes it and gives focus back to the button, which says what is left.
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName("Send replication lag to: ops@example.com");
});

test("a dropzone takes a file that is dropped or chosen, and refuses one in words", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-filedropzone--empty");
  const zone = page.getByRole("button", { name: /^Drop a file here, or choose one/ });
  await expect(zone).toHaveAccessibleName(
    "Drop a file here, or choose one CSV, TSV, JSON, JSON Lines or Parquet, up to 100 MiB",
  );

  // Pressed, by the keyboard too, it asks the browser for a file.
  await zone.focus();
  const asked = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  const chooser = await asked;
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({ name: "orders.csv", mimeType: "text/csv", buffer: Buffer.from("id,total\n1,20\n") });
  await expect(page.getByText("Taken: orders.csv, 14 B")).toBeVisible();

  // A file held over it changes its look, and leaving puts it back.
  const held = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["a"], "sheet.xlsx"));
    return transfer;
  });
  const border = () => zone.evaluate((button) => getComputedStyle(button).borderTopStyle);
  expect(await border()).toBe("dashed");
  await zone.dispatchEvent("dragenter", { dataTransfer: held });
  await expect(zone).toHaveAttribute("data-over", "");
  expect(await border()).toBe("solid");
  await zone.dispatchEvent("dragleave", { dataTransfer: held });
  await expect(zone).not.toHaveAttribute("data-over", "");

  // Dropped, a file of the wrong kind is refused, and the page keeps the
  // file it had.
  await zone.dispatchEvent("dragenter", { dataTransfer: held });
  await zone.dispatchEvent("drop", { dataTransfer: held });
  await expect(zone).not.toHaveAttribute("data-over", "");
  const refusal = page.locator('[data-slot="file-dropzone-error"]');
  await expect(refusal).toHaveText("Error: sheet.xlsx is not a file this takes.");
  await expect(zone).toHaveAccessibleDescription("Error: sheet.xlsx is not a file this takes.");
  await expect(page.getByText("Taken: orders.csv, 14 B")).toBeVisible();
  const zoneBox = (await zone.boundingBox())!;
  expect((await refusal.boundingBox())!.y).toBeGreaterThanOrEqual(zoneBox.y + zoneBox.height);

  // A good one dropped is taken and the refusal goes.
  const good = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["{}\n{}\n"], "events.jsonl"));
    return transfer;
  });
  await zone.dispatchEvent("drop", { dataTransfer: good });
  await expect(page.getByText("Taken: events.jsonl, 6 B")).toBeVisible();
  await expect(refusal).toHaveCount(0);
});

test("the bar of pending changes takes no room until there is one, and stays in view on a long page", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-pendingchangesbar--some-waiting");
  const region = page.getByRole("region", { name: "Changes not yet applied" });
  const bar = region.locator('[data-slot="pending-changes"]');
  const some = (await bar.boundingBox())!;
  // The count at one end and the buttons at the other, on one line.
  const count = (await bar.getByText("3 unapplied changes").boundingBox())!;
  const review = (await bar.getByRole("button", { name: "Review plan" }).boundingBox())!;
  const discard = (await bar.getByRole("button", { name: "Discard" }).boundingBox())!;
  expect(count.x).toBeLessThan(discard.x);
  expect(discard.x).toBeLessThan(review.x);
  expect(Math.abs(count.y + count.height / 2 - (review.y + review.height / 2))).toBeLessThan(3);
  expect(review.x + review.width).toBeLessThanOrEqual(some.x + some.width);

  // Narrow: the buttons go under the words, inside the bar.
  await open(page, consoleUrl, "patterns-pendingchangesbar--narrow");
  const narrow = (await bar.boundingBox())!;
  const under = (await bar.getByRole("button", { name: "Review plan" }).boundingBox())!;
  const words = (await bar.getByText("12 unapplied changes").boundingBox())!;
  expect(under.y).toBeGreaterThan(words.y + words.height);
  expect(under.x + under.width).toBeLessThanOrEqual(narrow.x + narrow.width);

  // On a long page it is at the foot of the window from the start, and at
  // the foot of the page when that has been reached.
  await open(page, consoleUrl, "patterns-pendingchangesbar--on-a-long-page");
  await expect(bar).toBeInViewport({ ratio: 1 });
  const before = (await bar.boundingBox())!;
  // A little above the window's edge, not on it.
  const gap = 720 - (before.y + before.height);
  expect(gap).toBeGreaterThan(8);
  expect(gap).toBeLessThan(24);
  await page.keyboard.press("End");
  // The page scrolls there over a moment.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const scroller = document.scrollingElement!;
        return scroller.scrollTop > 100 && scroller.scrollTop + window.innerHeight >= scroller.scrollHeight - 1;
      }),
    )
    .toBe(true);
  await expect(bar).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Row 30 of a long table of grants.")).toBeInViewport();
  const row = (await page.getByText("Row 30 of a long table of grants.").boundingBox())!;
  // The last row is above it and not under it, though the page ends
  // where the bar does.
  expect((await bar.boundingBox())!.y).toBeGreaterThanOrEqual(row.y + row.height);

  // With nothing waiting it takes no room, and the first change brings it.
  await open(page, consoleUrl, "patterns-pendingchangesbar--nothing-waiting");
  const empty = (await region.boundingBox())!;
  expect(empty.width * empty.height).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Tick a table" }).click();
  await expect(bar.getByRole("button", { name: "Review plan" })).toBeVisible();
  expect((await bar.boundingBox())!.height).toBeGreaterThan(30);
});
