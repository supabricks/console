import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { TooltipProvider } from "@/ui/tooltip";
import { SecretValueDialog } from "./secret-value-dialog";
import { WriteOnlyValue } from "./write-only-value";

const meta: Meta = {
  title: "Patterns/WriteOnlyValue",
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

export const Set: Story = {
  render: () => (
    <div className="max-w-md">
      <WriteOnlyValue of="STRIPE_KEY" set detail="Set 2 October by ana@example.com. Version 3." onReplace={() => {}} />
    </div>
  ),
};

export const NotSet: Story = {
  render: () => (
    <div className="max-w-md">
      <WriteOnlyValue of="STRIPE_KEY" set={false} onReplace={() => {}} />
    </div>
  ),
};

export const Narrow: Story = {
  render: () => (
    <div className="w-60">
      <WriteOnlyValue of="the client secret" set detail="Set 2 October by ana@example.com. Version 3." onReplace={() => {}} />
    </div>
  ),
};

function Secret({
  set = true,
  singleLine,
  pending,
  error,
}: {
  set?: boolean;
  singleLine?: boolean;
  pending?: boolean;
  error?: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const [version, setVersion] = useState(set ? 3 : 0);
  return (
    <div className="max-w-md">
      <WriteOnlyValue
        of={singleLine ? "the client secret" : "STRIPE_KEY"}
        set={version > 0}
        detail={`Set 2 October by ana@example.com. Version ${version}.`}
        onReplace={() => setOpen(true)}
      />
      <SecretValueDialog
        open={isOpen}
        onOpenChange={setOpen}
        name={singleLine ? "the client secret" : "STRIPE_KEY"}
        mono={!singleLine}
        replaces={version > 0}
        {...(singleLine
          ? { singleLine: true, description: "Sign-in uses the new one from the next request." }
          : {
              hint: "Up to 64 KiB. Stored encrypted.",
              maxBytes: 64 * 1024,
              description: "It cannot be read back once it is saved. Code that reads it gets the new value from its next run.",
            })}
        onSave={() => {
          setVersion(version + 1);
          setOpen(false);
        }}
        pending={pending}
        error={error}
      />
    </div>
  );
}

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  await waitFor(() => expect(document.querySelector('[data-slot="confirm-dialog"]')).toBeVisible());
};

// The dialog that replaces it. What is typed is covered.
export const Replacing: Story = {
  render: () => <Secret />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.type(dialog.getByRole("textbox", { name: "New value" }), "sk_live_51Hq8dK2eZvKYlo2C");
    await expect(dialog.getByRole("button", { name: "Replace value" })).toBeEnabled();
  },
};

// Shown, when it is asked for.
export const ReplacingShown: Story = {
  render: () => <Secret />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.type(dialog.getByRole("textbox", { name: "New value" }), "sk_live_51Hq8dK2eZvKYlo2C");
    await userEvent.click(dialog.getByRole("button", { name: "Show value" }));
    await expect(dialog.getByRole("button", { name: "Hide value" })).toBeVisible();
  },
};

export const SettingTheFirst: Story = { render: () => <Secret set={false} />, play: open };

// A value of one line is a password field.
export const OneLine: Story = { render: () => <Secret singleLine />, play: open };

export const NotSaved: Story = {
  render: () => <Secret error="The value was not saved: you may use STRIPE_KEY but not manage it." />,
  play: open,
};
