import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { PlusIcon, RefreshCwIcon } from "lucide-react";
import { IconButton } from "@/ui/icon-button";
import { TooltipProvider } from "@/ui/tooltip";
import { Empty } from "./empty";
import { PaneHeader, WorkbenchLayout } from "./workbench-layout";

const meta: Meta<typeof WorkbenchLayout> = {
  title: "Patterns/WorkbenchLayout",
  component: WorkbenchLayout,
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof WorkbenchLayout>;

const TABLES = ["customers", "invoices", "line_items", "orders", "payments", "refunds"];

function Tables() {
  return (
    <>
      <PaneHeader
        title="Tables in checkout"
        actions={
          <IconButton label="New table" size="icon-xs">
            <PlusIcon />
          </IconButton>
        }
      />
      <ul className="min-h-0 flex-1 overflow-y-auto p-2 font-mono text-[13px]">
        {TABLES.map((table) => (
          <li key={table}>
            <button
              type="button"
              className="w-full truncate rounded-md px-2 py-1 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {table}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// The shell gives the workbench a flex column with a height. Here a box does.
function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex h-[440px] flex-col overflow-hidden rounded-lg border ${className ?? ""}`}>
      {children}
    </div>
  );
}

function Workbench({ withBottom = false, side = 256 }: { withBottom?: boolean; side?: number }) {
  const [width, setWidth] = useState(side);
  const [height, setHeight] = useState(180);
  return (
    <WorkbenchLayout
      side={{ content: <Tables />, label: "Tables", size: width, onSizeChange: setWidth }}
      {...(withBottom
        ? {
            bottom: {
              label: "Results",
              size: height,
              onSizeChange: setHeight,
              content: (
                <>
                  <PaneHeader
                    title="Results"
                    actions={
                      <IconButton label="Run again" size="icon-xs">
                        <RefreshCwIcon />
                      </IconButton>
                    }
                  />
                  <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[13px] text-muted-foreground">
                    12,408 rows in 240 ms.
                  </div>
                </>
              ),
            },
          }
        : {})}
    >
      {withBottom ? (
        <>
          <PaneHeader title="Query 1" />
          <div className="min-h-0 flex-1 overflow-y-auto p-3 font-mono text-[13px]">
            select * from orders limit 100;
          </div>
        </>
      ) : (
        <div className="p-6">
          <Empty title="Select a table">Choose a table on the left, or create a new one.</Empty>
        </div>
      )}
    </WorkbenchLayout>
  );
}

export const SideAndMain: Story = {
  render: () => (
    <Frame>
      <Workbench />
    </Frame>
  ),
};

export const WithBottomPane: Story = {
  render: () => (
    <Frame>
      <Workbench withBottom />
    </Frame>
  ),
};

// The line between the panes takes the keyboard: two presses of the right
// arrow make the side pane 32 pixels wider.
export const ResizedFromTheKeyboard: Story = {
  render: () => (
    <Frame>
      <Workbench />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const handle = within(canvasElement).getByRole("separator", { name: "Resize Tables" });
    handle.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect(handle).toHaveAttribute("aria-valuenow", "288");
  },
};

// Without room for the side pane beside the main one, it sits above it.
export const Narrow: Story = {
  render: () => (
    <Frame className="max-w-md">
      <Workbench withBottom />
    </Frame>
  ),
};

export const PaneHeaders: Story = {
  render: () => (
    <div className="grid max-w-xs gap-4">
      <div className="rounded-lg border">
        <PaneHeader title="Tables in checkout" />
      </div>
      <div className="rounded-lg border">
        <PaneHeader
          title="Tables in analytics-warehouse-production-eu-central"
          actions={
            <>
              <IconButton label="Refresh" size="icon-xs">
                <RefreshCwIcon />
              </IconButton>
              <IconButton label="New table" size="icon-xs">
                <PlusIcon />
              </IconButton>
            </>
          }
        />
      </div>
    </div>
  ),
};
