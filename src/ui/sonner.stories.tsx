import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
import { Toaster } from "./sonner";
import { toast } from "./toast";

const meta: Meta<typeof Toaster> = {
  title: "Primitives/Toaster",
  component: Toaster,
  // Toasts stay until dismissed, so that a screenshot sees them.
  args: { duration: Infinity },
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

// Shows the toasts, so that the screenshot and the checks see them.
const show =
  (count: number): Story["play"] =>
  async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole("button")) await userEvent.click(button);
    const region = await within(document.body).findByRole("region");
    await waitFor(() => expect(within(region).getAllByRole("listitem")).toHaveLength(count));
    // They slide in: visible once the animation has started.
    for (const item of within(region).getAllByRole("listitem"))
      await waitFor(() => expect(item).toBeVisible());
  };

export const Plain: Story = {
  render: (args) => (
    <>
      <Button onClick={() => toast("Branch created")}>Create branch</Button>
      <Toaster {...args} />
    </>
  ),
  play: show(1),
};

export const WithDescription: Story = {
  render: (args) => (
    <>
      <Button
        onClick={() =>
          toast.success("Exported 1,204 entries", {
            description: "audit-2026-11-14.csv is in your downloads.",
          })
        }
      >
        Export
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: show(1),
};

// One of each kind, stacked and expanded.
export const Kinds: Story = {
  args: { expand: true, visibleToasts: 5 },
  render: (args) => (
    <div className="flex flex-wrap gap-2">
      <Toaster {...args} />
      <Button variant="outline" onClick={() => toast.success("Branch created")}>
        Success
      </Button>
      <Button variant="outline" onClick={() => toast.info("Compute resumes on the next connection")}>
        Info
      </Button>
      <Button variant="outline" onClick={() => toast.warning("Storage is at 92 percent")}>
        Warning
      </Button>
      <Button variant="outline" onClick={() => toast.error("The restore failed")}>
        Error
      </Button>
      <Button variant="outline" onClick={() => toast.loading("Restoring the branch")}>
        Loading
      </Button>
    </div>
  ),
  play: show(5),
};

export const WithAction: Story = {
  render: (args) => (
    <>
      <Button
        onClick={() =>
          toast("Branch preview-checkout deleted", {
            action: { label: "Undo", onClick: () => {} },
          })
        }
      >
        Delete branch
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: show(1),
};

export const LongText: Story = {
  render: (args) => (
    <>
      <Button
        onClick={() =>
          toast.error(
            "The sync of analytics-warehouse-production-eu-central.public.orders_archive stopped",
            {
              description:
                "The destination refused the batch because a column changed type from integer to text between two snapshots.",
            },
          )
        }
      >
        Run the sync
      </Button>
      <Toaster {...args} />
    </>
  ),
  play: show(1),
};
