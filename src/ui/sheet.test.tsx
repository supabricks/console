import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "./sheet";

function Run(props: { onOpenChange?: (open: boolean) => void; side?: "left" | "right"; closeButton?: boolean }) {
  return (
    <Sheet {...(props.onOpenChange ? { onOpenChange: props.onOpenChange } : {})}>
      <SheetTrigger>Show run</SheetTrigger>
      <SheetContent
        {...(props.side ? { side: props.side } : {})}
        {...(props.closeButton === false ? { showCloseButton: false } : {})}
      >
        <SheetHeader>
          <SheetTitle>Run 4,812</SheetTitle>
          <SheetDescription>Finished at 09:41 UTC.</SheetDescription>
        </SheetHeader>
        <input aria-label="Note" />
        <SheetFooter>
          <SheetClose>Done</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

test("opens as a dialog named by its title and described by its description", async () => {
  render(<Run />);
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  const sheet = screen.getByRole("dialog", { name: "Run 4,812" });
  expect(sheet).toHaveAccessibleDescription("Finished at 09:41 UTC.");
  expect(sheet).toHaveAttribute("data-side", "right");
});

test("keeps focus inside, and Escape closes it and returns focus to the trigger", async () => {
  const onOpenChange = vi.fn();
  render(<Run onOpenChange={onOpenChange} />);
  const trigger = screen.getByRole("button", { name: "Show run" });
  await userEvent.click(trigger);
  const sheet = screen.getByRole("dialog");
  for (let press = 0; press < 5; press++) {
    await userEvent.tab();
    expect(sheet).toContainElement(document.activeElement as HTMLElement);
  }
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
  expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
});

test("the corner button and a SheetClose both close it", async () => {
  render(<Run />);
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  await userEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("showCloseButton={false} leaves the corner button out", async () => {
  render(<Run closeButton={false} />);
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
});

test("records the side it comes from", async () => {
  render(<Run side="left" />);
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  expect(screen.getByRole("dialog")).toHaveAttribute("data-side", "left");
});

test("the rest of the page is hidden from assistive technology while it is open", async () => {
  render(
    <>
      <p>Behind</p>
      <Run />
    </>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Show run" }));
  expect(screen.getByText("Behind").closest("[aria-hidden='true']")).not.toBeNull();
});
