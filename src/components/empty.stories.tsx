import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatabaseIcon, PlusIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { Empty } from "./empty";
import { Section } from "./section";

const meta: Meta<typeof Empty> = { title: "Patterns/Empty", component: Empty };
export default meta;
type Story = StoryObj<typeof Empty>;

export const Default: Story = {
  args: {
    title: "Select a table",
    children: "Choose a table on the left, or create a new one.",
  },
};

// A list with nothing in it yet, and the action that adds the first.
export const WithIconAndAction: Story = {
  args: {
    icon: <DatabaseIcon />,
    title: "No databases yet",
    children: "A database is a PostgreSQL server with branches of its own.",
    action: (
      <Button>
        <PlusIcon /> New database
      </Button>
    ),
  },
};

export const TitleOnly: Story = { args: { title: "No runs yet" } };

// Without a box, inside a Section.
export const CompactInASection: Story = {
  render: () => (
    <div className="max-w-xl">
      <Section title="Backups" actions={<Button variant="outline">Back up now</Button>}>
        <Empty size="compact" title="No backups yet">
          The first one is taken tonight at 02:00 UTC.
        </Empty>
      </Section>
    </div>
  ),
};

export const LongText: Story = {
  args: {
    title: "Nothing has been imported into analytics-warehouse-production-eu-central yet",
    children:
      "An import reads a CSV, JSON or Parquet file into a new table. The file stays on this machine, and the import can be run again when the file changes.",
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
};
