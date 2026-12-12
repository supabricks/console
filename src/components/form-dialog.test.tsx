import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Input } from "@/ui/input";
import { FormDialog } from "./form-dialog";
import { FormField } from "./form-field";

function Form({ onSubmit = vi.fn(), refuse = false }: { onSubmit?: () => void; refuse?: boolean }) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState("");
  const [wrong, setWrong] = useState(false);
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      title="New branch"
      submitLabel="Create branch"
      dirty={name.length > 0}
      onSubmit={() => {
        onSubmit();
        if (refuse) setWrong(true);
      }}
    >
      <FormField label="Note">{(field) => <Input {...field.props} />}</FormField>
      <FormField label="Name" error={wrong ? "Enter a name." : undefined}>
        {(field) => <Input {...field.props} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
    </FormDialog>
  );
}

test("a form in a dialog is a dialog named by its title, sent by its button or by Enter in a field, and it does not close itself", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<Form onSubmit={onSubmit} />);
  const dialog = screen.getByRole("dialog", { name: "New branch" });
  // Focus starts in the first field, not on Cancel.
  expect(within(dialog).getByRole("textbox", { name: "Note" })).toHaveFocus();
  await user.keyboard("a note{Enter}");
  expect(onSubmit).toHaveBeenCalledTimes(1);
  await user.click(within(dialog).getByRole("button", { name: "Create branch" }));
  expect(onSubmit).toHaveBeenCalledTimes(2);
  expect(dialog).toBeInTheDocument();
});

test("when the page answers a press by marking a field as wrong, focus goes to that field", async () => {
  const user = userEvent.setup();
  render(<Form refuse />);
  await user.click(screen.getByRole("button", { name: "Create branch" }));
  const name = screen.getByRole("textbox", { name: "Name" });
  expect(name).toBeInvalid();
  await waitFor(() => expect(name).toHaveFocus());
});

test("a form that is waiting cannot be sent again or cancelled, and one that is not ready cannot be sent", async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  const { rerender } = render(
    <FormDialog open onOpenChange={() => {}} title="New branch" submitLabel="Create branch" onSubmit={onSubmit} pending>
      <FormField label="Name">{(field) => <Input {...field.props} />}</FormField>
    </FormDialog>,
  );
  const send = screen.getByRole("button", { name: "Create branch" });
  expect(send).toBeDisabled();
  expect(send).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  rerender(
    <FormDialog open onOpenChange={() => {}} title="New branch" submitLabel="Create branch" onSubmit={onSubmit} submitDisabled>
      <FormField label="Name">{(field) => <Input {...field.props} />}</FormField>
    </FormDialog>,
  );
  await user.type(screen.getByRole("textbox", { name: "Name" }), "x{Enter}");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("what the service refused is said in the dialog as an alert", () => {
  render(
    <FormDialog
      open
      onOpenChange={() => {}}
      title="New branch"
      submitLabel="Create branch"
      onSubmit={() => {}}
      error="The branch was not created."
    >
      <FormField label="Name">{(field) => <Input {...field.props} />}</FormField>
    </FormDialog>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("The branch was not created.");
});
