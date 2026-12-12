import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import type { Change } from "./change-review";
import { ChangeReview } from "./change-review";
import { ReviewDialog, type ReviewDialogProps } from "./review-dialog";

const meta: Meta = { title: "Patterns/ReviewDialog" };
export default meta;
type Story = StoryObj;

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  await waitFor(() => expect(document.querySelector('[data-slot="confirm-dialog"]')).toBeVisible());
};

function Review({
  button,
  ...dialog
}: Omit<ReviewDialogProps, "open" | "onOpenChange" | "onConfirm"> & { button: string }) {
  const [isOpen, setOpen] = useState(false);
  const [done, setDone] = useState(0);
  return (
    <div className="grid justify-items-start gap-3">
      <Button variant="outline" onClick={() => setOpen(true)}>
        {button}
      </Button>
      <output className="text-xs text-muted-foreground">Applied {done} times.</output>
      <ReviewDialog
        {...dialog}
        open={isOpen}
        onOpenChange={setOpen}
        onConfirm={() => {
          setDone(done + 1);
          setOpen(false);
        }}
      />
    </div>
  );
}

const RESIZE: Change[] = [
  { id: "cpu", label: "CPU", before: "2 vCPU", after: "4 vCPU" },
  { id: "memory", label: "Memory", before: "8 GB", after: "16 GB" },
  { id: "connections", label: "Connections", before: "100", after: "200" },
];

// Values that change, and what else happens.
export const ValuesThatChange: Story = {
  render: () => (
    <Review
      button="Resize"
      title="Resize orders-db?"
      description="Review what changes before applying."
      changesLabel="Changes to orders-db"
      changes={RESIZE}
      consequences={[
        "The compute restarts once. 12 open connections are dropped and must reconnect.",
        "No data is moved or copied. Storage is unaffected.",
        "Transactions that are open are rolled back.",
      ]}
      confirmLabel="Resize to Medium"
    />
  ),
  play: open,
};

const who = (name: string) => <span className="font-medium">{name}</span>;
const table = (name: string) => <span className="font-mono text-xs">{name}</span>;

const PLAN: Change[] = [
  { id: "g1", kind: "add", verb: "Grant", label: <>{table("sales.orders")} to {who("Analysts")}</> },
  { id: "g2", kind: "add", verb: "Grant", label: <>{table("sales.customers")} to {who("Analysts")}</> },
  { id: "r1", kind: "remove", verb: "Revoke", label: <>{table("sales.refunds")} from {who("Contractors")}</> },
];

// A plan of things granted and taken away. The dialog is a step: its other
// button goes back.
export const APlan: Story = {
  render: () => (
    <Review
      button="Review plan"
      title="Review the plan"
      description={
        <>
          For publication <span className="font-mono">sales</span>, revision 14. The plan is refused if the
          publication changes before you apply it.
        </>
      }
      changesLabel="Changes to grants"
      changes={PLAN}
      confirmLabel="Apply 3 changes"
      cancelLabel="Back"
    />
  ),
  play: open,
};

const LONG: Change[] = Array.from({ length: 24 }, (_, index) => ({
  id: `c${index}`,
  kind: index % 5 === 4 ? ("remove" as const) : ("add" as const),
  verb: index % 5 === 4 ? "Revoke" : "Grant",
  label: (
    <>
      {table(`sales.table_${String(index + 1).padStart(2, "0")}`)} {index % 5 === 4 ? "from" : "to"} {who("Analysts")}
    </>
  ),
}));

// A long plan scrolls inside the dialog, and the buttons stay in reach.
export const ALongPlan: Story = {
  render: () => (
    <Review
      button="Review plan"
      title="Review the plan"
      description="For publication sales, revision 14."
      changes={LONG}
      confirmLabel="Apply 24 changes"
      cancelLabel="Back"
    />
  ),
  play: open,
};

// The plan was refused: the dialog stays, with why.
export const Refused: Story = {
  render: () => (
    <Review
      button="Review plan"
      title="Review the plan"
      description="For publication sales, revision 14."
      changes={PLAN}
      confirmLabel="Apply 3 changes"
      cancelLabel="Back"
      error="The plan was refused: the publication is at revision 15 now. Go back and review what changed."
    />
  ),
  play: open,
};

// The list of changes by itself, for a page that shows a plan in place.
export const ChangesAlone: Story = {
  render: () => (
    <div className="grid max-w-lg gap-4">
      <ChangeReview label="Changes to orders-db" changes={RESIZE} />
      <ChangeReview label="Changes to grants" changes={PLAN} />
      <ChangeReview
        label="Changes to the pipeline"
        changes={[
          {
            id: "schedule",
            label: "Schedule",
            before: "Every 15 minutes",
            after: "Every day at 02:00 UTC, and after each run of the nightly load",
          },
          { id: "target", label: "Target", before: "warehouse.sales", after: "warehouse.sales_v2_with_a_longer_name" },
        ]}
      />
    </div>
  ),
};
