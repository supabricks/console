import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

function Rename({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog {...(onOpenChange ? { onOpenChange } : {})}>
      <DialogTrigger asChild>
        <Button>Rename branch</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename branch</DialogTitle>
          <DialogDescription>Connections keep working.</DialogDescription>
        </DialogHeader>
        <input aria-label="Name" />
        <DialogFooter>
          <Button>Rename</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

test("opens from its trigger as a dialog named by its title and described by its description", async () => {
  render(<Rename />);
  expect(screen.queryByRole("dialog")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Rename branch" }));
  const dialog = screen.getByRole("dialog", { name: "Rename branch" });
  expect(dialog).toHaveAccessibleDescription("Connections keep working.");
});

test("moves focus into the dialog and keeps Tab inside it", async () => {
  render(<Rename />);
  await userEvent.click(screen.getByRole("button", { name: "Rename branch" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  for (let press = 0; press < 6; press++) {
    await userEvent.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  }
});

test("Escape closes it and returns focus to the trigger", async () => {
  const onOpenChange = vi.fn();
  render(<Rename onOpenChange={onOpenChange} />);
  const trigger = screen.getByRole("button", { name: "Rename branch" });
  await userEvent.click(trigger);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test("the close button is named and closes it", async () => {
  render(<Rename />);
  await userEvent.click(screen.getByRole("button", { name: "Rename branch" }));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the rest of the page is hidden from assistive technology while it is open", async () => {
  render(
    <>
      <p>Behind</p>
      <Rename />
    </>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Rename branch" }));
  expect(screen.getByText("Behind").closest("[aria-hidden='true']")).not.toBeNull();
});

test("showCloseButton={false} leaves the corner button out", async () => {
  render(
    <Dialog defaultOpen>
      <DialogContent showCloseButton={false}>
        <DialogTitle>Notice</DialogTitle>
        <DialogDescription>Compute is suspended.</DialogDescription>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>,
  );
  const close = screen.getAllByRole("button", { name: "Close" });
  expect(close).toHaveLength(1);
  await userEvent.click(close[0]!);
  expect(screen.queryByRole("dialog")).toBeNull();
});
