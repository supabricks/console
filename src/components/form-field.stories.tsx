import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@/ui/badge";
import { Input } from "@/ui/input";
import { RadioGroup, RadioGroupItem } from "@/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";
import { FormField } from "./form-field";

const meta: Meta<typeof FormField> = {
  title: "Patterns/FormField",
  component: FormField,
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof FormField>;

export const Default: Story = {
  render: () => (
    <FormField label="Description">
      {(field) => <Input {...field.props} defaultValue="Orders and payments" />}
    </FormField>
  ),
};

// The hint says what to enter, or what the value does.
export const WithAHint: Story = {
  render: () => (
    <FormField label="Batch interval" hint="Between 1 and 300 seconds. Changes are written once in each interval.">
      {(field) => <Input {...field.props} type="number" defaultValue={10} className="w-28" />}
    </FormField>
  ),
};

// The error says how to put it right. The hint stays.
export const WithAnError: Story = {
  render: () => (
    <FormField
      label="Batch interval"
      hint="Between 1 and 300 seconds. Changes are written once in each interval."
      error="Enter 300 or less. The freshness target of 10 seconds needs 10 or less."
    >
      {(field) => <Input {...field.props} type="number" defaultValue={900} className="w-28" />}
    </FormField>
  ),
};

export const OptionalWithATag: Story = {
  render: () => (
    <FormField label="Comment" optional tag={<Badge variant="outline">Shown in the catalog</Badge>}>
      {(field) => <Textarea {...field.props} rows={3} />}
    </FormField>
  ),
};

// A select takes the same props, on its trigger.
export const ASelect: Story = {
  render: () => (
    <FormField label="Schedule" hint="Times are UTC.">
      {(field) => (
        <Select defaultValue="3600">
          <SelectTrigger {...field.props} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">Manual only</SelectItem>
            <SelectItem value="900">Every 15 minutes</SelectItem>
            <SelectItem value="3600">Every hour</SelectItem>
            <SelectItem value="86400">Every day</SelectItem>
          </SelectContent>
        </Select>
      )}
    </FormField>
  ),
};

function Mode() {
  const [mode, setMode] = useState("continuous");
  return (
    <FormField group label="Mode" hint="How changes reach the analytical tables.">
      {(field) => (
        <RadioGroup {...field.props} value={mode} onValueChange={setMode}>
          {[
            ["continuous", "Continuous"],
            ["scheduled", "On a schedule"],
            ["snapshot", "Full copy each run"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={value!} /> {label}
            </label>
          ))}
        </RadioGroup>
      )}
    </FormField>
  );
}

// A control that is several controls: the label names the group.
export const AGroup: Story = { render: () => <Mode /> };

// Fields side by side start their controls on one line, whatever is under them.
export const SideBySide: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField label="Freshness target" hint="How far behind PostgreSQL the tables may be before an alert is raised.">
        {(field) => <Input {...field.props} defaultValue="10 s" />}
      </FormField>
      <FormField label="Batch interval">{(field) => <Input {...field.props} defaultValue="2 s" />}</FormField>
    </div>
  ),
};

export const LongLabel: Story = {
  render: () => (
    <FormField
      label="Number of days that changes to this table are kept for point-in-time queries"
      optional
    >
      {(field) => <Input {...field.props} type="number" defaultValue={7} />}
    </FormField>
  ),
};
