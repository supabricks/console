import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@/ui/badge";
import { KeyValue, KeyValueList } from "./key-value-list";
import { Section } from "./section";

const meta: Meta<typeof KeyValueList> = {
  title: "Patterns/KeyValueList",
  component: KeyValueList,
};
export default meta;
type Story = StoryObj<typeof KeyValueList>;

const pairs = (
  <>
    <KeyValue label="Status">
      <Badge variant="secondary">Running</Badge>
    </KeyValue>
    <KeyValue label="Version">PostgreSQL 17</KeyValue>
    <KeyValue label="Compute">2 vCPU, 8 GB</KeyValue>
    <KeyValue label="Created">2026-08-14 09:12 UTC</KeyValue>
    <KeyValue label="Children">None</KeyValue>
  </>
);

// A column of labels and a column of values: in a sheet or a card.
export const Grid: Story = {
  render: () => (
    <div className="max-w-md">
      <KeyValueList>
        {pairs}
        <KeyValue label="Ran" mono>
          pipelines/orders_daily.py @ 4f2a91c
        </KeyValue>
      </KeyValueList>
    </div>
  ),
};

// Side by side under a page's title; the pairs wrap.
export const Inline: Story = {
  render: () => (
    <div className="max-w-2xl">
      <KeyValueList layout="inline">{pairs}</KeyValueList>
    </div>
  ),
};

// One pair to a ruled row: a review step.
export const Rows: Story = {
  render: () => (
    <div className="max-w-xl">
      <KeyValueList layout="rows">
        <KeyValue label="Source">checkout / main / public.orders</KeyValue>
        <KeyValue label="Target" mono>
          lake.checkout.orders
        </KeyValue>
        <KeyValue label="Mode">Continuous, from a snapshot taken now</KeyValue>
        <KeyValue label="Columns">12 of 14. Two are left out: card_number, cvv</KeyValue>
      </KeyValueList>
    </div>
  ),
};

// Without a box, inside a flush Section, with wider labels.
export const RowsInASection: Story = {
  render: () => (
    <div className="max-w-xl">
      <Section flush title="About this project">
        <KeyValueList layout="rows" flush labelWidth="12rem">
          <KeyValue label="Created">2026-08-14</KeyValue>
          <KeyValue label="Definition">supabricks.toml, format 2, installed revision 3</KeyValue>
          <KeyValue label="Project ID" mono>
            prj_01HZX3M9Q4
          </KeyValue>
        </KeyValueList>
      </Section>
    </div>
  ),
};

// A long value wraps inside its column and does not push the labels.
export const LongValues: Story = {
  render: () => (
    <div className="w-80 rounded-lg border border-dashed p-3">
      <KeyValueList>
        <KeyValue label="Statement" mono>
          SELECT customer_id, sum(total) FROM public.orders GROUP BY customer_id
        </KeyValue>
        <KeyValue label="Location" mono>
          s3://warehouse/checkout/orders/v000000000042/part-00000-7d1c.parquet
        </KeyValue>
        <KeyValue label="Note">
          The table was last compacted by the nightly maintenance job.
        </KeyValue>
      </KeyValueList>
    </div>
  ),
};
