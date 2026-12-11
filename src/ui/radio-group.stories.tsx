import type { Meta, StoryObj } from "@storybook/react-vite";
import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";

const meta: Meta<typeof RadioGroup> = { title: "Primitives/RadioGroup", component: RadioGroup };
export default meta;
type Story = StoryObj<typeof RadioGroup>;

const MODES = [
  ["snapshot", "Snapshot"],
  ["incremental", "Incremental"],
  ["continuous", "Continuous"],
] as const;

function Modes(props: React.ComponentProps<typeof RadioGroup> & { prefix: string; invalid?: boolean }) {
  const { prefix, invalid, ...group } = props;
  return (
    <RadioGroup aria-label="Sync mode" {...group}>
      {MODES.map(([value, label]) => (
        <div key={value} className="flex items-center gap-2">
          <RadioGroupItem id={`${prefix}-${value}`} value={value} aria-invalid={invalid} />
          <Label htmlFor={`${prefix}-${value}`}>{label}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}

export const States: Story = {
  render: () => (
    <div className="grid grid-cols-4 gap-8">
      <Modes prefix="none" />
      <Modes prefix="chosen" defaultValue="incremental" />
      <Modes prefix="disabled" defaultValue="incremental" disabled />
      <Modes prefix="invalid" invalid />
    </div>
  ),
};

export const OneDisabled: Story = {
  render: () => (
    <RadioGroup aria-label="Sync mode" defaultValue="snapshot">
      {MODES.map(([value, label]) => (
        <div key={value} className="flex items-center gap-2">
          <RadioGroupItem id={`one-${value}`} value={value} disabled={value === "continuous"} />
          <Label htmlFor={`one-${value}`}>{label}</Label>
        </div>
      ))}
    </RadioGroup>
  ),
};
