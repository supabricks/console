import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { Chip } from "./chip";
import { CountBadge } from "./count-badge";
import { IconButton } from "./icon-button";
import { TooltipProvider } from "./tooltip";

// jsdom lacks what Radix asks of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test("an icon button is named by its label and shows it as a tooltip", async () => {
  const onClick = vi.fn();
  render(
    <TooltipProvider>
      <IconButton label="Run the cell" onClick={onClick}>
        <svg />
      </IconButton>
    </TooltipProvider>,
  );
  const button = screen.getByRole("button", { name: "Run the cell" });
  expect(button).toHaveAttribute("data-size", "icon-sm");
  expect(button).toHaveAttribute("data-variant", "ghost");

  act(() => button.focus());
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Run the cell");
  // The tooltip repeats the name, so it is not the description as well.
  expect(button).not.toHaveAttribute("aria-describedby");
  expect(button).toHaveAccessibleDescription("");

  // Pressing it does its work and puts the tooltip away.
  await userEvent.click(button);
  expect(onClick).toHaveBeenCalledOnce();
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

test("an icon button keeps a description its caller gave", async () => {
  render(
    <TooltipProvider>
      <IconButton label="Delete the branch" aria-describedby="why" disabled>
        <svg />
      </IconButton>
      <p id="why">The default branch cannot be deleted.</p>
    </TooltipProvider>,
  );
  const button = screen.getByRole("button", { name: "Delete the branch" });
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription("The default branch cannot be deleted.");
});

test("an icon button takes the button's sizes and variants", () => {
  render(
    <TooltipProvider>
      <IconButton label="Delete" size="icon-xs" variant="destructive">
        <svg />
      </IconButton>
    </TooltipProvider>,
  );
  const button = screen.getByRole("button", { name: "Delete" });
  expect(button).toHaveAttribute("data-size", "icon-xs");
  expect(button).toHaveAttribute("data-variant", "destructive");
});

test("a chip is text in one of three looks", () => {
  render(
    <>
      <Chip>default</Chip>
      <Chip variant="filled">in use</Chip>
      <Chip variant="name" className="ml-2" title="A group">
        data-engineers
      </Chip>
    </>,
  );
  expect(screen.getByText("default")).toHaveAttribute("data-variant", "outline");
  expect(screen.getByText("default")).toHaveClass("border", "text-muted-foreground");
  expect(screen.getByText("in use")).toHaveClass("bg-primary", "text-primary-foreground");
  const name = screen.getByText("data-engineers");
  expect(name).toHaveClass("font-mono", "ml-2");
  expect(name).toHaveAttribute("title", "A group");
  // It is not a control.
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("a count badge shows the count, and nothing for zero", () => {
  const { container, rerender } = render(<CountBadge count={3} />);
  expect(container).toHaveTextContent("3");
  rerender(<CountBadge count={0} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<CountBadge count={-2} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<CountBadge count={Number.NaN} />);
  expect(container).toBeEmptyDOMElement();
});

test("a count badge caps a large count", () => {
  const { container, rerender } = render(<CountBadge count={99} />);
  expect(container).toHaveTextContent("99");
  rerender(<CountBadge count={100} />);
  expect(container).toHaveTextContent("99+");
  rerender(<CountBadge count={1200} max={999} />);
  expect(container).toHaveTextContent("999+");
});

test("a count badge with a label is read as the label, not as the number", () => {
  render(<CountBadge count={240} label="240 alerts need attention" data-testid="pill" />);
  const pill = screen.getByTestId("pill");
  expect(pill.querySelector('[aria-hidden="true"]')).toHaveTextContent("99+");
  expect(screen.getByText("240 alerts need attention")).toHaveClass("sr-only");
});
