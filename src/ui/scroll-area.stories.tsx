import type { Meta, StoryObj } from "@storybook/react-vite";
import { ScrollArea, ScrollBar } from "./scroll-area";

const meta: Meta<typeof ScrollArea> = { title: "Primitives/ScrollArea", component: ScrollArea };
export default meta;
type Story = StoryObj<typeof ScrollArea>;

const TABLES = Array.from({ length: 30 }, (_, index) => `public.table_${String(index + 1).padStart(2, "0")}`);

// type="always" keeps the scrollbar shown; by default it shows while the
// pointer is over the area.
export const Vertical: Story = {
  render: () => (
    <ScrollArea type="always" className="h-48 w-64 rounded-md border" aria-label="Tables">
      <ul className="p-3">
        {TABLES.map((table) => (
          <li key={table} className="py-1 font-mono">
            {table}
          </li>
        ))}
      </ul>
    </ScrollArea>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <ScrollArea type="always" className="w-80 rounded-md border" aria-label="Tables">
      <div className="flex w-max gap-3 p-3 pb-4">
        {TABLES.slice(0, 12).map((table) => (
          <div key={table} className="rounded-md border px-3 py-2 font-mono">
            {table}
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  ),
};

// Content that fits shows no scrollbar.
export const Fits: Story = {
  render: () => (
    <ScrollArea type="always" className="h-48 w-64 rounded-md border" aria-label="Tables">
      <ul className="p-3">
        {TABLES.slice(0, 3).map((table) => (
          <li key={table} className="py-1 font-mono">
            {table}
          </li>
        ))}
      </ul>
    </ScrollArea>
  ),
};
