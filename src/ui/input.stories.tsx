import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "./input";
import { Label } from "./label";

const meta: Meta<typeof Input> = { title: "Primitives/Input", component: Input };
export default meta;
type Story = StoryObj<typeof Input>;

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid w-64 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-4">
      <Field label="Empty" id="empty">
        <Input id="empty" placeholder="orders_archive" />
      </Field>
      <Field label="Filled" id="filled">
        <Input id="filled" defaultValue="orders_archive" />
      </Field>
      <Field label="Invalid" id="invalid">
        <Input id="invalid" defaultValue="orders archive" aria-invalid />
      </Field>
      <Field label="Disabled" id="disabled">
        <Input id="disabled" defaultValue="orders_archive" disabled />
      </Field>
      <Field label="Read-only" id="readonly">
        <Input id="readonly" defaultValue="orders_archive" readOnly />
      </Field>
    </div>
  ),
};

export const Types: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-4">
      <Field label="Password" id="password">
        <Input id="password" type="password" defaultValue="not-a-real-secret" />
      </Field>
      <Field label="Number" id="number">
        <Input id="number" type="number" defaultValue={16} min={1} max={64} />
      </Field>
      <Field label="File" id="file">
        <Input id="file" type="file" />
      </Field>
    </div>
  ),
};

// A value longer than the field scrolls inside it and keeps the field's width.
export const LongValue: Story = {
  render: () => (
    <Field label="Connection string" id="long">
      <Input
        id="long"
        className="font-mono"
        defaultValue="postgresql://app_readwrite@ep-quiet-meadow-a1b2c3d4.eu-central-1.example.internal:5432/analytics_warehouse_production?sslmode=verify-full"
      />
    </Field>
  ),
};
