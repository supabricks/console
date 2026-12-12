import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { CopyOnceSecretDialog } from "./copy-once-secret-dialog";
import { FormField } from "./form-field";

const meta: Meta = { title: "Patterns/CopyOnceSecretDialog" };
export default meta;
type Story = StoryObj;

const TOKEN = "sbs_9fQ2mX7cTk4LwZ1pRa8VnEy3HdB6uJ0s";

function Issue({ pending, error, made }: { pending?: boolean; error?: string; made?: boolean }) {
  const [isOpen, setOpen] = useState(false);
  const [secret, setSecret] = useState<string | undefined>(made ? TOKEN : undefined);
  const [ttl, setTtl] = useState("15");
  return (
    <div className="grid justify-items-start gap-3">
      <Button variant="outline" onClick={() => setOpen(true)}>
        Issue token
      </Button>
      <CopyOnceSecretDialog
        open={isOpen}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next && !made) setSecret(undefined);
        }}
        title={
          <>
            Issue a token for <span className="font-mono text-[0.9375rem]">weekly-export</span>
          </>
        }
        description="The token acts with this account's roles and grants until it expires."
        createLabel="Issue token"
        onCreate={() => setSecret(TOKEN)}
        pending={pending}
        error={error}
        secret={secret}
        secretLabel="Token for weekly-export"
        secretNote={`It expires in ${ttl} minutes.`}
      >
        <FormField label="Expires after" hint="One hour is the longest a token can last.">
          {(field) => (
            <Select value={ttl} onValueChange={setTtl}>
              <SelectTrigger {...field.props} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["5", "15", "30", "60"].map((minutes) => (
                  <SelectItem key={minutes} value={minutes}>
                    {minutes} minutes
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </CopyOnceSecretDialog>
    </div>
  );
}

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  await waitFor(() => expect(document.querySelector('[data-slot="copy-once-secret-dialog"]')).toBeVisible());
};

// First, what is made.
export const Making: Story = { render: () => <Issue />, play: open };

export const BeingMade: Story = { render: () => <Issue pending />, play: open };

export const NotMade: Story = {
  render: () => <Issue error="The token was not issued: the account is disabled." />,
  play: open,
};

// Then the secret, once.
export const Shown: Story = { render: () => <Issue made />, play: open };

// Closing before it has been copied asks first.
export const ClosedBeforeCopying: Story = {
  render: () => <Issue made />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Done" }));
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Close without copying" })).toBeVisible();
  },
};

// From the one step to the other, as a person goes.
export const FromMakingToShown: Story = {
  render: () => <Issue />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Issue token" }));
    await expect(await dialog.findByText(TOKEN)).toBeVisible();
    await waitFor(() => expect(dialog.getByRole("button", { name: "Copy token" })).toHaveFocus());
  },
};
