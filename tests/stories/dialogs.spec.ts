import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../pages/fixtures.ts";

// The dialogs of wave 4 in Chrome, under each profile's policy: where focus
// starts and returns, what closes one, how one fits a narrow window, and
// what the accessibility check cannot see through a dialog's overlay.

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
