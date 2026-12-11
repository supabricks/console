import type { Meta, StoryObj } from "@storybook/react-vite";
import { CodeView } from "./code-view";

const meta: Meta<typeof CodeView> = {
  title: "Patterns/CodeView",
  component: CodeView,
  decorators: [
    (Story) => (
      <div className="max-w-2xl">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof CodeView>;

// The definition of a table.
export const Sql: Story = {
  args: {
    language: "sql",
    code: `CREATE TABLE public.orders (
  id integer PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES public.customers (id),
  status text NOT NULL DEFAULT 'pending',
  total numeric(12,2) NOT NULL,
  "placed at" timestamptz NOT NULL DEFAULT now() -- when it was paid
);`,
  },
};

export const SparkSql: Story = {
  args: {
    language: "sql",
    dialect: "spark",
    code: "SELECT `order id`, sum(total) AS spent\nFROM checkout.orders\nWHERE region = \"eu-central\"\nGROUP BY `order id`;",
  },
};

export const Python: Story = {
  args: {
    language: "python",
    code: 'def by_day(frame, since="2026-10-01"):\n    """Orders by day."""\n    recent = frame[frame.placed_at >= since]\n    return recent.groupby("day").total.sum()  # one row a day',
  },
};

export const PlainText: Story = {
  args: { language: "text", code: "name = checkout\nregion = eu-central" },
};

// A long line wraps: the view never scrolls sideways.
export const LongLine: Story = {
  args: {
    language: "sql",
    code: "ALTER TABLE public.orders ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers (id) ON UPDATE CASCADE ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED;",
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
};
