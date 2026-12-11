import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./alert";
import { Badge } from "./badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import { Progress } from "./progress";
import { Separator } from "./separator";
import { Skeleton } from "./skeleton";

test("a badge is text, and records its variant", () => {
  render(<Badge variant="secondary">default</Badge>);
  const badge = screen.getByText("default");
  expect(badge.tagName).toBe("SPAN");
  expect(badge).toHaveAttribute("data-variant", "secondary");
});

test("asChild gives the badge's look to a link, which stays a link", () => {
  render(
    <Badge asChild>
      <a href="/branches/main">main</a>
    </Badge>,
  );
  const link = screen.getByRole("link", { name: "main" });
  expect(link).toHaveAttribute("data-slot", "badge");
});

test("an alert is announced, with its title and description as its content", () => {
  render(
    <Alert>
      <AlertTitle>Compute is suspended</AlertTitle>
      <AlertDescription>It resumes on the next connection.</AlertDescription>
      <AlertAction>
        <button>Resume</button>
      </AlertAction>
    </Alert>,
  );
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("Compute is suspended");
  expect(alert).toHaveTextContent("It resumes on the next connection.");
  expect(within(alert).getByRole("button", { name: "Resume" })).toBeInTheDocument();
});

test("a separator is decoration unless it is said to carry meaning", () => {
  const view = render(<Separator />);
  expect(screen.queryByRole("separator")).toBeNull();
  expect(view.container.firstElementChild).toHaveAttribute("role", "none");
  view.unmount();
  render(<Separator decorative={false} orientation="vertical" />);
  expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
});

test("a skeleton has no content of its own for assistive technology", () => {
  const view = render(<Skeleton className="h-4 w-40" />);
  expect(view.container.firstElementChild).toHaveAttribute("data-slot", "skeleton");
  expect(view.container).toHaveTextContent("");
});

test("progress is a named progress bar that reports its value", () => {
  render(<Progress aria-label="Storage used" value={64} />);
  const bar = screen.getByRole("progressbar", { name: "Storage used" });
  expect(bar).toHaveAttribute("aria-valuenow", "64");
  expect(bar).toHaveAttribute("aria-valuemin", "0");
  expect(bar).toHaveAttribute("aria-valuemax", "100");
  expect(bar).toHaveAttribute("data-state", "loading");
});

test("progress at 100 is complete, and without a value is indeterminate", () => {
  const view = render(<Progress aria-label="Restoring" value={100} />);
  expect(screen.getByRole("progressbar")).toHaveAttribute("data-state", "complete");
  view.rerender(<Progress aria-label="Restoring" value={null} />);
  const bar = screen.getByRole("progressbar");
  expect(bar).toHaveAttribute("data-state", "indeterminate");
  expect(bar).not.toHaveAttribute("aria-valuenow");
});

test("the progress indicator shows the value as its position", () => {
  const view = render(<Progress aria-label="Storage used" value={64} />);
  const indicator = view.container.querySelector("[data-slot='progress-indicator']");
  expect(indicator).toHaveStyle({ transform: "translateX(-36%)" });
});

test("a card's parts are marked for its styles, and its size is recorded", () => {
  const view = render(
    <Card size="sm">
      <CardHeader>
        <CardTitle>main</CardTitle>
        <CardDescription>The default branch.</CardDescription>
        <CardAction>
          <button>Open</button>
        </CardAction>
      </CardHeader>
      <CardContent>Twelve tables.</CardContent>
      <CardFooter>Footer</CardFooter>
    </Card>,
  );
  const card = view.container.firstElementChild!;
  expect(card).toHaveAttribute("data-size", "sm");
  for (const slot of ["card-header", "card-title", "card-description", "card-action", "card-content", "card-footer"])
    expect(card.querySelector(`[data-slot='${slot}']`), slot).not.toBeNull();
  expect(screen.getByRole("button", { name: "Open" })).toBeInTheDocument();
});
