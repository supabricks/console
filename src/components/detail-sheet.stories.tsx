import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { type DetailFact, DetailSheet, DetailSheetSection } from "./detail-sheet";

const meta: Meta<typeof DetailSheet> = { title: "Patterns/DetailSheet", component: DetailSheet };
export default meta;
type Story = StoryObj<typeof DetailSheet>;

const FACTS: readonly DetailFact[] = [
  { label: "Started", value: "14 November 2026 at 09:41 UTC" },
  { label: "Took", value: "2 min 14 s" },
  { label: "Started by", value: "Schedule" },
  { label: "Ran as", value: "svc-reporting" },
  { label: "Ran", value: <span className="font-mono text-[12.5px]">rollups/orders.sql @ 4f2a91c</span> },
];

// The sheet is opened by state, as a row of a list would open it.
function Opened(props: Omit<React.ComponentProps<typeof DetailSheet>, "open" | "onOpenChange">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Run 128
      </Button>
      <DetailSheet open={open} onOpenChange={setOpen} {...props} />
    </>
  );
}

const play: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Run 128" }));
  const dialog = await within(document.body).findByRole("dialog");
  await waitFor(() => expect(dialog).toBeVisible());
};

export const Default: Story = {
  render: () => (
    <Opened
      title="Run 128"
      status={<Badge variant="secondary">Succeeded</Badge>}
      description={<span className="font-mono text-[13px]">nightly_orders_rollup</span>}
      facts={FACTS}
    >
      <DetailSheetSection title="What happened">
        <ol className="grid gap-1.5">
          <li>Waited 4 s for a session slot.</li>
          <li>Read analytical version 1,204.</li>
          <li>Wrote 12,408 rows to rollups.orders_daily.</li>
        </ol>
      </DetailSheetSection>
    </Opened>
  ),
  play,
};

// Buttons that stay at the bottom.
export const WithFooter: Story = {
  render: () => (
    <Opened
      title="Storage is above 90 percent"
      status={<Badge variant="destructive">Firing</Badge>}
      facts={[
        { label: "On", value: "checkout" },
        { label: "Reading", value: "92 percent" },
        { label: "Opened", value: "14 November 2026 at 09:41 UTC" },
      ]}
      footer={
        <>
          <Button variant="outline">Mute for a day</Button>
          <Button>Resolve</Button>
        </>
      }
    >
      <p className="text-[13px] leading-relaxed">
        The database checkout has used 46 GB of its 50 GB. Writes stop when it is full.
      </p>
    </Opened>
  ),
  play,
};

// A title and nothing else.
export const TitleOnly: Story = {
  render: () => <Opened title="preview-checkout" />,
  play,
};

// A long body scrolls between the title and the footer, which stay.
export const LongContent: Story = {
  render: () => (
    <Opened
      size="md"
      title="analytics-warehouse-production-eu-central-replica-for-quarterly-reporting"
      status={<Badge variant="secondary">Running</Badge>}
      description="A replica of the warehouse, read by the quarterly reports."
      facts={[
        ...FACTS,
        {
          label: "Folder",
          value: "~/projects/analytics-warehouse-production-eu-central/rollups/quarterly",
        },
        { label: "Replica of", value: undefined },
      ]}
      footer={<Button variant="outline">Open run log</Button>}
    >
      {["Output", "Errors", "Settings at the time"].map((title) => (
        <DetailSheetSection key={title} title={title}>
          <div className="grid gap-2">
            {Array.from({ length: 9 }, (_, line) => (
              <p key={line}>
                Line {line + 1} of the part named {title.toLowerCase()}, long enough to wrap in a
                sheet of this width.
              </p>
            ))}
          </div>
        </DetailSheetSection>
      ))}
    </Opened>
  ),
  play,
};
