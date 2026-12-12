import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { InlineSaveField } from "./inline-save-field";

const meta: Meta<typeof InlineSaveField> = {
  title: "Patterns/InlineSaveField",
  component: InlineSaveField,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof InlineSaveField>;

function Description({ start = "Orders and payments", saving = false }: { start?: string; saving?: boolean }) {
  const [saved, setSaved] = useState("Orders and payments");
  const [value, setValue] = useState(start);
  return (
    <InlineSaveField
      label="Description"
      dirty={value !== saved}
      saving={saving}
      onSave={() => setSaved(value)}
    >
      {(field) => (
        <Input {...field.props} value={value} onChange={(event) => setValue(event.target.value)} />
      )}
    </InlineSaveField>
  );
}

// Nothing to save yet: the button waits.
export const Unchanged: Story = { render: () => <Description /> };

export const Changed: Story = { render: () => <Description start="Orders, payments and refunds" /> };

export const Saving: Story = {
  render: () => <Description start="Orders, payments and refunds" saving />,
};

// Enter in the field saves, and the button waits again.
export const SavedWithEnter: Story = {
  render: () => <Description />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByRole("button", { name: "Save Description" });
    await expect(save).toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox", { name: "Description" }), " (EU)");
    await expect(save).toBeEnabled();
    await userEvent.keyboard("{Enter}");
    await expect(save).toBeDisabled();
  },
};

function Name() {
  const [value, setValue] = useState("sales analytics");
  return (
    <InlineSaveField
      label="Name"
      saveLabel="Rename"
      hint="Letters, digits and hyphens. Its ID does not change."
      error={/^[a-zA-Z0-9-]*$/.test(value) ? undefined : "Take out the space: a name has letters, digits and hyphens."}
      dirty={value !== "sales-analytics"}
      onSave={() => {}}
    >
      {(field) => (
        <Input {...field.props} value={value} onChange={(event) => setValue(event.target.value)} />
      )}
    </InlineSaveField>
  );
}

// A value that is refused cannot be saved, and the field says why.
export const WithAnError: Story = { render: () => <Name /> };

function IdleTimeout() {
  const [value, setValue] = useState("30");
  return (
    <InlineSaveField
      label="Idle timeout"
      hint="A suspended compute uses no CPU or memory. The next connection wakes it."
      dirty={value !== "5"}
      onSave={() => {}}
    >
      {(field) => (
        <Select value={value} onValueChange={setValue}>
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
    </InlineSaveField>
  );
}

export const ASelect: Story = { render: () => <IdleTimeout /> };
