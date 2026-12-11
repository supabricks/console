import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

const meta: Meta<typeof Dialog> = { title: "Primitives/Dialog", component: Dialog };
export default meta;
type Story = StoryObj<typeof Dialog>;

// Opens the dialog, so that the screenshot and the checks see it open.
const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button"));
  const dialog = await within(document.body).findByRole("dialog");
  // It fades in: visible once the animation has started.
  await waitFor(() => expect(dialog).toBeVisible());
};

export const Open: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Rename branch</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename branch</DialogTitle>
          <DialogDescription>
            Connections that name the branch keep working until they reconnect.
          </DialogDescription>
        </DialogHeader>
        <p>The branch is called preview-checkout today.</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button>Rename</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: open,
};

export const WithoutCloseButton: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Show notice</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Compute is suspended</DialogTitle>
          <DialogDescription>It resumes on the next connection.</DialogDescription>
        </DialogHeader>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  ),
  play: open,
};

export const LongContent: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Show plan</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Apply the definition of project analytics-warehouse-production-eu-central
          </DialogTitle>
          <DialogDescription>Twelve steps, none of them destructive.</DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-2 pl-5">
          {Array.from({ length: 12 }, (_, index) => (
            <li key={index}>
              Create table public.orders_{index + 1} with its primary key and two indexes.
            </li>
          ))}
        </ol>
        <DialogFooter>
          <Button>Apply</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: open,
};
