import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { Toaster } from "@/ui/sonner";
import { notify } from "./notify";

const meta: Meta<typeof Toaster> = {
  title: "Patterns/Notify",
  component: Toaster,
  // Toasts stay until dismissed, so that a screenshot sees them.
  args: { duration: Infinity, expand: true, visibleToasts: 5 },
  decorators: [
    (Story) => (
      <div className="min-h-96">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Toaster>;

// Presses the buttons in order and waits for so many toasts.
const press =
  (count: number): Story["play"] =>
  async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole("button")) await userEvent.click(button);
    const region = await within(document.body).findByRole("region");
    await waitFor(() => expect(within(region).getAllByRole("listitem")).toHaveLength(count));
    for (const item of within(region).getAllByRole("listitem"))
      await waitFor(() => expect(item).toBeVisible());
  };

const DB = { kind: "database", name: "orders-db" };
const PIPELINE = { kind: "pipeline", name: "orders-db / main" };

export const Done: Story = {
  render: (args) => (
    <>
      <Button variant="outline" onClick={() => notify.success("Branch preview-checkout created")}>
        Create branch
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: press(1),
};

// It stays until it is dismissed, and has a button for that.
export const NotDone: Story = {
  render: (args) => (
    <>
      <Button
        variant="outline"
        onClick={() =>
          notify.error("The branch was not created", {
            description: "preview-checkout already exists in orders-db.",
          })
        }
      >
        Create branch
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: press(1),
};

// An operation that takes a while, on its way.
export const Started: Story = {
  render: (args) => (
    <>
      <Button variant="outline" onClick={() => notify.started(DB, "Resizing orders-db to Medium…")}>
        Resize
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: press(1),
};

// What is said next of the same thing takes the place of what was said
// before: one toast, not two.
export const StartedThenFinished: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => notify.started(DB, "Resizing orders-db to Medium…")}>
        Start
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          notify.finished(DB, "orders-db is now Medium", {
            description: "4 vCPU, 16 GB.",
            action: { label: "Open", onClick: () => {} },
          })
        }
      >
        Finish
      </Button>
      <Toaster {...args} />
    </div>
  ),
  play: press(1),
};

export const StartedThenFailed: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => notify.started(DB, "Resizing orders-db to Medium…")}>
        Start
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          notify.failed(DB, "orders-db was not resized", {
            description: "The compute did not restart. It is still Small.",
            action: { label: "Try again", onClick: () => {} },
          })
        }
      >
        Fail
      </Button>
      <Toaster {...args} />
    </div>
  ),
  play: press(1),
};

// Two things at once have a toast each.
export const TwoThings: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => notify.started(DB, "Resizing orders-db to Medium…")}>
        Resize
      </Button>
      <Button variant="outline" onClick={() => notify.started(PIPELINE, "Copying 12 tables again…")}>
        Resync
      </Button>
      <Button variant="outline" onClick={() => notify.finished(PIPELINE, "Resync complete", { description: "Version 42 is published." })}>
        Finish resync
      </Button>
      <Toaster {...args} />
    </div>
  ),
  play: press(2),
};
