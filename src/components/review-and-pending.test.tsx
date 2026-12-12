import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { type Change, ChangeReview } from "./change-review";
import { PendingChangesBar } from "./pending-changes-bar";
import { ReviewDialog } from "./review-dialog";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const CHANGES: Change[] = [
  { id: "cpu", label: "CPU", before: "2 vCPU", after: "4 vCPU" },
  { id: "g", kind: "add", verb: "Grant", label: "sales.orders to Analysts" },
  { id: "r", kind: "remove", label: "the old index" },
];

test("a change review is a named list that says each value now and after, and each thing added or removed", () => {
  render(<ChangeReview label="Changes to orders-db" changes={CHANGES} />);
  const list = screen.getByRole("list", { name: "Changes to orders-db" });
  const rows = within(list).getAllByRole("listitem");
  // The arrow is for the eye; the words are for a screen reader.
  expect(rows.map((row) => row.textContent)).toEqual([
    "CPUnow 2 vCPUwill be 4 vCPU",
    "Grantsales.orders to Analysts",
    "Removethe old index",
  ]);
  expect(rows.map((row) => row.getAttribute("data-kind"))).toEqual(["change", "add", "remove"]);
  // A list that fits is not a stop for the Tab key.
  expect(list).not.toHaveAttribute("tabindex");
});

test("a review dialog shows the changes and the consequences, and its button says what it does", async () => {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ReviewDialog
      open
      onOpenChange={onOpenChange}
      title="Resize orders-db?"
      description="Review what changes before applying."
      changesLabel="Changes to orders-db"
      changes={CHANGES}
      consequences={["The compute restarts once."]}
      confirmLabel="Resize to Medium"
      cancelLabel="Back"
      onConfirm={onConfirm}
    />,
  );
  const dialog = screen.getByRole("dialog", { name: "Resize orders-db?" });
  expect(dialog).toHaveAccessibleDescription("Review what changes before applying.");
  expect(within(dialog).getByRole("list", { name: "Changes to orders-db" })).toBeVisible();
  expect(within(dialog).getByText("The compute restarts once.")).toBeVisible();
  const user = userEvent.setup();
  await user.click(within(dialog).getByRole("button", { name: "Resize to Medium" }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onOpenChange).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole("button", { name: "Back" }));
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test("a review that was refused stays, with why", () => {
  render(
    <ReviewDialog
      open
      onOpenChange={() => {}}
      title="Review the plan"
      changes={CHANGES}
      confirmLabel="Apply 3 changes"
      onConfirm={() => {}}
      error="The publication is at revision 15 now."
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Error: The publication is at revision 15 now.");
  expect(screen.getByRole("list", { name: "Changes" })).toBeVisible();
});

function bar(props: Partial<Parameters<typeof PendingChangesBar>[0]> = {}) {
  const onApply = vi.fn();
  const onDiscard = vi.fn();
  const view = render(
    <PendingChangesBar count={0} applyLabel="Review plan" onApply={onApply} onDiscard={onDiscard} {...props} />,
  );
  return { onApply, onDiscard, ...view };
}

test("with nothing waiting the bar is a place with nothing in it, there to speak when something is", () => {
  const { rerender } = bar();
  const region = screen.getByRole("region", { name: "Changes not yet applied" });
  expect(region).toHaveTextContent("");
  expect(within(region).queryByRole("button")).toBeNull();
  const says = region.querySelector("[aria-live]")!;
  rerender(<PendingChangesBar count={1} applyLabel="Review plan" onApply={() => {}} onDiscard={() => {}} />);
  // The same element, so that what arrives in it is announced.
  expect(region.querySelector("[aria-live]")).toBe(says);
  expect(says).toHaveTextContent("1 unsaved change");
});

test("the bar counts in the page's own words and says what waiting means", async () => {
  const { onApply, onDiscard } = bar({
    count: 3,
    noun: { one: "unapplied change", many: "unapplied changes" },
    note: "Nothing has changed for readers yet.",
  });
  expect(screen.getByRole("region")).toHaveTextContent("3 unapplied changes. Nothing has changed for readers yet.");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Review plan" }));
  expect(onApply).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "Discard" }));
  expect(onDiscard).toHaveBeenCalledOnce();
});

test("while the changes are being applied both buttons wait", async () => {
  const { onApply, onDiscard } = bar({ count: 2, pending: true, variant: "docked" });
  const apply = screen.getByRole("button", { name: "Review plan" });
  expect(apply).toBeDisabled();
  expect(apply).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("button", { name: "Discard" })).toBeDisabled();
  await userEvent.click(apply);
  expect(onApply).not.toHaveBeenCalled();
  expect(onDiscard).not.toHaveBeenCalled();
  expect(screen.getByRole("region")).toHaveAttribute("data-variant", "docked");
});
