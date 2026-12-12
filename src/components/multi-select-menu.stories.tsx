import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { DropdownMenuItem } from "@/ui/dropdown-menu";
import { MultiSelectMenu } from "./multi-select-menu";

const meta: Meta = { title: "Patterns/MultiSelectMenu" };
export default meta;
type Story = StoryObj;

const DESTINATIONS = [
  { value: "oncall", label: "On-call webhook", detail: "Webhook" },
  { value: "data", label: "Data team", detail: "People" },
  { value: "ops", label: "ops@example.com", detail: "Email" },
  { value: "old", label: "Old pager", detail: "Not verified", disabled: true },
];

function Destinations({ start = [], disabled, size }: { start?: string[]; disabled?: boolean; size?: "sm" | "default" }) {
  const [value, setValue] = useState<string[]>(start);
  return (
    <div className="grid gap-3">
      <MultiSelectMenu
        label="Send replication lag to"
        options={DESTINATIONS}
        value={value}
        onValueChange={setValue}
        placeholder="Console only"
        heading="Also send to"
        footer={<DropdownMenuItem>Manage destinations</DropdownMenuItem>}
        disabled={disabled}
        size={size}
      />
      <output className="text-xs text-muted-foreground">Chosen: {value.join(" ") || "none"}</output>
    </div>
  );
}

export const NoneChosen: Story = { render: () => <Destinations /> };

export const OneChosen: Story = { render: () => <Destinations start={["data"]} /> };

// More than fit: the button keeps its width and cuts the names short.
export const SeveralChosen: Story = { render: () => <Destinations start={["oncall", "data", "ops"]} /> };

export const Small: Story = { render: () => <Destinations start={["data"]} size="sm" /> };

export const Disabled: Story = { render: () => <Destinations start={["data"]} disabled /> };

// The menu stays open while its boxes are ticked.
//
// While it is open the rest of the page is hidden from assistive technology
// and focus is kept in the menu. The accessibility check sees the button in
// a hidden region and does not take the open menu as the reason; see
// src/ui/dropdown-menu.stories.tsx.
export const Open: Story = {
  parameters: { a11y: { skip: ["aria-hidden-focus"] } },
  render: () => (
    <div className="min-h-64">
      <Destinations start={["data"]} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Send replication lag to: Data team" }));
    const menu = within(await within(document.body).findByRole("menu"));
    await userEvent.click(menu.getByRole("menuitemcheckbox", { name: /On-call webhook/ }));
    await expect(menu.getByRole("menuitemcheckbox", { name: /On-call webhook/ })).toBeChecked();
    // Chosen in the order of the options, not of the ticking.
    await expect(canvas.getByText("Chosen: oncall data")).toBeInTheDocument();
  },
};
