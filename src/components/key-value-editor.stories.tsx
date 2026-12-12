import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { TooltipProvider } from "@/ui/tooltip";
import { KeyValueEditor } from "./key-value-editor";
import { type KeyValueRow, keyValueRow } from "./key-value-rows";

const meta: Meta = {
  title: "Patterns/KeyValueEditor",
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

function Parameters({
  start,
  errors,
  max,
  disabled,
}: {
  start: readonly (readonly [string, string])[];
  errors?: (rows: readonly KeyValueRow[]) => Record<string, string>;
  max?: number;
  disabled?: boolean;
}) {
  const [rows, setRows] = useState<KeyValueRow[]>(() => start.map(([key, value]) => keyValueRow(key, value)));
  return (
    <div className="max-w-xl">
      <KeyValueEditor
        label="Parameters"
        rows={rows}
        onChange={setRows}
        keyPlaceholder="name"
        valuePlaceholder="value"
        addLabel="Add parameter"
        empty="No parameters. The query runs as it is written."
        errors={errors?.(rows) ?? {}}
        max={max}
        disabled={disabled}
        hint={
          <>
            Filled in at start: <span className="font-mono">{"{{ run.date }}"}</span>,{" "}
            <span className="font-mono">{"{{ data.version }}"}</span>.
          </>
        }
      />
    </div>
  );
}

const SOME = [
  ["region", "eu-west"],
  ["since", "{{ run.date }}"],
  ["min_total", "250"],
] as const;

export const SomeRows: Story = { render: () => <Parameters start={SOME} /> };

// Adding a row puts the cursor in it; removing one leaves focus beside
// where it was.
export const NoRows: Story = {
  render: () => <Parameters start={[]} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No parameters. The query runs as it is written.")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Add parameter" }));
    const name = canvas.getByRole("textbox", { name: "Name 1" });
    await expect(name).toHaveFocus();
    await userEvent.type(name, "region");
    await userEvent.click(canvas.getByRole("button", { name: "Remove region" }));
    await expect(canvas.getByRole("button", { name: "Add parameter" })).toHaveFocus();
  },
};

// A name used twice is found here; what else is wrong comes from the page.
export const WithErrors: Story = {
  render: () => (
    <Parameters
      start={[
        ["region", "eu-west"],
        ["region", "us-east"],
        ["2nd", "x"],
      ]}
      errors={(rows) =>
        Object.fromEntries(
          rows.filter((row) => /^\d/.test(row.key)).map((row) => [row.id, "A name starts with a letter."]),
        )
      }
    />
  ),
};

export const Full: Story = { render: () => <Parameters start={SOME} max={3} /> };

export const Disabled: Story = { render: () => <Parameters start={SOME} disabled /> };

export const LongValues: Story = {
  render: () => (
    <div className="w-72">
      <Parameters
        start={[
          ["a_parameter_with_a_long_name", "s3://warehouse-landing/exports/2026/10/08/orders/part-00000.parquet"],
          ["k", "v"],
        ]}
      />
    </div>
  ),
};
