import type { Meta, StoryObj } from "@storybook/react-vite";
import { Label } from "./label";
import { Switch } from "./switch";

const meta: Meta<typeof Switch> = { title: "Primitives/Switch", component: Switch };
export default meta;
type Story = StoryObj<typeof Switch>;

function Row({ id, label, ...props }: React.ComponentProps<typeof Switch> & { id: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} {...props} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

export const States: Story = {
  render: () => (
    <div className="grid gap-3">
      <Row id="off" label="Off" />
      <Row id="on" label="On" defaultChecked />
      <Row id="off-disabled" label="Off, disabled" disabled />
      <Row id="on-disabled" label="On, disabled" defaultChecked disabled />
      <Row id="invalid" label="Invalid" aria-invalid />
    </div>
  ),
};

export const Small: Story = {
  render: () => (
    <div className="grid gap-3">
      <Row id="small-off" label="Pooled connection" size="sm" />
      <Row id="small-on" label="Pooled connection" size="sm" defaultChecked />
    </div>
  ),
};
