import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Callout } from "./callout";
import { Empty } from "./empty";
import { NotFound, PageError, PageLoading, Unavailable } from "./page-states";

const callout = () => document.querySelector<HTMLElement>('[data-slot="callout"]')!;

test("a callout has a title, a text and one action", async () => {
  const onReview = vi.fn();
  render(
    <Callout
      tone="destructive"
      title="The destination refused the last batch"
      action={<button onClick={onReview}>Review resync</button>}
    >
      A column changed type.
    </Callout>,
  );
  expect(callout()).toHaveAttribute("data-tone", "destructive");
  expect(callout()).toHaveAttribute("data-variant", "inline");
  expect(callout()).toHaveTextContent("The destination refused the last batch");
  expect(callout()).toHaveTextContent("A column changed type.");
  await userEvent.click(screen.getByRole("button", { name: "Review resync" }));
  expect(onReview).toHaveBeenCalledOnce();
  // It is not announced by itself.
  expect(callout()).not.toHaveAttribute("role");
});

test("the tone is said in words, not by colour and icon alone", () => {
  const { rerender } = render(<Callout tone="destructive">The restore failed.</Callout>);
  expect(callout()).toHaveTextContent("Error: The restore failed.");
  expect(screen.getByText("Error:")).toHaveClass("sr-only");
  expect(callout().querySelector("svg")!.parentElement).toHaveAttribute("aria-hidden", "true");
  rerender(<Callout tone="warning">Storage is at 92 percent.</Callout>);
  expect(callout()).toHaveTextContent("Warning: Storage is at 92 percent.");
  rerender(<Callout tone="success">The import finished.</Callout>);
  expect(callout()).toHaveTextContent("Success: The import finished.");
  // A neutral or an informative one needs no word.
  rerender(<Callout tone="info">Compute resumes on the next connection.</Callout>);
  expect(callout().textContent).toBe("Compute resumes on the next connection.");
  rerender(<Callout>Limits are shared.</Callout>);
  expect(callout().textContent).toBe("Limits are shared.");
  expect(callout().querySelector("svg")).toBeNull();
});

test("a callout can be an alert, and takes another icon or none", () => {
  const { rerender } = render(
    <Callout tone="destructive" role="alert" icon={<svg data-testid="own" />}>
      The file is too large.
    </Callout>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("The file is too large.");
  expect(screen.getByTestId("own")).toBeInTheDocument();
  rerender(
    <Callout tone="destructive" icon={null}>
      The file is too large.
    </Callout>,
  );
  expect(callout().querySelector("svg")).toBeNull();
});

test("a banner's link is described by the banner's text, and covers the banner", () => {
  render(
    <Callout
      variant="banner"
      tone="destructive"
      title="Sync is blocked on checkout / main."
      link={{ href: "#/sync/checkout-main", label: "Review" }}
    >
      The destination refused the last batch.
    </Callout>,
  );
  const link = screen.getByRole("link", { name: "Review" });
  expect(link).toHaveAttribute("href", "#/sync/checkout-main");
  // The library that computes a description drops the spaces between
  // elements, so the text it points at is compared here.
  const described = document.getElementById(link.getAttribute("aria-describedby")!);
  expect(described!.textContent).toBe(
    "Error: Sync is blocked on checkout / main. The destination refused the last batch.",
  );
  expect(link).toHaveClass("after:absolute", "after:inset-0");
  expect(callout()).toHaveClass("relative");
  // A banner is marked by a dot, not by an icon.
  expect(callout().querySelector("svg")).toBeNull();
});

test("a strip and a note have their own looks", () => {
  const { rerender } = render(
    <Callout variant="strip" tone="warning">
      You are editing the default branch.
    </Callout>,
  );
  expect(callout()).toHaveClass("border-b");
  expect(callout()).not.toHaveClass("rounded-lg");
  rerender(
    <Callout variant="note" title="Limits per project">
      Every limit on this server is shared.
    </Callout>,
  );
  expect(callout()).toHaveClass("border-dashed");
  expect(callout()).toHaveTextContent("Limits per project");
});

test("an empty place says what is missing and can hold the action that fills it", async () => {
  const onNew = vi.fn();
  render(
    <Empty title="No databases yet" action={<button onClick={onNew}>New database</button>}>
      A database is a PostgreSQL server.
    </Empty>,
  );
  const empty = document.querySelector<HTMLElement>('[data-slot="empty"]')!;
  expect(empty).toHaveTextContent("No databases yet");
  expect(empty).toHaveTextContent("A database is a PostgreSQL server.");
  expect(empty).toHaveClass("border-dashed");
  // Its title is not a heading: the page's outline stays the page's.
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  await userEvent.click(within(empty).getByRole("button", { name: "New database" }));
  expect(onNew).toHaveBeenCalledOnce();
});

test("a compact empty place has no box of its own", () => {
  render(<Empty size="compact" title="No backups yet" />);
  const empty = document.querySelector('[data-slot="empty"]');
  expect(empty).toHaveAttribute("data-size", "compact");
  expect(empty).not.toHaveClass("border-dashed");
});

test("a loading page says so once, and hides its outline from a screen reader", () => {
  const { rerender } = render(<PageLoading />);
  const status = screen.getByRole("status");
  expect(status).toHaveTextContent("Loading");
  expect(status.querySelector('[aria-hidden="true"]')!.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(3);
  rerender(<PageLoading label="Loading the database checkout" />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading the database checkout");
});

test("a page error is announced, is the page's heading, and can be tried again", async () => {
  const onRetry = vi.fn();
  const { rerender } = render(
    <PageError onRetry={onRetry} detail="503 engine_unavailable">
      The server did not answer.
    </PageError>,
  );
  const alert = screen.getByRole("alert");
  expect(
    within(alert).getByRole("heading", { level: 1, name: "This page could not be loaded" }),
  ).toBeInTheDocument();
  expect(alert).toHaveTextContent("The server did not answer.");
  expect(alert).toHaveTextContent("503 engine_unavailable");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalledOnce();

  rerender(
    <PageError onRetry={onRetry} retrying>
      The server did not answer.
    </PageError>,
  );
  expect(screen.getByRole("button", { name: "Trying again" })).toBeDisabled();

  // Without a way to retry there is no button.
  rerender(<PageError title="The project folder is gone">It was moved or deleted.</PageError>);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "The project folder is gone" })).toBeInTheDocument();
});

test("not found has a heading, a default text and a way on", () => {
  const { rerender } = render(<NotFound action={<a href="#/overview">Go to the overview</a>} />);
  expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
  expect(screen.getByText("The address does not match a page of this console.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the overview" })).toHaveAttribute(
    "href",
    "#/overview",
  );
  // It is not an alert: nothing went wrong.
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  rerender(<NotFound title="No database named checkout-eu">It may have been renamed.</NotFound>);
  expect(
    screen.getByRole("heading", { level: 1, name: "No database named checkout-eu" }),
  ).toBeInTheDocument();
  expect(screen.getByText("It may have been renamed.")).toBeInTheDocument();
});

test("unavailable says what is not available and why", () => {
  render(
    <Unavailable title="Notebooks are not available on this server">
      This server runs without the notebook service.
    </Unavailable>,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: "Notebooks are not available on this server" }),
  ).toBeInTheDocument();
  expect(screen.getByText("This server runs without the notebook service.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
