import { type ReactNode, useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { TooltipProvider } from "@/ui/tooltip";
import { CopyOnceSecretDialog, type CopyOnceSecretDialogProps } from "./copy-once-secret-dialog";
import { KeyValueEditor } from "./key-value-editor";
import { keyValueRow } from "./key-value-rows";
import { SecretValueDialog, type SecretValueDialogProps } from "./secret-value-dialog";
import { WriteOnlyValue } from "./write-only-value";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const withTooltips = (ui: ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);

function once(props: Partial<CopyOnceSecretDialogProps> = {}) {
  const onOpenChange = vi.fn();
  const onCreate = vi.fn();
  const all: CopyOnceSecretDialogProps = {
    open: true,
    onOpenChange,
    title: "Issue a token for weekly-export",
    description: "The token acts with this account's roles.",
    createLabel: "Issue token",
    onCreate,
    secret: undefined,
    secretLabel: "Token for weekly-export",
    secretNote: "It expires in 15 minutes.",
    ...props,
  };
  const view = render(<CopyOnceSecretDialog {...all} />);
  return { onOpenChange, onCreate, all, ...view };
}

test("first the dialog says what is made, and makes it when asked", async () => {
  const { onOpenChange, onCreate } = once({ children: <input aria-label="Expires after" /> });
  const dialog = screen.getByRole("dialog", { name: "Issue a token for weekly-export" });
  expect(dialog).toHaveAccessibleDescription("The token acts with this account's roles.");
  expect(dialog).toHaveAttribute("data-step", "create");
  const user = userEvent.setup();
  // Enter in a field is the action.
  await user.type(within(dialog).getByRole("textbox", { name: "Expires after" }), "15{Enter}");
  expect(onCreate).toHaveBeenCalledOnce();
  expect(onOpenChange).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test("while it is being made nothing closes the dialog, and a failure is said in it", async () => {
  const { onOpenChange, onCreate, all, rerender } = once({ pending: true });
  expect(screen.getByRole("button", { name: "Issue token" })).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await userEvent.keyboard("{Escape}");
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(onCreate).not.toHaveBeenCalled();
  rerender(<CopyOnceSecretDialog {...all} pending={false} error="The account is disabled." />);
  expect(screen.getByRole("alert")).toHaveTextContent("Error: The account is disabled.");
  expect(screen.getByRole("button", { name: "Issue token" })).toBeEnabled();
});

test("then the secret is shown whole, and focus is on the button that copies it", () => {
  const { all, rerender } = once();
  rerender(<CopyOnceSecretDialog {...all} secret="sbs_9fQ2mX7c" />);
  const dialog = screen.getByRole("dialog", { name: "Copy the token now" });
  expect(dialog).toHaveAccessibleDescription("This is the only time it is shown. It expires in 15 minutes.");
  expect(dialog).toHaveAttribute("data-step", "secret");
  expect(within(dialog).getByText("Token for weekly-export")).toBeVisible();
  expect(within(dialog).getByText("sbs_9fQ2mX7c")).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Copy token" })).toHaveFocus();
  expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
});

test("a secret that has not been copied is not closed by accident, and Done asks first", async () => {
  const { onOpenChange } = once({ secret: "sbs_9fQ2mX7c", noun: "password" });
  expect(screen.getByRole("dialog", { name: "Copy the password now" })).toBeVisible();
  const user = userEvent.setup();
  await user.keyboard("{Escape}");
  expect(onOpenChange).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Warning: The password has not been copied. Once this is closed it cannot be shown again.",
  );
  await user.click(screen.getByRole("button", { name: "Close without copying" }));
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test("once it has been copied Done closes, and the next secret is to be copied for itself", async () => {
  // user-event gives the page a clipboard.
  const user = userEvent.setup();
  const { onOpenChange, all, rerender } = once({ secret: "sbs_first" });
  await user.click(screen.getByRole("button", { name: "Copy token" }));
  expect(await screen.findByText("Copied.")).toBeVisible();
  expect(await navigator.clipboard.readText()).toBe("sbs_first");
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);

  rerender(<CopyOnceSecretDialog {...all} secret="sbs_second" />);
  expect(screen.queryByText("Copied.")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByRole("button", { name: "Close without copying" })).toBeVisible();
  // Copying it after the warning takes the warning away.
  await user.click(screen.getByRole("button", { name: "Copy token" }));
  expect(await screen.findByRole("button", { name: "Done" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a write-only value says that there is one and never what it is", async () => {
  const onReplace = vi.fn();
  const { rerender, container } = render(
    <WriteOnlyValue of="STRIPE_KEY" set detail="Set 2 October. Version 3." onReplace={onReplace} />,
  );
  expect(container).toHaveTextContent("Set. It cannot be read back.");
  expect(screen.getByText("Set 2 October. Version 3.")).toBeVisible();
  // The words on the button begin its name.
  const replace = screen.getByRole("button", { name: "Replace value of STRIPE_KEY" });
  expect(replace).toHaveTextContent(/^Replace/);
  await userEvent.click(replace);
  expect(onReplace).toHaveBeenCalledOnce();

  rerender(<WriteOnlyValue of="STRIPE_KEY" set={false} detail="Never shown" onReplace={onReplace} />);
  expect(screen.getByText("No value yet")).toBeVisible();
  expect(screen.queryByText("Never shown")).toBeNull();
  expect(screen.getByRole("button", { name: "Set value of STRIPE_KEY" })).toHaveTextContent(/^Set value/);
});

function Value(props: Partial<SecretValueDialogProps> & { onSave?: (value: string) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <TooltipProvider>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <SecretValueDialog
        open={open}
        onOpenChange={setOpen}
        name="STRIPE_KEY"
        replaces
        onSave={() => {}}
        {...props}
      />
    </TooltipProvider>
  );
}

test("a secret is typed covered, shown when asked, and showing it does not save it", async () => {
  const onSave = vi.fn();
  render(<Value onSave={onSave} />);
  const dialog = screen.getByRole("dialog", { name: "Replace the value of STRIPE_KEY" });
  expect(dialog).toHaveAccessibleDescription("It cannot be read back once it is saved.");
  const field = within(dialog).getByRole("textbox", { name: "New value" });
  const save = within(dialog).getByRole("button", { name: "Replace value" });
  expect(save).toBeDisabled();
  expect(field.className).toContain("text-security");
  const user = userEvent.setup();
  await user.type(field, "sk_live_51H");
  expect(save).toBeEnabled();
  // The button that shows it is in the form and is not the form's button.
  await user.click(within(dialog).getByRole("button", { name: "Show value" }));
  expect(onSave).not.toHaveBeenCalled();
  expect(field.className).not.toContain("text-security");
  await user.click(within(dialog).getByRole("button", { name: "Hide value" }));
  expect(field.className).toContain("text-security");
  await user.click(save);
  expect(onSave).toHaveBeenCalledExactlyOnceWith("sk_live_51H");
});

test("what was typed is gone when the dialog has been closed", async () => {
  render(<Value />);
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "New value" }), "sk_live_51H");
  await user.click(screen.getByRole("button", { name: "Show value" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("textbox", { name: "New value" })).toHaveValue("");
  // And it is covered again.
  expect(screen.getByRole("button", { name: "Show value" })).toBeVisible();
});

test("a value over the size is refused in words, counted in bytes", async () => {
  render(<Value maxBytes={5} replaces={false} hint="Up to 5 bytes." />);
  expect(screen.getByRole("dialog", { name: "Set the value of STRIPE_KEY" })).toBeVisible();
  const field = screen.getByRole("textbox", { name: "Value" });
  expect(field).toHaveAccessibleDescription("Up to 5 bytes.");
  const user = userEvent.setup();
  await user.type(field, "héll");
  // Four letters and five bytes.
  expect(screen.getByRole("button", { name: "Set value" })).toBeEnabled();
  await user.type(field, "o");
  expect(field).toBeInvalid();
  expect(field).toHaveAccessibleDescription("Up to 5 bytes. Error: The value is 6 B. The most is 5 B.");
  expect(screen.getByRole("button", { name: "Set value" })).toBeDisabled();
});

test("a value of one line is a password field, for which Enter saves", async () => {
  const onSave = vi.fn();
  render(<Value singleLine name="the client secret" onSave={onSave} />);
  const field = screen.getByLabelText("New value");
  expect(field).toHaveAttribute("type", "password");
  expect(field).toHaveAttribute("autocomplete", "off");
  const user = userEvent.setup();
  await user.type(field, "s3cret");
  await user.click(screen.getByRole("button", { name: "Show value" }));
  expect(field).toHaveAttribute("type", "text");
  expect(onSave).not.toHaveBeenCalled();
  await user.type(field, "{Enter}");
  expect(onSave).toHaveBeenCalledExactlyOnceWith("s3cret");
});

test("an icon button in a form is not the form's submit button", async () => {
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  withTooltips(
    <form onSubmit={onSubmit}>
      <KeyValueEditor label="Parameters" rows={[keyValueRow("a", "1")]} onChange={() => {}} />
    </form>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Remove a" }));
  expect(onSubmit).not.toHaveBeenCalled();
});
