import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./select";

const meta: Meta<typeof Select> = { title: "Primitives/Select", component: Select };
export default meta;
type Story = StoryObj<typeof Select>;

const REGIONS = ["Frankfurt", "Dublin", "Virginia", "Oregon", "Singapore"];

function Regions(props: React.ComponentProps<typeof Select> & { size?: "sm" | "default"; invalid?: boolean }) {
  const { size, invalid, ...select } = props;
  return (
    <Select {...select}>
      <SelectTrigger aria-label="Region" size={size} aria-invalid={invalid} className="w-48">
        <SelectValue placeholder="Choose a region" />
      </SelectTrigger>
      <SelectContent>
        {REGIONS.map((region) => (
          <SelectItem key={region} value={region} disabled={region === "Oregon"}>
            {region}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-start gap-3">
      <Regions />
      <Regions defaultValue="Dublin" />
      <Regions defaultValue="Dublin" size="sm" />
      <Regions defaultValue="Dublin" disabled />
      <Regions invalid />
    </div>
  ),
};

// While the list is open Radix hides the rest of the page from assistive
// technology and keeps focus inside the list, so the trigger cannot be
// reached. The accessibility check sees a focusable trigger inside a hidden
// region and, unlike for a dialog, does not recognise the open list as the
// reason. src/ui/select.test.tsx checks where focus goes.
const openList = { a11y: { skip: ["aria-hidden-focus"] } };

// Opens the list, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("combobox"));
  const list = await within(document.body).findByRole("listbox");
  // It fades in: visible once the animation has started.
  await waitFor(() => expect(list).toBeVisible());
};

export const Open: Story = {
  render: () => <Regions defaultValue="Dublin" />,
  play: open,
  parameters: openList,
};

export const Groups: Story = {
  render: () => (
    <Select defaultValue="pg17">
      <SelectTrigger aria-label="Engine version" className="w-56">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          <SelectLabel>PostgreSQL</SelectLabel>
          <SelectItem value="pg17">PostgreSQL 17</SelectItem>
          <SelectItem value="pg16">PostgreSQL 16</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel>Spark</SelectLabel>
          <SelectItem value="spark4">Spark 4, Sail</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  ),
  play: open,
  parameters: openList,
};

// More items than fit: the list scrolls and shows its scroll buttons.
export const LongList: Story = {
  render: () => (
    <Select defaultValue="table_01">
      <SelectTrigger aria-label="Table" className="w-64">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-48">
        {Array.from({ length: 40 }, (_, index) => {
          const name = `table_${String(index + 1).padStart(2, "0")}`;
          return (
            <SelectItem key={name} value={name}>
              public.{name}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  ),
  play: open,
  parameters: openList,
};
