import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import {
  Sidebar,
  SidebarContent,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "./sidebar";
import { useSidebar } from "./sidebar-context";
import { TooltipProvider } from "./tooltip";

// jsdom lacks what Radix asks of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const WIDE = window.innerWidth;
afterEach(() => {
  window.innerWidth = WIDE;
});

function Shell({
  collapsible = "icon",
  ...provider
}: {
  collapsible?: "offcanvas" | "icon" | "none";
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <TooltipProvider>
      <SidebarProvider {...provider}>
        <Sidebar collapsible={collapsible}>
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive tooltip="Overview">
                  <span>Overview</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href="/usage">Usage</a>
                </SidebarMenuButton>
                <SidebarMenuSub>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton href="/usage/storage" isActive>
                      Storage
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
          <SidebarRail />
        </Sidebar>
        <SidebarInset>
          <SidebarTrigger />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

const sidebar = () => document.querySelector<HTMLElement>('[data-slot="sidebar"]')!;
const trigger = () => document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!;

test("the trigger collapses and expands it, and says which it is", async () => {
  render(<Shell />);
  expect(trigger()).toHaveAccessibleName("Toggle Sidebar");
  expect(trigger()).toHaveAttribute("aria-expanded", "true");
  expect(sidebar()).toHaveAttribute("data-state", "expanded");
  expect(sidebar()).toHaveAttribute("data-collapsible", "");

  await userEvent.click(trigger());
  expect(trigger()).toHaveAttribute("aria-expanded", "false");
  expect(sidebar()).toHaveAttribute("data-state", "collapsed");
  expect(sidebar()).toHaveAttribute("data-collapsible", "icon");

  await userEvent.click(trigger());
  expect(sidebar()).toHaveAttribute("data-state", "expanded");
});

test("Ctrl+B and Cmd+B toggle it, and B alone does not", async () => {
  render(<Shell />);
  await userEvent.keyboard("b");
  expect(sidebar()).toHaveAttribute("data-state", "expanded");
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(sidebar()).toHaveAttribute("data-state", "collapsed");
  await userEvent.keyboard("{Meta>}b{/Meta}");
  expect(sidebar()).toHaveAttribute("data-state", "expanded");
});

test("the rail toggles it with the mouse and is not a stop for the Tab key", async () => {
  render(<Shell />);
  const rail = document.querySelector<HTMLElement>('[data-slot="sidebar-rail"]')!;
  expect(rail).toHaveAttribute("tabindex", "-1");
  await userEvent.click(rail);
  expect(sidebar()).toHaveAttribute("data-state", "collapsed");
});

test("it can start collapsed, and collapse off the page", () => {
  render(<Shell collapsible="offcanvas" defaultOpen={false} />);
  expect(sidebar()).toHaveAttribute("data-state", "collapsed");
  expect(sidebar()).toHaveAttribute("data-collapsible", "offcanvas");
  expect(trigger()).toHaveAttribute("aria-expanded", "false");
});

// The prototype kept the state in a cookie. This one does not: the check after
// every test (src/test/setup.ts) fails a test that leaves a cookie behind.
test("a caller can hold the state", async () => {
  const onOpenChange = vi.fn();
  function Controlled() {
    const [open, setOpen] = useState(true);
    return (
      <Shell
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          setOpen(next);
        }}
      />
    );
  }
  render(<Controlled />);
  await userEvent.click(trigger());
  expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  expect(sidebar()).toHaveAttribute("data-state", "collapsed");
});

test("a sidebar that is not collapsible is a plain column", async () => {
  render(<Shell collapsible="none" />);
  expect(sidebar()).not.toHaveAttribute("data-state");
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(screen.getByRole("button", { name: "Overview" })).toBeInTheDocument();
});

test("a menu button marks the current item, and can be a link", () => {
  render(<Shell />);
  expect(screen.getByRole("button", { name: "Overview" })).toHaveAttribute("data-active", "true");
  const link = screen.getByRole("link", { name: "Usage" });
  expect(link).toHaveAttribute("href", "/usage");
  expect(link).toHaveAttribute("data-active", "false");
  expect(link).toHaveAttribute("data-slot", "sidebar-menu-button");
  // The items are a list, and a sub-menu is a list inside its item.
  const item = link.closest("li")!;
  expect(within(item).getByRole("list")).toContainElement(
    screen.getByRole("link", { name: "Storage" }),
  );
  expect(screen.getByRole("link", { name: "Storage" })).toHaveAttribute("data-active", "true");
});

test("a button's tooltip names it only while the sidebar is collapsed to icons", async () => {
  render(<Shell />);
  const button = screen.getByRole("button", { name: "Overview" });
  // Expanded, the name is in the button: no tooltip, not even a hidden one.
  act(() => button.focus());
  expect(screen.queryByRole("tooltip", { hidden: true })).not.toBeInTheDocument();
  expect(button).not.toHaveAttribute("aria-describedby");

  // Collapsing with the button still focused shows it at once.
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(button).toHaveFocus();
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Overview");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

test("a loading line takes a given width", () => {
  render(
    <SidebarProvider>
      <SidebarMenuSkeleton showIcon width="70%" />
      <SidebarMenuSkeleton data-testid="random" />
    </SidebarProvider>,
  );
  const [given, random] = [
    ...document.querySelectorAll<HTMLElement>('[data-sidebar="menu-skeleton-text"]'),
  ];
  expect(given!.style.getPropertyValue("--skeleton-width")).toBe("70%");
  // In a colour that shows on the sidebar, not the page's muted one.
  expect(given).toHaveClass("bg-sidebar-accent");
  expect(given).not.toHaveClass("bg-muted");
  expect(document.querySelector('[data-sidebar="menu-skeleton-icon"]')).not.toBeNull();
  // Left out, the width is random between 50% and 90%.
  expect(random!.style.getPropertyValue("--skeleton-width")).toMatch(/^[5-8]\d%$/);
});

test("in a narrow window it is a sheet that the trigger opens, and focus returns to the trigger", async () => {
  window.innerWidth = 500;
  render(<Shell />);
  // The sidebar is not in the page until it is opened.
  expect(screen.queryByRole("button", { name: "Overview" })).not.toBeInTheDocument();
  expect(trigger()).toHaveAttribute("aria-expanded", "false");

  await userEvent.click(trigger());
  const sheet = screen.getByRole("dialog", { name: "Sidebar" });
  expect(within(sheet).getByRole("button", { name: "Overview" })).toBeInTheDocument();
  expect(sheet).toHaveAttribute("data-mobile", "true");
  // Focus is on a button with a tooltip. No tooltip opens here, so the one
  // Escape closes the sheet.
  expect(within(sheet).getByRole("button", { name: "Overview" })).toHaveFocus();
  expect(screen.queryByRole("tooltip", { hidden: true })).not.toBeInTheDocument();

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger()).toHaveFocus();
});

test("in a narrow window Ctrl+B opens the sheet and leaves the wide state alone", async () => {
  window.innerWidth = 500;
  const states: string[] = [];
  function Probe() {
    const { open, openMobile, isMobile } = useSidebar();
    states.push(`${isMobile} ${open} ${openMobile}`);
    return null;
  }
  render(
    <SidebarProvider>
      <Probe />
    </SidebarProvider>,
  );
  expect(states.at(-1)).toBe("true true false");
  await userEvent.keyboard("{Control>}b{/Control}");
  expect(states.at(-1)).toBe("true true true");
});
