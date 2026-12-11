import type { Meta, StoryObj } from "@storybook/react-vite";
import { CodeIcon, PauseIcon, PlayIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { PageHeader } from "./page-header";

const meta: Meta<typeof PageHeader> = { title: "Patterns/PageHeader", component: PageHeader };
export default meta;
type Story = StoryObj<typeof PageHeader>;

export const TitleOnly: Story = { args: { title: "Databases" } };

// A list page: what it holds, and the action that adds to it.
export const WithDescriptionAndAction: Story = {
  args: {
    title: "Databases",
    description: "PostgreSQL databases of this project. Each has branches and its own compute.",
    actions: (
      <Button>
        <PlusIcon /> New database
      </Button>
    ),
  },
};

// A detail page: status, facts and actions.
export const Detail: Story = {
  args: {
    title: "checkout",
    status: <Badge variant="secondary">Running</Badge>,
    meta: [
      { label: "Engine", value: "PostgreSQL 17" },
      { label: "Compute", value: "Small, 2 vCPU, 8 GB" },
      { label: "Idle suspend", value: "After 5 min" },
      { label: "Created", value: "14 August 2026" },
    ],
    actions: (
      <>
        <Button variant="outline">
          <PauseIcon /> Suspend
        </Button>
        <Button>
          <CodeIcon /> Open SQL editor
        </Button>
      </>
    ),
  },
};

// A title with an identifier: a name somebody typed, in the monospace face.
export const TitleAndIdentifier: Story = {
  args: {
    title: "checkout",
    identifier: "preview-eu",
    status: <Badge variant="secondary">Healthy</Badge>,
    meta: [
      { label: "Mode", value: "Continuous" },
      { label: "Freshness target", value: "30 s" },
      { label: "Tables", value: "12" },
    ],
  },
};

// An identifier alone is the heading.
export const IdentifierOnly: Story = {
  args: {
    identifier: "nightly_orders_rollup",
    status: <Badge variant="secondary">Active</Badge>,
    description: "Rebuilds the orders rollup after the nightly sync.",
    meta: [
      { label: "When", value: "Every day at 02:00 UTC" },
      { label: "As", value: "svc-reporting" },
    ],
    actions: (
      <Button>
        <PlayIcon /> Run now
      </Button>
    ),
  },
};

// A long title is cut, a long description wraps, and the actions move below
// when there is no room beside them.
export const LongContent: Story = {
  args: {
    title: "analytics-warehouse-production-eu-central-replica-for-quarterly-reporting",
    status: <Badge variant="secondary">Provisioning</Badge>,
    description:
      "Everything that makes up this project, declared in one folder: its databases, migrations, saved queries, notebooks and Python environment. The folder is what you version, package and move.",
    meta: [
      { label: "Folder", value: "~/projects/analytics-warehouse-production-eu-central" },
      { label: "Package version", value: "0.4.0" },
      { label: "Targets", value: "local (default), staging" },
      { label: "Needs", value: "PostgreSQL 17, Spark SQL, notebooks, shared datasets" },
    ],
    actions: (
      <>
        <Button variant="outline">Export</Button>
        <Button>Install 3 changes</Button>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
};
