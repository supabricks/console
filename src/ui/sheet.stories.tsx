import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./sheet";

const meta: Meta<typeof Sheet> = { title: "Primitives/Sheet", component: Sheet };
export default meta;
type Story = StoryObj<typeof Sheet>;

// Opens the sheet, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  const sheet = await within(document.body).findByRole("dialog");
  // It slides in: visible once the animation has started.
  await waitFor(() => expect(sheet).toBeVisible());
};

function Run({ side }: { side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Show run 4,812</Button>
      </SheetTrigger>
      <SheetContent {...(side ? { side } : {})}>
        <SheetHeader>
          <SheetTitle>Run 4,812</SheetTitle>
          <SheetDescription>Finished 14 November 2026 at 09:41 UTC.</SheetDescription>
        </SheetHeader>
        <div className="px-4">12,408 rows were written to public.orders_archive.</div>
        <SheetFooter>
          <Button>Run again</Button>
          <SheetClose asChild>
            <Button variant="outline">Close</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export const Right: Story = { render: () => <Run />, play: open };
export const Left: Story = { render: () => <Run side="left" />, play: open };
export const Top: Story = { render: () => <Run side="top" />, play: open };
export const Bottom: Story = { render: () => <Run side="bottom" />, play: open };

export const WithoutCloseButton: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Show notice</Button>
      </SheetTrigger>
      <SheetContent showCloseButton={false}>
        <SheetHeader>
          <SheetTitle>Compute is suspended</SheetTitle>
          <SheetDescription>It resumes on the next connection.</SheetDescription>
        </SheetHeader>
        <SheetFooter>
          <SheetClose asChild>
            <Button variant="outline">Close</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  play: open,
};

// More content than fits scrolls inside the sheet, between its header and footer.
export const LongContent: Story = {
  render: () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Show plan</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            Apply the definition of project analytics-warehouse-production-eu-central
          </SheetTitle>
          <SheetDescription>Forty steps, none of them destructive.</SheetDescription>
        </SheetHeader>
        <ol
          className="min-h-0 flex-1 list-decimal space-y-2 overflow-y-auto pr-4 pl-9 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          // The list scrolls, so the keyboard has to be able to reach it.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          aria-label="Steps"
        >
          {Array.from({ length: 40 }, (_, index) => (
            <li key={index}>Create table public.orders_{index + 1} with its indexes.</li>
          ))}
        </ol>
        <SheetFooter>
          <Button>Apply</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  ),
  play: open,
};
