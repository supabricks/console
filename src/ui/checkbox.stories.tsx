import type { Meta, StoryObj } from "@storybook/react-vite";
import { Checkbox } from "./checkbox";
import { Label } from "./label";

const meta: Meta<typeof Checkbox> = { title: "Primitives/Checkbox", component: Checkbox };
export default meta;
type Story = StoryObj<typeof Checkbox>;

function Row({ id, label, ...props }: React.ComponentProps<typeof Checkbox> & { id: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} {...props} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

export const States: Story = {
  render: () => (
    <div className="grid gap-3">
      <Row id="off" label="Unchecked" />
      <Row id="on" label="Checked" defaultChecked />
      <Row id="off-disabled" label="Unchecked, disabled" disabled />
      <Row id="on-disabled" label="Checked, disabled" defaultChecked disabled />
      <Row id="invalid" label="Invalid" aria-invalid />
      <Row id="on-invalid" label="Checked, invalid" defaultChecked aria-invalid />
    </div>
  ),
};

// A checkbox that stands for several things, of which some are chosen.
export const Indeterminate: Story = {
  render: () => (
    <div className="grid gap-3">
      <Row id="some" label="Some rows selected" checked="indeterminate" />
      <Row id="some-disabled" label="Some rows selected, disabled" checked="indeterminate" disabled />
    </div>
  ),
};

// In a table a checkbox has no visible label and takes its name from aria-label.
export const WithoutVisibleLabel: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Checkbox aria-label="Select all rows" />
      <Checkbox aria-label="Select row 1" defaultChecked />
    </div>
  ),
};
