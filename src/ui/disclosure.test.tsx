import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible";
import { ScrollArea } from "./scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip";

// jsdom lacks what Radix asks of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function Settings(props: React.ComponentProps<typeof Collapsible>) {
  return (
    <Collapsible {...props}>
      <CollapsibleTrigger>Advanced settings</CollapsibleTrigger>
      <CollapsibleContent>Autosuspend after 5 minutes</CollapsibleContent>
    </Collapsible>
  );
}

test("a collapsible's trigger says whether its content is shown, and shows it", async () => {
  const onOpenChange = vi.fn();
  render(<Settings onOpenChange={onOpenChange} />);
  const trigger = screen.getByRole("button", { name: "Advanced settings" });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Autosuspend after 5 minutes")).toBeNull();
  await userEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Autosuspend after 5 minutes")).toBeVisible();
  expect(trigger).toHaveAttribute("aria-controls", screen.getByText("Autosuspend after 5 minutes").id);
  expect(onOpenChange).toHaveBeenCalledWith(true);
});

test("a collapsible opens and closes from the keyboard", async () => {
  render(<Settings />);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByText("Autosuspend after 5 minutes")).toBeVisible();
  await userEvent.keyboard(" ");
  expect(screen.queryByText("Autosuspend after 5 minutes")).toBeNull();
});

test("a disabled collapsible does not open", async () => {
  render(<Settings disabled />);
  await userEvent.click(screen.getByRole("button"));
  expect(screen.queryByText("Autosuspend after 5 minutes")).toBeNull();
});

function Copy() {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>Copy</TooltipTrigger>
        <TooltipContent>Copy the connection string</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

test("a tooltip appears on keyboard focus and describes its trigger", async () => {
  render(<Copy />);
  expect(screen.queryByRole("tooltip")).toBeNull();
  await userEvent.tab();
  const trigger = screen.getByRole("button", { name: "Copy" });
  expect(trigger).toHaveFocus();
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip).toHaveTextContent("Copy the connection string");
  expect(trigger).toHaveAccessibleDescription("Copy the connection string");
});

test("a tooltip appears on hover without a delay, and Escape dismisses it", async () => {
  render(<Copy />);
  await userEvent.hover(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByRole("tooltip")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).toBeNull();
});

// jsdom lays nothing out, so the test supplies the sizes.
function sizes(scrollHeight: number, clientHeight: number) {
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(scrollHeight);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(clientHeight);
}

test("a scroll area whose content fits adds no stop to the Tab order", async () => {
  sizes(100, 200);
  render(<ScrollArea aria-label="Tables">A short list</ScrollArea>);
  expect(screen.queryByRole("group")).toBeNull();
  await userEvent.tab();
  expect(document.body).toHaveFocus();
});

test("a scroll area with more than fits can be focused and carries its name", async () => {
  sizes(900, 200);
  render(<ScrollArea aria-label="Tables">A long list</ScrollArea>);
  const viewport = screen.getByRole("group", { name: "Tables" });
  expect(viewport).toHaveTextContent("A long list");
  await userEvent.tab();
  expect(viewport).toHaveFocus();
});

test("a scroll area without a name gets a general one", () => {
  sizes(900, 200);
  render(<ScrollArea>A long list</ScrollArea>);
  expect(screen.getByRole("group", { name: "Scrollable content" })).toBeInTheDocument();
});

test("the name is not left on the element around the viewport", () => {
  sizes(900, 200);
  render(<ScrollArea aria-label="Tables">A long list</ScrollArea>);
  act(() => {});
  expect(screen.getAllByLabelText("Tables")).toHaveLength(1);
});
