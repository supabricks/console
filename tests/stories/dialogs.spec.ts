import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The dialogs and toasts of wave 4 in Chrome, under each profile's policy:
// where focus starts and returns, what closes one, how one fits a narrow
// window, and what the accessibility check cannot see through a dialog's
// overlay.

async function open(page: Page, consoleUrl: string, id: string) {
  await page.goto("about:blank");
  await page.goto(`${consoleUrl}#${encodeURIComponent(id)}`);
  await expect(page.locator("body")).toHaveAttribute("data-story", "done");
}

// The contrast of an element's text with what is behind it, with every
// translucent layer between it and the page put together as the browser does.
async function contrast(target: Locator): Promise<number> {
  return target.evaluate((element) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext("2d", { willReadFrequently: true })!;
    const layer = (colour: string) => {
      paint.fillStyle = colour;
      paint.fillRect(0, 0, 1, 1);
      return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const chain: Element[] = [];
    for (let each: Element | null = element; each; each = each.parentElement) chain.unshift(each);
    layer("#fff");
    let behind = [255, 255, 255];
    for (const each of chain) behind = layer(getComputedStyle(each).backgroundColor);
    const text = layer(getComputedStyle(element).color);
    const light = (colour: number[]) => {
      const [red, green, blue] = colour.map((part) => {
        const share = part / 255;
        return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const [more, less] = [light(text), light(behind)].sort((a, b) => b - a) as [number, number];
    return (more + 0.05) / (less + 0.05);
  });
}

test("a destructive confirmation starts on Cancel, is not answered by a click outside, and gives focus back", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-confirmdialog--destructive");
  const dialog = page.getByRole("alertdialog", { name: "Reset the password of app_rw?" });
  await expect(dialog).toBeVisible();
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  await expect(cancel).toBeFocused();

  // A click on the page behind it is not an answer.
  await page.mouse.click(20, 20);
  await expect(dialog).toBeVisible();
  // The press leaves focus on the page's body, as it does under any alert
  // dialog. The next Tab is in the dialog again and not behind it.
  await page.keyboard.press("Tab");
  await expect.poll(() => dialog.evaluate((inside) => inside.contains(document.activeElement))).toBe(true);
  // Tab stays inside it.
  await cancel.focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Reset password" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cancel).toBeFocused();

  // Enter on Cancel changes nothing, and focus goes back to what opened it.
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Done 0 times.")).toBeVisible();
  const opener = page.getByRole("button", { name: "Reset password" });
  await expect(opener).toBeFocused();

  // The action, then: the page closes the dialog and focus goes back too.
  await page.keyboard.press("Enter");
  await dialog.getByRole("button", { name: "Reset password" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Done 1 times.")).toBeVisible();
  await expect(opener).toBeFocused();

  // One that is not destructive is a dialog, and a click outside closes it.
  await open(page, consoleUrl, "patterns-confirmdialog--plain");
  const plain = page.getByRole("dialog", { name: "Suspend the compute of orders-db?" });
  await expect(plain).toBeVisible();
  await page.mouse.click(20, 20);
  await expect(plain).toHaveCount(0);
  await expect(page.getByText("Done 0 times.")).toBeVisible();
});

test("a confirmation that is waiting cannot be closed", async ({ page, consoleUrl }) => {
  await open(page, consoleUrl, "patterns-confirmdialog--pending");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Reset password" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.mouse.click(20, 20);
  await expect(dialog).toBeVisible();
});

test("a confirmation's buttons are side by side with the action last, and stacked with it first when narrow", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-confirmdialog--with-consequences");
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const action = dialog.getByRole("button", { name: "Sign everyone out" });
  // It grows to its size as it opens.
  await expect.poll(async () => (await dialog.boundingBox())!.width).toBeGreaterThan(300);
  let cancelBox = (await cancel.boundingBox())!;
  let actionBox = (await action.boundingBox())!;
  expect(actionBox.y).toBe(cancelBox.y);
  expect(actionBox.x).toBeGreaterThan(cancelBox.x + cancelBox.width);

  // Words that do not fit side by side: one over the other, the action
  // above, and all of it inside the dialog.
  await open(page, consoleUrl, "patterns-confirmdialog--long-words");
  const long = page.getByRole("alertdialog");
  await expect(long).toBeVisible();
  await expect.poll(async () => (await long.boundingBox())!.width).toBeGreaterThan(300);
  const wide = (await long.boundingBox())!;
  for (const part of [
    long.getByRole("heading"),
    long.getByRole("button", { name: "Keep the extension" }),
    long.getByRole("button", { name: /^Drop extension and/ }),
  ]) {
    const at = (await part.boundingBox())!;
    expect(at.x).toBeGreaterThanOrEqual(wide.x);
    expect(at.x + at.width).toBeLessThanOrEqual(wide.x + wide.width);
  }
  expect((await long.getByRole("button", { name: /^Drop extension and/ }).boundingBox())!.y).toBeLessThan(
    (await long.getByRole("button", { name: "Keep the extension" }).boundingBox())!.y,
  );

  // Narrow, with the same words.
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-confirmdialog--long-words");
  const narrow = page.getByRole("alertdialog");
  await expect(narrow).toBeVisible();
  await expect.poll(async () => (await narrow.boundingBox())!.width).toBeGreaterThan(300);
  const box = (await narrow.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  cancelBox = (await narrow.getByRole("button", { name: "Keep the extension" }).boundingBox())!;
  actionBox = (await narrow.getByRole("button", { name: /^Drop extension and/ }).boundingBox())!;
  // The action above, each the dialog's width, neither past its edge.
  expect(actionBox.y).toBeLessThan(cancelBox.y);
  expect(actionBox.width).toBe(cancelBox.width);
  expect(actionBox.x + actionBox.width).toBeLessThanOrEqual(box.x + box.width);
  // The long name in the title breaks inside the dialog.
  const title = (await narrow.getByRole("heading").boundingBox())!;
  expect(title.x + title.width).toBeLessThanOrEqual(box.x + box.width);
});

test("a delete starts in its field, waits for the name, and asks again the next time", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-confirmdelete--open");
  const dialog = page.getByRole("alertdialog", { name: "Delete database orders-db?" });
  const field = dialog.getByRole("textbox", { name: "Type orders-db to confirm" });
  await expect(field).toBeFocused();
  const action = dialog.getByRole("button", { name: "Delete database" });
  await expect(action).toBeDisabled();
  await page.keyboard.type("orders-d");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(page.getByText("orders-db is here.")).toBeVisible();
  await page.keyboard.type("b");
  await expect(action).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("orders-db is gone.")).toBeVisible();

  const opener = page.getByRole("button", { name: "Delete database" });
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(action).toBeDisabled();
});

test("the destructive button in a dialog can be read in both themes, at rest and under the pointer", async ({
  page,
  consoleUrl,
}) => {
  // The accessibility check does not measure it: with the overlay behind
  // it, it cannot tell what the button is on.
  await open(page, consoleUrl, "patterns-confirmdelete--name-typed");
  const action = page.getByRole("alertdialog").getByRole("button", { name: "Delete database" });
  await expect(action).toBeEnabled();
  for (const theme of ["light", "dark"]) {
    await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
    await page.mouse.move(5, 5);
    await expect.poll(() => contrast(action), `${theme}, at rest`).toBeGreaterThanOrEqual(4.5);
    const tint = () => action.evaluate((button) => getComputedStyle(button).backgroundColor);
    const rest = await tint();
    await action.hover();
    // Its tint changes under the pointer, over a moment. It is measured
    // when it has stopped changing.
    await expect.poll(tint).not.toBe(rest);
    let before = "";
    await expect
      .poll(async () => {
        const now = await tint();
        const settled = now === before;
        before = now;
        return settled;
      })
      .toBe(true);
    expect(await contrast(action), `${theme}, under the pointer`).toBeGreaterThanOrEqual(4.5);
  }
});

test("a review dialog has room for its changes, and a long plan scrolls inside it with the buttons in reach", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-reviewdialog--values-that-change");
  const dialog = page.getByRole("dialog", { name: "Resize orders-db?" });
  await expect(dialog).toBeVisible();
  // Wider than a question, which is 336 pixels here.
  await expect.poll(async () => (await dialog.boundingBox())!.width).toBeGreaterThan(420);
  // Each line: what, its value now, an arrow, its value after, in columns.
  const rows = await dialog.getByRole("list", { name: "Changes to orders-db" }).getByRole("listitem").all();
  expect(rows).toHaveLength(3);
  const columns = await Promise.all(
    rows.map((row) => row.evaluate((line) => [...line.children].map((cell) => Math.round(cell.getBoundingClientRect().left)))),
  );
  expect(columns[0]).toHaveLength(4);
  expect(columns[1]).toEqual(columns[0]);
  expect(columns[2]).toEqual(columns[0]);
  expect([...columns[0]!].sort((a, b) => a - b)).toEqual(columns[0]);

  await open(page, consoleUrl, "patterns-reviewdialog--a-long-plan");
  const plan = page.getByRole("dialog", { name: "Review the plan" });
  await expect(plan).toBeVisible();
  const list = plan.getByRole("list", { name: "Changes" });
  await expect.poll(() => list.evaluate((all) => all.scrollHeight > all.clientHeight)).toBe(true);
  // The dialog is inside the window, with its buttons.
  const box = (await plan.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(720);
  await expect(plan.getByRole("button", { name: "Apply 24 changes" })).toBeInViewport();
  // The list can be reached and scrolled by the keyboard.
  await expect(list).toHaveAttribute("tabindex", "0");
  await list.focus();
  await page.keyboard.press("End");
  await expect.poll(() => list.evaluate((all) => all.scrollTop)).toBeGreaterThan(100);
  await expect(list.getByRole("listitem").last()).toBeInViewport();

  // Narrow: the lines stay inside the dialog.
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-reviewdialog--values-that-change");
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())!.width).toBeGreaterThan(300);
  const narrow = (await dialog.boundingBox())!;
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(390);
  for (const row of await dialog.getByRole("list", { name: "Changes to orders-db" }).getByRole("listitem").all()) {
    const at = (await row.boundingBox())!;
    expect(at.x).toBeGreaterThanOrEqual(narrow.x);
    expect(at.x + at.width).toBeLessThanOrEqual(narrow.x + narrow.width);
  }
});

test("a secret shown once is whole, takes focus to its copy button, and is not closed by accident", async ({
  page,
  consoleUrl,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(consoleUrl).origin,
  });
  const token = "sbs_9fQ2mX7cTk4LwZ1pRa8VnEy3HdB6uJ0s";
  await open(page, consoleUrl, "patterns-copyoncesecretdialog--making");
  const making = page.getByRole("dialog", { name: "Issue a token for weekly-export" });
  await expect(making).toBeVisible();
  // The first step starts in its field.
  await expect(making.getByRole("combobox", { name: "Expires after" })).toBeFocused();
  await making.getByRole("button", { name: "Issue token" }).click();

  const shown = page.getByRole("dialog", { name: "Copy the token now" });
  await expect(shown).toBeVisible();
  const copy = shown.getByRole("button", { name: "Copy token" });
  await expect(copy).toBeFocused();
  // All of it, inside the dialog, with nothing cut off.
  const value = shown.locator('[data-slot="secret-value"]');
  await expect(value).toHaveText(token);
  expect(await value.evaluate((code) => code.scrollWidth <= code.clientWidth)).toBe(true);
  const box = (await shown.boundingBox())!;
  const at = (await value.boundingBox())!;
  expect(at.x).toBeGreaterThan(box.x);
  expect(at.x + at.width).toBeLessThan(box.x + box.width);

  // Neither Escape nor a click outside closes it.
  await page.keyboard.press("Escape");
  await page.mouse.click(20, 20);
  await expect(shown).toBeVisible();
  // Done, before it has been copied, asks first.
  await shown.getByRole("button", { name: "Done" }).click();
  await expect(shown.getByRole("alert")).toContainText("has not been copied");
  await expect(shown.getByRole("button", { name: "Close without copying" })).toBeVisible();

  // Copied, it is on the clipboard, the warning goes and Done closes.
  await copy.click();
  await expect(shown.getByText("Copied.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(token);
  await expect(shown.getByRole("alert")).toHaveCount(0);
  await shown.getByRole("button", { name: "Done" }).click();
  await expect(shown).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Issue token" })).toBeFocused();
  // And it is no longer in the page.
  expect(await page.locator("body").innerHTML()).not.toContain(token);

  // Narrow, a long secret goes onto more lines and stays whole.
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-copyoncesecretdialog--shown");
  await expect(shown).toBeVisible();
  await expect.poll(async () => (await shown.boundingBox())!.width).toBeGreaterThan(300);
  const narrow = (await shown.boundingBox())!;
  const wrapped = (await value.boundingBox())!;
  expect(wrapped.x + wrapped.width).toBeLessThanOrEqual(narrow.x + narrow.width);
  expect(await value.evaluate((code) => code.scrollWidth <= code.clientWidth)).toBe(true);
});

test("a secret being typed is covered until it is asked for, and showing it does not send it", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-writeonlyvalue--replacing");
  const dialog = page.getByRole("dialog", { name: "Replace the value of STRIPE_KEY" });
  await expect(dialog).toBeVisible();
  const field = dialog.getByRole("textbox", { name: "New value" });
  await expect(field).toHaveValue("sk_live_51Hq8dK2eZvKYlo2C");
  // The button that shows it is beside the field, level with its top.
  const beside = (await dialog.getByRole("button", { name: "Show value" }).boundingBox())!;
  const typed = (await field.boundingBox())!;
  expect(beside.x).toBeGreaterThanOrEqual(typed.x + typed.width);
  expect(Math.abs(beside.y - typed.y)).toBeLessThan(4);
  const cover = () => field.evaluate((area) => getComputedStyle(area).getPropertyValue("-webkit-text-security"));
  expect(await cover()).toBe("disc");
  await dialog.getByRole("button", { name: "Show value" }).click();
  expect(await cover()).toBe("none");
  // Still open, with what was typed: the button is not the form's.
  await expect(dialog).toBeVisible();
  await expect(field).toHaveValue("sk_live_51Hq8dK2eZvKYlo2C");
  await dialog.getByRole("button", { name: "Hide value" }).click();
  expect(await cover()).toBe("disc");

  // Saved, the dialog closes and the page shows only that there is a value.
  await dialog.getByRole("button", { name: "Replace value" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Version 4.")).toBeVisible();
  expect(await page.locator("body").innerHTML()).not.toContain("sk_live_51Hq8dK2eZvKYlo2C");
  const replace = page.getByRole("button", { name: "Replace value of STRIPE_KEY" });
  await expect(replace).toBeFocused();
  // Opened again, it is empty, and the cursor is in it.
  await replace.click();
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();

  // A value of one line is a password field.
  await open(page, consoleUrl, "patterns-writeonlyvalue--one-line");
  const line = page.getByRole("dialog").getByLabel("New value");
  await expect(line).toHaveAttribute("type", "password");
  await expect(line).toBeFocused();
  await page.keyboard.type("s3cret");
  await page.getByRole("dialog").getByRole("button", { name: "Show value" }).click();
  await expect(line).toHaveAttribute("type", "text");
  await expect(line).toHaveValue("s3cret");
});

test("what is said of one thing is one toast, a failure can be sent away, and a toast fits a narrow window", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-notify--started-then-failed");
  const toasts = page.getByRole("region", { name: /Notifications/ }).getByRole("listitem");
  // Started and then failed: one toast, which is the failure.
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toContainText("orders-db was not resized");
  await expect(toasts).not.toContainText("Resizing");
  await expect(toasts).toHaveAttribute("data-type", "error");
  // Inside the window, with its action and the button that sends it away.
  await expect(toasts).toHaveCSS("opacity", "1");
  await expect(toasts).toBeInViewport({ ratio: 1 });
  await expect(toasts.getByRole("button", { name: "Try again" })).toBeVisible();
  await toasts.getByRole("button", { name: "Close toast" }).click();
  await expect(toasts).toHaveCount(0);

  // Two things at once are two toasts, one over the other.
  await open(page, consoleUrl, "patterns-notify--two-things");
  await expect(toasts).toHaveCount(2);
  await expect(toasts.filter({ hasText: "Resync complete" })).toHaveAttribute("data-type", "success");
  await expect(toasts.filter({ hasText: "Resizing orders-db" })).toHaveAttribute("data-type", "loading");
  await expect
    .poll(async () => {
      const first = (await toasts.nth(0).boundingBox())!;
      const second = (await toasts.nth(1).boundingBox())!;
      const upper = first.y < second.y ? first : second;
      const lower = first.y < second.y ? second : first;
      return lower.y - (upper.y + upper.height);
    })
    .toBeGreaterThanOrEqual(0);

  // Narrow: the toast is the window's width, less its margins.
  await page.setViewportSize({ width: 390, height: 720 });
  await open(page, consoleUrl, "patterns-notify--not-done");
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toHaveCSS("opacity", "1");
  const box = (await toasts.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a form in a dialog is kept from a stray click once something is typed, and is never taller than the window", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "patterns-formdialog--default");
  const dialog = page.getByRole("dialog", { name: "New branch" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  // Nothing typed: a click outside closes it, as it does any dialog.
  await page.mouse.click(20, 20);
  await expect(dialog).toBeHidden();
  // Something typed: it does not, and Escape and Cancel still do.
  await page.getByRole("button", { name: "New branch" }).click();
  await name.fill("preview-us");
  await page.mouse.click(20, 20);
  await expect(dialog).toBeVisible();
  await expect(name).toHaveValue("preview-us");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "New branch" })).toBeFocused();

  // Taller than the window: inside it all the same, the title and the
  // buttons in sight, and the fields scrolling between them.
  for (const [width, height] of [
    [1000, 520],
    [390, 520],
  ] as const) {
    await page.setViewportSize({ width, height });
    await open(page, consoleUrl, "patterns-formdialog--taller-than-the-window");
    const body = dialog.locator('[data-slot="confirm-dialog-body"]');
    await expect
      .poll(async () => {
        const box = (await dialog.boundingBox())!;
        return box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width;
      })
      .toBe(true);
    await expect(dialog.getByRole("heading", { name: "New branch" })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: "Create branch" })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport({ ratio: 1 });
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    // Focus starts in the first field all the same, and the part that
    // scrolls is no stop of its own: Tab to a field scrolls it.
    await expect(dialog.getByRole("textbox", { name: "Name" })).toBeFocused();
    await expect(body).not.toHaveAttribute("tabindex");
    // The last field is reached by the keyboard, and scrolls into sight.
    const last = dialog.getByRole("textbox", { name: "Setting 12" });
    await expect(last).not.toBeInViewport();
    await last.focus();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: "Create branch" })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }

  // A form that fits adds no stop for the keyboard.
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, consoleUrl, "patterns-formdialog--default");
  await expect(dialog.locator('[data-slot="confirm-dialog-body"]')).not.toHaveAttribute("tabindex");

  // Sentences taller than the window have no field to Tab to, so there the
  // part that scrolls is a stop, after Cancel has had focus first.
  await page.setViewportSize({ width: 1000, height: 190 });
  await open(page, consoleUrl, "patterns-confirmdialog--with-consequences");
  const asked = page.locator('[data-slot="confirm-dialog"]');
  const said = asked.locator('[data-slot="confirm-dialog-body"]');
  await expect(asked.getByRole("button", { name: "Cancel" })).toBeFocused();
  expect(await said.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(said).toHaveAttribute("tabindex", "0");
  await expect(asked.getByRole("button", { name: "Cancel" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Shift+Tab");
  await expect(said).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 900 });

  // A question with nothing between its title and its buttons keeps its
  // shape: the buttons' band is the foot of the dialog, with no gap under.
  await open(page, consoleUrl, "patterns-confirmdialog--plain");
  const question = page.locator('[data-slot="confirm-dialog"]');
  await expect(question.locator('[data-slot="confirm-dialog-body"]')).toBeHidden();
  await expect
    .poll(async () => {
      const whole = (await question.boundingBox())!;
      const foot = (await question.locator('[data-slot="dialog-footer"]').boundingBox())!;
      return Math.abs(whole.y + whole.height - (foot.y + foot.height));
    })
    .toBeLessThanOrEqual(1.5);
});

test("a proving page's dialog makes its database: a wrong name gets the cursor, a right one closes it and is followed by a toast", async ({
  page,
  consoleUrl,
}) => {
  await open(page, consoleUrl, "proving-pages-provision-database--pressed-too-soon");
  const dialog = page.getByRole("dialog", { name: "New database" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription(/Enter a name\./);
  await name.fill("orders-db");
  await dialog.getByRole("button", { name: "Create database" }).click();
  await expect(dialog.getByText("A database called orders-db exists.")).toBeVisible();
  await expect(name).toBeFocused();
  // The sizes are one stop, moved in by the arrow keys.
  await dialog.getByRole("radio", { name: "Small", exact: true }).focus();
  const medium = dialog.getByRole("radio", { name: "Medium" });
  await page.keyboard.down("ArrowRight");
  await expect(medium).toBeFocused();
  await page.keyboard.up("ArrowRight");
  await expect(medium).toBeChecked();
  await name.fill("inventory");
  await name.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "New database" })).toBeFocused();
  await expect(
    page.getByRole("list", { name: "Databases" }).getByRole("listitem").filter({ hasText: "inventory" }),
  ).toContainText("Medium");
  await expect(page.getByRole("region", { name: /Notifications/ }).getByRole("listitem")).toContainText(
    "Provisioning inventory",
  );
});
