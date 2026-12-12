import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "@/ui/button";
import { PendingChangesBar } from "./pending-changes-bar";

const meta: Meta = { title: "Patterns/PendingChangesBar" };
export default meta;
type Story = StoryObj;

function Grants({ start = 0, pending }: { start?: number; pending?: boolean }) {
  const [count, setCount] = useState(start);
  return (
    <div className="max-w-2xl">
      <div className="grid gap-2 text-[0.8125rem]">
        <p className="text-muted-foreground">
          A grant gives read access to a whole table. Changes are collected, reviewed as a plan, and applied
          together.
        </p>
        <div>
          <Button variant="outline" size="sm" onClick={() => setCount(count + 1)}>
            Tick a table
          </Button>
        </div>
      </div>
      <PendingChangesBar
        className="mt-5"
        count={count}
        noun={{ one: "unapplied change", many: "unapplied changes" }}
        note="Nothing has changed for readers yet."
        applyLabel="Review plan"
        onApply={() => {}}
        onDiscard={() => setCount(0)}
        pending={pending}
      />
    </div>
  );
}

// With nothing waiting there is no bar. The first change brings it.
export const NothingWaiting: Story = {
  render: () => <Grants />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Review plan" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Tick a table" }));
    await expect(canvas.getByText("1 unapplied change")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    await expect(canvas.queryByRole("button", { name: "Review plan" })).toBeNull();
  },
};

export const SomeWaiting: Story = { render: () => <Grants start={3} /> };

export const Applying: Story = { render: () => <Grants start={3} pending /> };

export const Narrow: Story = {
  render: () => (
    <div className="w-72">
      <Grants start={12} />
    </div>
  ),
};

// The foot of a pane that scrolls for itself: an editor of rows.
export const Docked: Story = {
  render: () => (
    <div className="max-w-2xl overflow-hidden rounded-lg border">
      <div className="grid h-32 place-items-center text-[0.8125rem] text-muted-foreground">Rows</div>
      <PendingChangesBar
        variant="docked"
        count={4}
        noun={{ one: "pending change", many: "pending changes" }}
        note="2 edited, 1 inserted, 1 deleted"
        applyLabel="Commit changes"
        onApply={() => {}}
        onDiscard={() => {}}
      />
    </div>
  ),
};

// It stays at the foot of the window while the page scrolls under it.
export const OnALongPage: Story = {
  render: () => (
    <div className="max-w-2xl">
      {Array.from({ length: 30 }, (_, index) => (
        <p key={index} className="py-2 text-[0.8125rem] text-muted-foreground">
          Row {index + 1} of a long table of grants.
        </p>
      ))}
      <PendingChangesBar
        count={2}
        noun={{ one: "unapplied change", many: "unapplied changes" }}
        note="Nothing has changed for readers yet."
        applyLabel="Review plan"
        onApply={() => {}}
        onDiscard={() => {}}
      />
    </div>
  ),
};
