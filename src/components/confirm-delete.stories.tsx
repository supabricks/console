import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { ConfirmDelete } from "./confirm-delete";

const meta: Meta = { title: "Patterns/ConfirmDelete" };
export default meta;
type Story = StoryObj;

function Delete({ pending, error }: { pending?: boolean; error?: string }) {
  const [isOpen, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  return (
    <div className="grid justify-items-start gap-3">
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete database
      </Button>
      <output className="text-xs text-muted-foreground">{gone ? "orders-db is gone." : "orders-db is here."}</output>
      <ConfirmDelete
        open={isOpen}
        onOpenChange={setOpen}
        kind="database"
        name="orders-db"
        description="This cannot be undone."
        consequences={[
          "Its 3 branches and their data are deleted.",
          "The sync pipeline that reads from it stops. Analytical tables already published stay.",
          "Backups are kept for 7 days and then deleted.",
        ]}
        onConfirm={() => {
          setGone(true);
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
  const dialog = await within(document.body).findByRole("alertdialog");
  await waitFor(() => expect(dialog).toBeVisible());
};

// The button waits for the name.
export const Open: Story = { render: () => <Delete />, play: open };

export const NameTyped: Story = {
  render: () => <Delete />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("alertdialog"));
    await userEvent.type(dialog.getByRole("textbox"), "orders-db");
    await expect(dialog.getByRole("button", { name: "Delete database" })).toBeEnabled();
  },
};

export const Pending: Story = { render: () => <Delete pending />, play: open };

export const Failed: Story = {
  render: () => <Delete error="orders-db was not deleted: a restore is running on it. Try again when it has finished." />,
  play: open,
};
