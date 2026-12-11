import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { SearchInput } from "./search-input";

const meta: Meta<typeof SearchInput> = { title: "Patterns/SearchInput", component: SearchInput };
export default meta;
type Story = StoryObj<typeof SearchInput>;

function Field({ start = "" }: { start?: string }) {
  const [value, setValue] = useState(start);
  return <SearchInput label="Filter jobs" value={value} onChange={setValue} />;
}

export const Empty: Story = { render: () => <Field /> };

// While it holds something, a button empties it.
export const WithText: Story = { render: () => <Field start="nightly" /> };

export const Cleared: Story = {
  render: () => <Field start="nightly" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
    await expect(canvas.getByRole("textbox", { name: "Filter jobs" })).toHaveValue("");
    await expect(canvas.getByRole("textbox", { name: "Filter jobs" })).toHaveFocus();
    await expect(canvas.queryByRole("button", { name: "Clear" })).toBeNull();
  },
};
