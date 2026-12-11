import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BoxesIcon,
  ChartNoAxesColumnIcon,
  DatabaseIcon,
  GitBranchIcon,
  LayoutDashboardIcon,
  MoreHorizontalIcon,
  PlusIcon,
  SettingsIcon,
  TableIcon,
} from "lucide-react";
import type { ComponentProps } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "./sidebar";
import { TooltipProvider } from "./tooltip";

const meta: Meta<typeof Sidebar> = {
  title: "Primitives/Sidebar",
  component: Sidebar,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Sidebar>;

function Page() {
  return (
    <SidebarInset>
      <header className="flex h-12 items-center gap-2 border-b px-4">
        <SidebarTrigger />
        <span className="text-sm font-medium">Overview</span>
      </header>
      <p className="p-4 text-sm text-muted-foreground">The page beside the sidebar.</p>
    </SidebarInset>
  );
}

function Navigation() {
  return (
    <>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            {/* A large button leads with a square, which is all that shows
                when the sidebar is collapsed to its icons. */}
            <SidebarMenuButton size="lg" tooltip="Project checkout">
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <BoxesIcon />
              </span>
              <span>Project checkout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Project</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive tooltip="Overview">
                  <LayoutDashboardIcon />
                  <span>Overview</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Usage">
                  <ChartNoAxesColumnIcon />
                  <span>Usage</span>
                </SidebarMenuButton>
                <SidebarMenuBadge>12</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton disabled tooltip="Settings">
                  <SettingsIcon />
                  <span>Settings</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel>Database main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Tables">
                  <TableIcon />
                  <span>Tables</span>
                </SidebarMenuButton>
                <SidebarMenuSub>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton href="/tables/orders" isActive>
                      <span>public.orders</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton href="/tables/orders-archive">
                      <span>public.orders_archive_2026_november_eu_central</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Branches">
                  <GitBranchIcon />
                  <span>Branches</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="All projects">
              <DatabaseIcon />
              <span>All projects</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}

function Shell({
  defaultOpen = true,
  ...sidebar
}: ComponentProps<typeof Sidebar> & { defaultOpen?: boolean }) {
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar {...sidebar}>
        <Navigation />
        <SidebarRail />
      </Sidebar>
      <Page />
    </SidebarProvider>
  );
}

export const Expanded: Story = { render: () => <Shell collapsible="icon" /> };

// Collapsed to its icons. Each button then shows its name as a tooltip.
export const CollapsedToIcons: Story = {
  render: () => <Shell collapsible="icon" defaultOpen={false} />,
};

export const CollapsedToIconsWithATooltip: Story = {
  render: () => <Shell collapsible="icon" defaultOpen={false} />,
  play: async ({ canvasElement }) => {
    within(canvasElement).getByRole("button", { name: "Usage" }).focus();
    const tooltip = await within(document.body).findByRole("tooltip");
    // It fades in: visible once the animation has started.
    await waitFor(() => expect(tooltip).toBeVisible());
  },
};

// Collapsed off the page, which is the default way to collapse.
export const CollapsedOffThePage: Story = {
  render: () => <Shell defaultOpen={false} />,
};

// The trigger collapses it and says whether it is expanded.
export const CollapsedByItsTrigger: Story = {
  render: () => <Shell collapsible="icon" />,
  play: async ({ canvasElement }) => {
    // The rail at the sidebar's edge has the same name; this is the button.
    const trigger = canvasElement.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!;
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(trigger);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    // The width is animated: wait until it has arrived at 3rem.
    const gap = canvasElement.querySelector<HTMLElement>('[data-slot="sidebar-gap"]');
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    await waitFor(() => expect(gap?.offsetWidth).toBe(3 * rem));
  },
};

export const Floating: Story = { render: () => <Shell variant="floating" collapsible="icon" /> };

export const Inset: Story = { render: () => <Shell variant="inset" collapsible="icon" /> };

export const OnTheRight: Story = { render: () => <Shell side="right" collapsible="icon" /> };

// Not collapsible: a plain column, as inside a settings page.
export const NotCollapsible: Story = {
  render: () => (
    <SidebarProvider>
      <Sidebar collapsible="none" className="h-svh border-r">
        <Navigation />
      </Sidebar>
      <SidebarInset>
        <p className="p-4 text-sm text-muted-foreground">The page beside the sidebar.</p>
      </SidebarInset>
    </SidebarProvider>
  ),
};

// A search field, an action on a group and an action on an item.
export const WithActions: Story = {
  render: () => (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <SidebarInput placeholder="Filter" aria-label="Filter the databases" />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Databases</SidebarGroupLabel>
            <SidebarGroupAction aria-label="Create a database">
              <PlusIcon />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive>
                    <DatabaseIcon />
                    <span>main</span>
                  </SidebarMenuButton>
                  <SidebarMenuAction aria-label="More for main">
                    <MoreHorizontalIcon />
                  </SidebarMenuAction>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton>
                    <DatabaseIcon />
                    <span>analytics-warehouse-production-eu-central-replica</span>
                  </SidebarMenuButton>
                  <SidebarMenuAction aria-label="More for analytics-warehouse-production-eu-central-replica">
                    <MoreHorizontalIcon />
                  </SidebarMenuAction>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <Page />
    </SidebarProvider>
  ),
};

// While the list is loading. The widths are given so that the picture is the
// same each time; left out, each line gets a random width.
export const Loading: Story = {
  render: () => (
    <SidebarProvider>
      <Sidebar>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Databases</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu aria-busy="true" aria-label="Databases, loading">
                {["72%", "55%", "84%", "63%"].map((width) => (
                  <SidebarMenuItem key={width}>
                    <SidebarMenuSkeleton showIcon width={width} />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <Page />
    </SidebarProvider>
  ),
};
