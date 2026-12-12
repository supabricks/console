import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { PlusIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Toaster } from "@/ui/sonner";
import { FormDialog } from "../form-dialog";
import { FormField } from "../form-field";
import { NameField } from "../name-field";
import { nameProblem } from "../name-rule";
import type { NameRule } from "../name-rule";
import { notify } from "../notify";
import { PageHeader } from "../page-header";
import { RadioCard, RadioCards } from "../radio-card";
import { RowList, RowListItem } from "../row-list";
import { StatusBadge } from "../status-badge";
import type { StatusName } from "../status";

// A proving page of wave 4: the dialog that makes a database, as its page
// would have it. A form in a dialog with a name that has a rule, selects,
// a choice of size as cards, a button that waits, a failure said in the
// dialog, and the toast that follows the database while it is made.
const meta: Meta = {
  title: "Proving pages/Provision database",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="mx-auto min-h-[40rem] max-w-[1240px] px-8 py-7">
        <Story />
        {/* Toasts stay until dismissed, so that a screenshot sees them. */}
        <Toaster duration={Infinity} />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj;

const NAME: NameRule = {
  pattern: /^[a-z][a-z0-9_-]{0,62}$/,
  words: "Lowercase letters, digits, hyphens and underscores, starting with a letter.",
};

const SIZES = [
  ["xs", "Extra small", "0.5 vCPU", "2 GB", "50 connections"],
  ["s", "Small", "2 vCPU", "8 GB", "100 connections"],
  ["m", "Medium", "4 vCPU", "16 GB", "200 connections"],
  ["l", "Large", "8 vCPU", "32 GB", "400 connections"],
] as const;

interface Database {
  readonly name: string;
  readonly state: StatusName;
  readonly size: string;
}

const EXISTING: Database[] = [
  { name: "orders-db", state: "running", size: "Small" },
  { name: "billing-db", state: "suspended", size: "Extra small" },
];

function Page({
  typed = "",
  pending = false,
  error,
}: {
  typed?: string;
  pending?: boolean;
  error?: string;
}) {
  const [databases, setDatabases] = useState(EXISTING);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(typed);
  const [size, setSize] = useState("s");
  const [suspend, setSuspend] = useState("5");
  const [start, setStart] = useState("empty");
  const [asked, setAsked] = useState(false);
  const taken = databases.map((database) => database.name);
  const problem = nameProblem(name, NAME, taken);

  const create = () => {
    if (problem) {
      // The button was pressed with the name in error: say why now.
      setAsked(true);
      return;
    }
    const label = SIZES.find(([id]) => id === size)?.[1] ?? size;
    setDatabases([...databases, { name, state: "provisioning", size: label }]);
    notify.started({ kind: "database", name }, `Provisioning ${name}…`);
    setOpen(false);
    setName("");
    setAsked(false);
  };

  return (
    <>
      <PageHeader
        title="Databases"
        description="PostgreSQL databases in this project."
        actions={
          <Button onClick={() => setOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            New database
          </Button>
        }
      />
      <RowList label="Databases" boxed>
        {databases.map((database) => (
          <RowListItem
            key={database.name}
            title={<span className="font-mono text-[0.8125rem]">{database.name}</span>}
            sub={database.size}
            trail={<StatusBadge status={database.state} />}
          />
        ))}
      </RowList>

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="New database"
        description="A PostgreSQL database with its own main branch. You can branch it, resize it and suspend it later."
        submitLabel="Create database"
        onSubmit={create}
        dirty={name.length > 0}
        pending={pending}
        error={error}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <NameField
            label="Name"
            value={name}
            onChange={setName}
            rule={NAME}
            taken={taken}
            takenMessage={(used) => `A database called ${used} exists.`}
            showProblem={asked}
            placeholder="inventory"
            disabled={pending}
          />
          <FormField label="PostgreSQL version">
            {(field) => (
              <Select defaultValue="17" disabled={pending}>
                <SelectTrigger {...field.props} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="17">PostgreSQL 17.8</SelectItem>
                  <SelectItem value="16" disabled>
                    PostgreSQL 16 (not bundled)
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
        </div>
        <FormField
          group
          label="Compute size"
          hint="It can be changed later. A resize restarts the compute once."
        >
          {(field) => (
            <RadioCards
              {...field.props}
              value={size}
              onValueChange={setSize}
              disabled={pending}
              className="grid-cols-2 sm:grid-cols-4"
            >
              {SIZES.map(([id, label, vcpu, memory, connections]) => (
                <RadioCard
                  key={id}
                  value={id}
                  title={label}
                  meta={
                    <>
                      <span>{vcpu}</span>
                      <span>{memory}</span>
                      <span>{connections}</span>
                    </>
                  }
                />
              ))}
            </RadioCards>
          )}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Suspend when idle"
            hint="A suspended database wakes on the next connection."
          >
            {(field) => (
              <Select value={suspend} onValueChange={setSuspend} disabled={pending}>
                <SelectTrigger {...field.props} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">After 5 minutes</SelectItem>
                  <SelectItem value="30">After 30 minutes</SelectItem>
                  <SelectItem value="60">After 1 hour</SelectItem>
                  <SelectItem value="0">Never (always on)</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField label="Start with">
            {(field) => (
              <Select value={start} onValueChange={setStart} disabled={pending}>
                <SelectTrigger {...field.props} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="empty">An empty database</SelectItem>
                  <SelectItem value="file">Import a file after creation</SelectItem>
                  <SelectItem value="backup">Restore from a backup bundle</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
        </div>
      </FormDialog>
    </>
  );
}

const dialog = async () => {
  const found = await within(document.body).findByRole("dialog", {
    name: "New database",
  });
  await waitFor(() => expect(found).toBeVisible());
  return within(found);
};

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "New database" }));
  await dialog();
};

// The dialog as it opens: the cursor in the name, nothing in error yet.
export const Default: Story = { render: () => <Page />, play: open };

// Pressed with no name: the field says what is wrong, and nothing is made.
export const PressedTooSoon: Story = {
  render: () => <Page />,
  play: async (context) => {
    await open(context);
    const form = await dialog();
    await userEvent.click(form.getByRole("button", { name: "Create database" }));
    await expect(form.getByRole("textbox", { name: "Name" })).toBeInvalid();
  },
};

export const NameInUse: Story = {
  render: () => <Page typed="orders-db" />,
  play: async (context) => {
    await open(context);
    const form = await dialog();
    await userEvent.click(form.getByRole("button", { name: "Create database" }));
    await expect(form.getByText("A database called orders-db exists.")).toBeVisible();
  },
};

export const Creating: Story = {
  render: () => <Page typed="inventory" pending />,
  play: open,
};

export const Refused: Story = {
  render: () => (
    <Page
      typed="inventory"
      error="The database was not created: this project has reached its limit of 2 databases."
    />
  ),
  play: open,
};

// Made: the dialog closes, the list has the new database, and a toast
// follows it while it is provisioned.
export const Created: Story = {
  render: () => <Page />,
  play: async (context) => {
    await open(context);
    const form = await dialog();
    await userEvent.type(form.getByRole("textbox", { name: "Name" }), "inventory");
    await userEvent.click(form.getByRole("radio", { name: "Medium" }));
    await userEvent.click(form.getByRole("button", { name: "Create database" }));
    const page = within(context.canvasElement);
    await expect(await page.findByText("inventory")).toBeVisible();
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    const toast = await within(document.body).findByText("Provisioning inventory…");
    await waitFor(() => expect(toast).toBeVisible());
  },
};
