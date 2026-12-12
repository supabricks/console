import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Textarea } from "@/ui/textarea";
import { FormDialog } from "./form-dialog";
import { FormField } from "./form-field";
import { NameField } from "./name-field";
import { nameProblem } from "./name-rule";
import type { NameRule } from "./name-rule";

const meta: Meta<typeof FormDialog> = { title: "Patterns/FormDialog", component: FormDialog };
export default meta;
type Story = StoryObj<typeof FormDialog>;

const RULE: NameRule = {
  pattern: /^[a-z][a-z0-9-]{0,62}$/,
  words: "Lowercase letters, digits and hyphens, starting with a letter.",
};
const TAKEN = ["main", "preview-eu"];

function NewBranch({
  typed = "",
  pending = false,
  error,
  fields = 0,
}: {
  typed?: string;
  pending?: boolean;
  error?: string;
  fields?: number;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(typed);
  const [note, setNote] = useState("");
  const [asked, setAsked] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        New branch
      </Button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New branch"
        description="A copy of main as it is now. It shares storage with main until either changes."
        submitLabel="Create branch"
        onSubmit={() => {
          if (nameProblem(name, RULE, TAKEN)) setAsked(true);
          else setOpen(false);
        }}
        dirty={name.length > 0 || note.length > 0}
        pending={pending}
        error={error}
        size="md"
      >
        <NameField
          label="Name"
          value={name}
          onChange={setName}
          rule={RULE}
          taken={TAKEN}
          showProblem={asked}
          disabled={pending}
        />
        <FormField label="Note" optional hint="Shown in the list of branches.">
          {(field) => (
            <Textarea
              {...field.props}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={pending}
            />
          )}
        </FormField>
        {Array.from({ length: fields }, (_, index) => (
          <FormField key={index} label={`Setting ${index + 1}`}>
            {(field) => <Input {...field.props} defaultValue="" disabled={pending} />}
          </FormField>
        ))}
      </FormDialog>
    </>
  );
}

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "New branch" }));
  const dialog = await within(document.body).findByRole("dialog", { name: "New branch" });
  await waitFor(() => expect(dialog).toBeVisible());
};

export const Default: Story = { render: () => <NewBranch />, play: open };

// Pressed with the name in use: the field says so, and has the cursor.
export const PressedWithAProblem: Story = {
  render: () => <NewBranch typed="main" />,
  play: async (context) => {
    await open(context);
    const dialog = within(await within(document.body).findByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Create branch" }));
    const name = dialog.getByRole("textbox", { name: "Name" });
    await expect(name).toBeInvalid();
    await waitFor(() => expect(name).toHaveFocus());
  },
};

export const Waiting: Story = { render: () => <NewBranch typed="preview-us" pending />, play: open };

export const Refused: Story = {
  render: () => (
    <NewBranch typed="preview-us" error="The branch was not created: this database has reached its limit of 10 branches." />
  ),
  play: open,
};

// More fields than the window is tall: they scroll between the title and
// the buttons, which stay where they are.
export const TallerThanTheWindow: Story = { render: () => <NewBranch fields={12} />, play: open };
