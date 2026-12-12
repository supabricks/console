import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileCodeIcon, TableIcon, WorkflowIcon } from "lucide-react";
import { RowList, RowListItem } from "./row-list";
import { Section } from "./section";

const meta: Meta<typeof RowList> = {
  title: "Patterns/RowList",
  component: RowList,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof RowList>;

// When and what, in a flush Section.
export const WhenAndWhat: Story = {
  render: () => (
    <Section flush title="Recent activity">
      <RowList label="Recent activity" leadWidth="3.5rem">
        <RowListItem lead="14:02" title="Branch preview-412 created from main" />
        <RowListItem lead="13:40" title="Compute resized from 1 vCPU to 2 vCPU" />
        <RowListItem
          lead="Yesterday"
          title="Backup taken, 18.0 GB, kept for 7 days under the project's retention setting"
        />
      </RowList>
    </Section>
  ),
};

// Rows that are links: a name, where it is, and when.
export const Links: Story = {
  render: () => (
    <Section flush title="Pick up where you left off">
      <RowList label="Recent">
        <RowListItem
          href="#orders"
          truncate
          lead={<TableIcon aria-hidden="true" />}
          title="public.orders"
          sub="checkout / main"
          trail="2 min ago"
        />
        <RowListItem
          href="#revenue"
          truncate
          lead={<FileCodeIcon aria-hidden="true" />}
          title="Revenue by region, last 90 days, excluding refunds and test accounts"
          sub="Saved query in analytics"
          trail="1 hour ago"
        />
        <RowListItem
          href="#pipeline"
          truncate
          lead={<WorkflowIcon aria-hidden="true" />}
          title="orders_daily"
          sub="Pipeline"
          trail="Yesterday"
        />
      </RowList>
    </Section>
  ),
};

// With a box of its own: what, and when at the end.
export const Boxed: Story = {
  render: () => (
    <RowList boxed label="Recent operations">
      <RowListItem title="Created" trail="2026-10-08 16:20" />
      <RowListItem title="Compute started" trail="2026-10-08 16:20" />
      <RowListItem title="Suspended after idle timeout" trail="2026-10-09 09:10" />
    </RowList>
  ),
};
