import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { CodeIcon, DatabaseBackupIcon, PauseIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Callout } from "../callout";
import { Empty } from "../empty";
import { PageHeader } from "../page-header";
import { NotFound, PageError, PageLoading, Unavailable } from "../page-states";
import { type RouteTab, resolveRouteTab } from "../route-tab";
import { RouteTabs } from "../route-tabs";
import { Section, SectionStack } from "../section";
import { Stat, StatStrip } from "../stat";

// A proving page of wave 2: the frame of a database's page, with one tab
// that has nothing in it yet, and the four states the page can be in instead.
// It is assembled from the page furniture alone, on sample values.
const meta: Meta = {
  title: "Proving pages/Database detail",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      // The padded page of the shell.
      <div className="mx-auto max-w-[1240px] px-8 py-7">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj;

// The page's tabs, declared once.
const TABS: readonly RouteTab[] = [
  { id: "overview", label: "Overview" },
  { id: "branches", label: "Branches" },
  { id: "backups", label: "Backups" },
  { id: "operations", label: "Operations" },
  { id: "settings", label: "Settings" },
];

// What the route would do with the last part of #/databases/checkout/<segment>.
function DatabaseDetail({ segment, blocked = false }: { segment?: string; blocked?: boolean }) {
  const tab = resolveRouteTab(TABS, segment);
  return (
    <>
      <PageHeader
        title="checkout"
        status={<Badge variant="secondary">Running</Badge>}
        meta={[
          { label: "Engine", value: "PostgreSQL 17" },
          { label: "Compute", value: "Small, 2 vCPU, 8 GB" },
          { label: "Idle suspend", value: "After 5 min" },
          { label: "Created", value: "14 August 2026" },
          { label: "Replica of", value: undefined },
        ]}
        actions={
          <>
            <Button variant="outline">
              <PauseIcon /> Suspend
            </Button>
            <Button>
              <CodeIcon /> Open SQL editor
            </Button>
          </>
        }
      />
      {blocked && (
        <Callout
          variant="banner"
          tone="destructive"
          title="Sync is blocked on checkout / main."
          className="mb-5"
          link={{ href: "#/sync/checkout-main", label: "Review" }}
        >
          The destination refused the last batch.
        </Callout>
      )}
      <RouteTabs
        tabs={TABS}
        value={tab.id}
        href={(id) => `#/databases/checkout/${id}`}
        label="Database"
      />
      {tab.id === "backups" ? (
        <SectionStack>
          <StatStrip>
            <Stat label="Backups kept" value="0" sub="of 14" />
            <Stat label="Last backup" value="Never" />
            <Stat label="Next backup" value="Tonight" sub="02:00 UTC" />
            <Stat label="Space used" value="0 MB" />
          </StatStrip>
          <Section
            title="Backups"
            description="A backup is a copy of every branch at one moment. Restoring one makes a new branch."
            actions={<Button variant="outline">Change schedule</Button>}
          >
            <Empty
              size="compact"
              icon={<DatabaseBackupIcon />}
              title="No backups yet"
              action={<Button size="sm">Back up now</Button>}
            >
              The first one is taken tonight at 02:00 UTC.
            </Empty>
          </Section>
        </SectionStack>
      ) : (
        <Section title={TABS.find((item) => item.id === tab.id)!.label}>
          <p className="text-sm text-muted-foreground">The body of this tab is not part of the frame.</p>
        </Section>
      )}
    </>
  );
}

// #/databases/checkout/backups
export const EmptyTab: Story = { render: () => <DatabaseDetail segment="backups" /> };

// With a banner between the header and the tabs.
export const WithABanner: Story = { render: () => <DatabaseDetail segment="backups" blocked /> };

// #/databases/checkout: no segment is the first tab.
export const FirstTab: Story = { render: () => <DatabaseDetail /> };

// #/databases/checkout/bakups: a segment that names no tab shows the first
// one. The route would also replace the address.
export const UnknownTab: Story = {
  render: () => <DatabaseDetail segment="bakups" />,
  play: async ({ canvasElement }) => {
    const tabs = within(canvasElement).getByRole("navigation", { name: "Database" });
    await expect(within(tabs).getByRole("link", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(resolveRouteTab(TABS, "bakups")).toEqual({ id: "overview", redirect: true });
  },
};

export const Loading: Story = { render: () => <PageLoading label="Loading the database" /> };

export const Failed: Story = {
  render: () => (
    <PageError
      onRetry={() => {}}
      detail={"GET /api/v1/databases/checkout\n503 engine_unavailable\nrequest 7f3a9c21"}
      action={
        <Button variant="outline" asChild>
          <a href="#/databases">All databases</a>
        </Button>
      }
    >
      The database checkout did not answer. Its data is not affected.
    </PageError>
  ),
};

export const NoSuchDatabase: Story = {
  render: () => (
    <NotFound
      title="No database named checkout-eu"
      action={
        <Button asChild>
          <a href="#/databases">All databases</a>
        </Button>
      }
    >
      It may have been renamed or deleted.
    </NotFound>
  ),
};

export const NotPermitted: Story = {
  render: () => (
    <Unavailable
      title="You do not have access to the database checkout"
      action={
        <Button variant="outline" asChild>
          <a href="#/databases">All databases</a>
        </Button>
      }
    >
      It is open to people with the role Developer or above in this project.
    </Unavailable>
  ),
};
