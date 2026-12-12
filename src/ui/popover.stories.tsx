import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
import { Input } from "./input";
import { Label } from "./label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "./popover";

const meta: Meta<typeof Popover> = {
  title: "Primitives/Popover",
  component: Popover,
  decorators: [
    (Story) => (
      <div className="flex min-h-64 items-start justify-center p-8">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Popover>;

// Opens the popover, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  const popover = await within(document.body).findByRole("dialog");
  // It fades in: visible once the animation has started.
  await waitFor(() => expect(popover).toBeVisible());
};

export const Open: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Autosuspend</Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Autosuspend">
        <PopoverHeader>
          <PopoverTitle>Autosuspend</PopoverTitle>
          <PopoverDescription>Compute stops after this long without a connection.</PopoverDescription>
        </PopoverHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="minutes">Minutes</Label>
          <Input id="minutes" type="number" defaultValue={5} />
        </div>
      </PopoverContent>
    </Popover>
  ),
  play: open,
};

export const AlignedToTheStart: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Filter</Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Filter" className="w-56">
        Rows where status is not archived.
      </PopoverContent>
    </Popover>
  ),
  play: open,
};

export const LongContent: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Why is this disabled?</Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Why is this disabled?">
        <PopoverHeader>
          <PopoverTitle>
            The branch analytics-warehouse-production-eu-central is protected
          </PopoverTitle>
          <PopoverDescription>
            Only an owner of the project can restore a protected branch. Ask an owner, or restore
            into a new branch and compare the two before you switch your connections over.
          </PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  ),
  play: open,
};
