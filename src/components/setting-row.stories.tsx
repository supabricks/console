import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";
import { Section } from "./section";
import { SettingList, SettingRow } from "./setting-row";

const meta: Meta<typeof SettingList> = { title: "Patterns/SettingRow", component: SettingList };
export default meta;
type Story = StoryObj<typeof SettingList>;

// Values to read.
export const Values: Story = {
  render: () => (
    <Section title="About">
      <SettingList>
        <SettingRow label="Created">14 August 2026</SettingRow>
        <SettingRow label="Definition">supabricks.toml, format 2, installed revision 3</SettingRow>
        <SettingRow label="Contains">4 databases, 2 sync pipelines, 6 notebooks, 3 jobs</SettingRow>
      </SettingList>
    </Section>
  ),
};

function Preferences() {
  const [readOnly, setReadOnly] = useState(true);
  const [rows, setRows] = useState("200");
  const [name, setName] = useState("sales-analytics");
  return (
    <Section
      title="Your preferences"
      description="These apply to you in this project and are kept in this browser."
    >
      <SettingList>
        <SettingRow
          label="SQL editor starts read-only"
          description="Writing needs a switch in the editor each time."
        >
          {({ labelId, descriptionId }) => (
            <Switch
              checked={readOnly}
              onCheckedChange={setReadOnly}
              aria-labelledby={labelId}
              aria-describedby={descriptionId}
            />
          )}
        </SettingRow>
        <SettingRow
          label="Rows shown when browsing a table"
          description="More rows take longer to load."
        >
          {({ labelId, descriptionId }) => (
            <Select value={rows} onValueChange={setRows}>
              <SelectTrigger
                size="sm"
                className="w-56 max-w-full"
                aria-labelledby={labelId}
                aria-describedby={descriptionId}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["50", "100", "200", "500", "1000"].map((count) => (
                  <SelectItem key={count} value={count}>
                    {count}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </SettingRow>
        <SettingRow label="Display name" description="Shown in the sidebar and in exports.">
          {({ labelId, descriptionId }) => (
            <Input
              className="max-w-sm"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-labelledby={labelId}
              aria-describedby={descriptionId}
            />
          )}
        </SettingRow>
      </SettingList>
    </Section>
  );
}

// Controls named by their rows.
export const Controls: Story = { render: () => <Preferences /> };

// Without room for both, the control goes under its label.
export const Narrow: Story = {
  render: () => (
    <div className="max-w-sm">
      <Preferences />
    </div>
  ),
};
