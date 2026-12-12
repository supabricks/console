import type { Meta, StoryObj } from "@storybook/react-vite";
import { ShieldAlertIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { Callout } from "./callout";

const meta: Meta<typeof Callout> = { title: "Patterns/Callout", component: Callout };
export default meta;
type Story = StoryObj<typeof Callout>;

// In the flow of a page: a title, a sentence and one action.
export const Inline: Story = {
  args: {
    tone: "destructive",
    title: "The destination refused the last batch",
    children:
      "A column changed type from integer to text between two snapshots. The analytical tables have not updated since 09:41 UTC.",
    action: <Button size="sm">Review resync</Button>,
  },
};

export const Tones: Story = {
  render: () => (
    <div className="grid gap-3">
      <Callout tone="destructive" title="The restore failed">
        The branch is unchanged.
      </Callout>
      <Callout tone="warning" title="STRIPE_KEY is required but has no value">
        Runs that read it will fail until it is set.
      </Callout>
      <Callout tone="success" title="The import finished">
        12,408 rows were written to public.orders_archive.
      </Callout>
      <Callout tone="info" title="Compute resumes on the next connection">
        The first query after a suspend takes a few seconds longer.
      </Callout>
      <Callout title="Limits are shared by every project">
        One busy project can slow down the others.
      </Callout>
    </div>
  ),
};

// Without a title the text is the message, as under a form field.
export const TextOnly: Story = {
  render: () => (
    <div className="grid max-w-md gap-3">
      <Callout tone="destructive" role="alert">
        orders.parquet is 2.4 GB. The largest file that can be imported here is 1 GB.
      </Callout>
      <Callout tone="warning">
        Two columns will be read as text because their values are not all numbers.
      </Callout>
    </div>
  ),
};

// One line under the page header. The whole banner is the link's target.
export const Banner: Story = {
  render: () => (
    <div className="grid gap-3">
      <Callout
        variant="banner"
        tone="destructive"
        title="Sync is blocked on checkout / main."
        link={{ href: "#/sync/checkout-main", label: "Review" }}
      >
        The destination refused the last batch.
      </Callout>
      <Callout
        variant="banner"
        tone="warning"
        title="The folder has changed since revision 12 was installed."
        link={{ href: "#/project/deploy", label: "Review changes" }}
      >
        The database checkout and one migration are not in effect yet.
      </Callout>
    </div>
  ),
};

// A bar across the top of a pane.
export const Strip: Story = {
  render: () => (
    <div className="overflow-hidden rounded-lg border">
      <Callout
        variant="strip"
        tone="warning"
        icon={<ShieldAlertIcon />}
        action={
          <Button variant="outline" size="xs">
            Use a branch
          </Button>
        }
      >
        You are editing the default branch <span className="font-mono">main</span>. Changes apply
        to live data when committed.
      </Callout>
      <div className="p-6 text-sm text-muted-foreground">The pane below the strip.</div>
    </div>
  ),
};

// Something worth knowing that asks for nothing.
export const Note: Story = {
  args: {
    variant: "note",
    title: "Limits per project",
    children:
      "Every limit on this server is shared: two analytical session slots, one incremental capture, one disk. A project cannot yet be given its own share, so one busy project can crowd out the others.",
  },
};

// Long text wraps, and the action moves below when there is no room.
export const Narrow: Story = {
  render: () => (
    <div className="grid max-w-sm gap-3">
      <Callout
        tone="warning"
        title="analytics-warehouse-production-eu-central is required but has no value"
        action={<Button size="sm">Set value</Button>}
      >
        Runs that read it will fail until it is set.
      </Callout>
      <Callout
        variant="banner"
        tone="destructive"
        title="Sync is blocked on analytics-warehouse-production-eu-central / main."
        link={{ href: "#/sync", label: "Review" }}
      >
        The destination refused the last batch.
      </Callout>
    </div>
  ),
};
