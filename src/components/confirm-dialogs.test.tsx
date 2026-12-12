import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ConfirmDelete } from "./confirm-delete";
import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";
import { confirmsName } from "./confirm-rules";
import { ConsequenceList } from "./consequence-list";

function ask(props: Partial<ConfirmDialogProps> = {}) {
  const onOpenChange = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      title="Reset the password of app_rw?"
      confirmLabel="Reset password"
      {...props}
    />,
  );
  return { onOpenChange, onConfirm };
}

test("a confirmation is a dialog named by its question, and it says its description and its consequences", () => {
  ask({ description: "Applications fail to connect.", consequences: ["Open connections stay open.", "It cannot be undone."] });
  const dialog = screen.getByRole("dialog", { name: "Reset the password of app_rw?" });
  expect(dialog).toHaveAccessibleDescription(
    "Applications fail to connect. Open connections stay open. It cannot be undone.",
  );
  expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
  // Cancel and the action, and no third way out drawn in the corner.
  expect(within(dialog).getAllByRole("button").map((button) => button.textContent)).toEqual([
    "Cancel",
    "Reset password",
  ]);
});

test("a confirmation with only a title has nothing to describe it, and says nothing to the console", () => {
  ask();
  expect(screen.getByRole("dialog")).not.toHaveAttribute("aria-describedby");
});

test("a destructive one is an alert dialog, and neither button closes it for the page", async () => {
  const { onOpenChange, onConfirm } = ask({ destructive: true, description: "Applications fail to connect." });
  const dialog = screen.getByRole("alertdialog", { name: "Reset the password of app_rw?" });
  expect(dialog).toHaveAccessibleDescription("Applications fail to connect.");
  const user = userEvent.setup();
  await user.click(within(dialog).getByRole("button", { name: "Reset password" }));
  expect(onConfirm).toHaveBeenCalledOnce();
  // The page closes it, when the action is done.
  expect(onOpenChange).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  await user.keyboard("{Escape}");
  expect(onOpenChange).toHaveBeenCalledTimes(2);
  expect(onConfirm).toHaveBeenCalledOnce();
});

test("while the action is on its way the dialog waits: no second press, no closing", async () => {
  const { onOpenChange, onConfirm } = ask({ pending: true });
  const action = screen.getByRole("button", { name: "Reset password" });
  expect(action).toBeDisabled();
  expect(action).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  const user = userEvent.setup();
  await user.click(action);
  await user.keyboard("{Escape}");
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onOpenChange).not.toHaveBeenCalled();
});

test("an action that failed is said in the dialog, as an alert", () => {
  ask({ error: "The compute did not answer." });
  expect(screen.getByRole("alert")).toHaveTextContent("Error: The compute did not answer.");
  expect(screen.getByRole("button", { name: "Reset password" })).toBeEnabled();
});

test("Enter in a field of the dialog is the action, once the answer is ready", async () => {
  function WithField() {
    const [typed, setTyped] = useState("");
    const [done, setDone] = useState(0);
    return (
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Replace main?"
        confirmLabel="Replace main"
        confirmDisabled={typed !== "yes"}
        onConfirm={() => setDone(done + 1)}
      >
        <input aria-label="Answer" value={typed} onChange={(event) => setTyped(event.target.value)} />
        <output>Done {done}</output>
      </ConfirmDialog>
    );
  }
  render(<WithField />);
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Answer" }), "ye{Enter}");
  expect(screen.getByText("Done 0")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Replace main" })).toBeDisabled();
  await user.keyboard("s{Enter}");
  expect(screen.getByText("Done 1")).toBeInTheDocument();
});

test("a typed name confirms with spaces around it and not in another case", () => {
  expect(confirmsName("orders-db", "orders-db")).toBe(true);
  expect(confirmsName(" orders-db\n", "orders-db")).toBe(true);
  expect(confirmsName("Orders-DB", "orders-db")).toBe(false);
  expect(confirmsName("orders", "orders-db")).toBe(false);
  // A thing without a name is not confirmed by typing nothing.
  expect(confirmsName("", "")).toBe(false);
});

function Delete({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDelete
        open={open}
        onOpenChange={setOpen}
        kind="database"
        name="orders-db"
        consequences={["Its 3 branches are deleted."]}
        onConfirm={() => {
          onConfirm();
          // As a page does when the thing is gone: by its own state.
          setOpen(false);
        }}
      />
    </>
  );
}

test("a delete names the thing, and its button waits for the name to be typed", async () => {
  const onConfirm = vi.fn();
  render(<Delete onConfirm={onConfirm} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete database orders-db?" });
  expect(dialog).toHaveAccessibleDescription("Its 3 branches are deleted.");
  const action = within(dialog).getByRole("button", { name: "Delete database" });
  const field = within(dialog).getByRole("textbox", { name: "Type orders-db to confirm" });
  expect(action).toBeDisabled();
  await user.type(field, "orders-d{Enter}");
  expect(action).toBeDisabled();
  expect(onConfirm).not.toHaveBeenCalled();
  await user.type(field, "b ");
  expect(action).toBeEnabled();
  await user.keyboard("{Enter}");
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(screen.queryByRole("alertdialog")).toBeNull();

  // Opened again, it asks again.
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("textbox", { name: "Type orders-db to confirm" })).toHaveValue("");
  expect(screen.getByRole("button", { name: "Delete database" })).toBeDisabled();
});

test("a delete can be another action, and waits with its field while it is on its way", () => {
  render(
    <ConfirmDelete open onOpenChange={() => {}} kind="extension" name="pg_trgm" action="Drop" onConfirm={() => {}} pending />,
  );
  const dialog = screen.getByRole("alertdialog", { name: "Drop extension pg_trgm?" });
  expect(within(dialog).getByRole("button", { name: "Drop extension" })).toHaveAttribute("aria-busy", "true");
  expect(within(dialog).getByRole("textbox")).toBeDisabled();
});

test("a consequence list is a list of its sentences, and nothing at all when there are none", () => {
  const { container, rerender } = render(<ConsequenceList label="What happens" items={["One.", "Two."]} />);
  expect(screen.getByText("What happens")).toBeVisible();
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["One.", "Two."]);
  rerender(<ConsequenceList label="What happens" items={[]} />);
  expect(container).toBeEmptyDOMElement();
});
