import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatabaseIcon, Share2Icon, UploadIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { PageHeader } from "./page-header";
import type { RouteTab } from "./route-tab";
import { RouteTabs } from "./route-tabs";
import { Section } from "./section";

const meta: Meta<typeof RouteTabs> = { title: "Patterns/RouteTabs", component: RouteTabs };
export default meta;
type Story = StoryObj<typeof RouteTabs>;

const TABS: readonly RouteTab[] = [
  { id: "overview", label: "Overview" },
  { id: "branches", label: "Branches" },
  { id: "backups", label: "Backups" },
  { id: "operations", label: "Operations" },
  { id: "settings", label: "Settings" },
];

// The stories do not follow the links: each shows one address.
const href = (id: string) => `#/databases/checkout/${id}`;

export const Default: Story = {
  args: { tabs: TABS, value: "overview", href, label: "Database" },
};

export const AnotherTab: Story = {
  args: { tabs: TABS, value: "backups", href, label: "Database" },
};

export const WithIcons: Story = {
  args: {
    tabs: [
      { id: "explorer", label: "Tables", icon: <DatabaseIcon /> },
      { id: "publications", label: "Publications", icon: <UploadIcon /> },
      { id: "shared", label: "Shared datasets", icon: <Share2Icon /> },
    ],
    value: "publications",
    href: (id: string) => `#/catalog/${id}`,
    label: "Catalog",
  },
};

// Under a page header, with the body of the tab below.
export const InAPage: Story = {
  render: () => (
    <div>
      <PageHeader
        title="checkout"
        status={<Badge variant="secondary">Running</Badge>}
        meta={[
          { label: "Engine", value: "PostgreSQL 17" },
          { label: "Compute", value: "Small, 2 vCPU, 8 GB" },
        ]}
        actions={<Button>Open SQL editor</Button>}
      />
      <RouteTabs tabs={TABS} value="branches" href={href} label="Database" />
      <Section title="Branches">
        <p className="text-sm">The body of the tab.</p>
      </Section>
    </div>
  ),
};

// More tabs than fit: the row scrolls sideways and keeps the current tab in
// view. The page does not scroll.
export const Overflowing: Story = {
  render: () => (
    <div className="max-w-xs">
      <RouteTabs tabs={TABS} value="operations" href={href} label="Database" />
      <p className="text-sm text-muted-foreground">The body of the tab.</p>
    </div>
  ),
};
