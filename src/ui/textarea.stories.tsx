import type { Meta, StoryObj } from "@storybook/react-vite";
import { Label } from "./label";
import { Textarea } from "./textarea";

const meta: Meta<typeof Textarea> = { title: "Primitives/Textarea", component: Textarea };
export default meta;
type Story = StoryObj<typeof Textarea>;

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid w-72 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-4">
      <Field label="Empty" id="empty">
        <Textarea id="empty" placeholder="What changed, and why" />
      </Field>
      <Field label="Filled" id="filled">
        <Textarea id="filled" defaultValue="Adds the archive table and its index." />
      </Field>
      <Field label="Invalid" id="invalid">
        <Textarea id="invalid" defaultValue="" aria-invalid />
      </Field>
      <Field label="Disabled" id="disabled">
        <Textarea id="disabled" defaultValue="Adds the archive table." disabled />
      </Field>
    </div>
  ),
};

// It grows with its content.
export const LongValue: Story = {
  render: () => (
    <Field label="Description" id="long">
      <Textarea
        id="long"
        defaultValue={Array.from(
          { length: 8 },
          (_, index) => `Step ${index + 1}: create table public.orders_${index + 1} with its indexes.`,
        ).join("\n")}
      />
    </Field>
  ),
};
