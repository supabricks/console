import { type ReactNode, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { ConfirmDialog, type ConfirmDialogProps } from "./confirm-dialog";
import { confirmsName } from "./confirm-rules";
import { TypedConfirmField } from "./typed-confirm-field";

const meta: Meta = { title: "Patterns/ConfirmDialog" };
export default meta;
type Story = StoryObj;

// Opens the dialog, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  // A dialog or an alert dialog, by what it asks.
  await waitFor(() => expect(document.querySelector('[data-slot="confirm-dialog"]')).toBeVisible());
};

function Ask({
  button,
  children,
  ...dialog
}: Omit<ConfirmDialogProps, "open" | "onOpenChange" | "onConfirm"> & { button: string; children?: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [done, setDone] = useState(0);
  return (
    <div className="grid justify-items-start gap-3">
      <Button variant="outline" onClick={() => setOpen(true)}>
        {button}
      </Button>
      <output className="text-xs text-muted-foreground">Done {done} times.</output>
      <ConfirmDialog
        {...dialog}
        open={isOpen}
        onOpenChange={setOpen}
        onConfirm={() => {
          setDone(done + 1);
          setOpen(false);
        }}
      >
        {children}
      </ConfirmDialog>
    </div>
  );
}

// A change that is not a loss: the action is the plain button.
export const Plain: Story = {
  render: () => (
    <Ask
      button="Suspend compute"
      title="Suspend the compute of orders-db?"
      description="It resumes on the next connection, which then takes a few seconds longer."
      confirmLabel="Suspend compute"
    />
  ),
  play: open,
};

export const Destructive: Story = {
  render: () => (
    <Ask
      button="Reset password"
      destructive
      title={
        <>
          Reset the password of <span className="font-mono text-[0.9375rem]">app_rw</span>?
        </>
      }
      description="Every application that uses the password it has now will fail to connect until it is given the new one."
      confirmLabel="Reset password"
    />
  ),
  play: open,
};

export const WithConsequences: Story = {
  render: () => (
    <Ask
      button="Sign everyone out"
      destructive
      title="Sign everyone out?"
      description="All 14 sessions end now."
      consequences={[
        "Yours ends too. You sign in again.",
        "Every service token stops working until it is issued again.",
        "Notebooks that are running keep running.",
      ]}
      confirmLabel="Sign everyone out"
    />
  ),
  play: open,
};

// The action is on its way: the dialog waits and cannot be closed.
export const Pending: Story = {
  render: () => (
    <Ask
      button="Reset password"
      destructive
      pending
      title="Reset the password of app_rw?"
      description="Every application that uses the password it has now will fail to connect."
      confirmLabel="Reset password"
    />
  ),
  play: open,
};

// The action failed: the dialog stays, with why.
export const Failed: Story = {
  render: () => (
    <Ask
      button="Reset password"
      destructive
      error="The password was not reset: the compute did not answer. Nothing was changed."
      title="Reset the password of app_rw?"
      description="Every application that uses the password it has now will fail to connect."
      confirmLabel="Reset password"
    />
  ),
  play: open,
};

function Restore() {
  const [typed, setTyped] = useState("");
  return (
    <Ask
      button="Restore in place"
      destructive
      title="Replace main with its state of 8 October, 09:14?"
      consequences={[
        "Everything written to main after that moment is removed from it.",
        <>
          The state it has now is kept as branch{" "}
          <span className="font-mono text-xs">main-before-restore-20261008</span> for 7 days.
        </>,
        "12 open connections are closed. Applications reconnect on their own.",
      ]}
      confirmLabel="Replace main"
      confirmDisabled={!confirmsName(typed, "orders-db")}
    >
      <TypedConfirmField name="orders-db" value={typed} onChange={setTyped} />
    </Ask>
  );
}

// A field the answer needs: here, the name typed.
export const WithAField: Story = { render: () => <Restore />, play: open };

export const LongWords: Story = {
  render: () => (
    <Ask
      button="Drop extension"
      destructive
      title={
        <>
          Drop extension{" "}
          <span className="font-mono text-[0.9375rem] break-all">
            pg_stat_statements_with_a_very_long_extension_name_that_goes_on
          </span>
          ?
        </>
      }
      description="Functions, types and indexes that need it are dropped with it."
      confirmLabel="Drop extension and everything that depends on it"
      cancelLabel="Keep the extension"
    />
  ),
  play: open,
};
