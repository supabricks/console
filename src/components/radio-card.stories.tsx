import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { CalendarClockIcon, CopyIcon, RadioIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Input } from "@/ui/input";
import { FormField } from "./form-field";
import { RadioCard, RadioCards } from "./radio-card";

const meta: Meta = { title: "Patterns/RadioCards" };
export default meta;
type Story = StoryObj;

type Mode = "continuous" | "scheduled" | "snapshot";

function Modes({ start = "continuous" }: { start?: Mode }) {
  const [mode, setMode] = useState<Mode>(start);
  return (
    <div className="max-w-3xl">
      <FormField group label="Mode" hint="How changes reach the analytical tables.">
        {(field) => (
          <RadioCards {...field.props} value={mode} onValueChange={setMode} className="@container sm:grid-cols-3">
            <RadioCard
              value="continuous"
              icon={<RadioIcon />}
              title="Continuous"
              pill={<Badge variant="secondary">Recommended</Badge>}
              description="Changes are captured as they happen and published every few seconds."
            />
            <RadioCard
              value="scheduled"
              icon={<CalendarClockIcon />}
              title="On a schedule"
              description="Changes are captured as they happen and published at set times."
            />
            <RadioCard
              value="snapshot"
              icon={<CopyIcon />}
              title="Full copy"
              description="Each run copies the tables whole. Nothing is captured in between."
            />
          </RadioCards>
        )}
      </FormField>
    </div>
  );
}

export const AcrossThePage: Story = { render: () => <Modes /> };

const SIZES = [
  ["xs", "Extra small", "0.5 vCPU", "2 GB", "50 connections"],
  ["s", "Small", "2 vCPU", "8 GB", "100 connections"],
  ["m", "Medium", "4 vCPU", "16 GB", "200 connections"],
  ["l", "Large", "8 vCPU", "32 GB", "400 connections"],
] as const;

function Sizes() {
  const [size, setSize] = useState<string>("s");
  return (
    <div className="max-w-3xl">
      <RadioCards aria-label="Compute size" value={size} onValueChange={setSize} className="grid-cols-2 sm:grid-cols-4">
        {SIZES.map(([id, label, vcpu, memory, connections]) => (
          <RadioCard
            key={id}
            value={id}
            title={label}
            disabled={id === "l"}
            description={id === "l" ? "Not on this plan" : undefined}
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
    </div>
  );
}

// Lines that are part of each option, and one that cannot be chosen.
export const WithFigures: Story = { render: () => <Sizes /> };

function BranchPoint() {
  const [point, setPoint] = useState<"now" | "time" | "lsn">("time");
  return (
    <div className="max-w-md">
      <RadioCards aria-label="Branch from" value={point} onValueChange={setPoint}>
        <RadioCard value="now" title="Now" description="The newest data of the parent branch." />
        <RadioCard value="time" title="A moment in the past" description="Any time in the last 7 days.">
          <FormField label="Date and time, UTC">
            {(field) => <Input {...field.props} defaultValue="2026-10-08 09:14" className="font-mono text-[0.8125rem]" />}
          </FormField>
        </RadioCard>
        <RadioCard value="lsn" title="A position in the log" description="For restoring to just before a known change.">
          <FormField label="LSN">
            {(field) => <Input {...field.props} placeholder="0/3A1F2C8" className="font-mono text-[0.8125rem]" />}
          </FormField>
        </RadioCard>
      </RadioCards>
    </div>
  );
}

// The chosen card shows the settings only it has.
export const WithSettingsInside: Story = {
  render: () => <BranchPoint />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("textbox", { name: "Date and time, UTC" })).toBeVisible();
    await userEvent.click(canvas.getByText("A position in the log"));
    await expect(canvas.getByRole("radio", { name: "A position in the log" })).toBeChecked();
    await expect(canvas.getByRole("textbox", { name: "LSN" })).toBeVisible();
    await expect(canvas.queryByRole("textbox", { name: "Date and time, UTC" })).toBeNull();
  },
};

function Nothing() {
  const [role, setRole] = useState<string | undefined>(undefined);
  return (
    <div className="max-w-md">
      <FormField group label="Role" error="Choose a role.">
        {(field) => (
          <RadioCards {...field.props} value={role} onValueChange={setRole}>
            <RadioCard value="viewer" title="Viewer" description="Reads data and dashboards." />
            <RadioCard value="developer" title="Developer" description="Also changes databases, pipelines and jobs." />
          </RadioCards>
        )}
      </FormField>
    </div>
  );
}

// Nothing chosen yet, and the form has asked.
export const NothingChosen: Story = { render: () => <Nothing /> };
