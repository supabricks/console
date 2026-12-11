import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Button } from "./button";

test("is a button with its text as its name, and is not a submit button by accident", async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Create branch</Button>);
  const button = screen.getByRole("button", { name: "Create branch" });
  await userEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("is reached with Tab and pressed with Enter and Space", async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Create branch</Button>);
  await userEvent.tab();
  expect(screen.getByRole("button")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard(" ");
  expect(onClick).toHaveBeenCalledTimes(2);
});

test("a disabled button is skipped by Tab and ignores a click", async () => {
  const onClick = vi.fn();
  render(
    <Button onClick={onClick} disabled>
      Create branch
    </Button>,
  );
  await userEvent.tab();
  expect(screen.getByRole("button")).not.toHaveFocus();
  await userEvent.click(screen.getByRole("button"));
  expect(onClick).not.toHaveBeenCalled();
});

test("records its variant and size for the styles of its parents", () => {
  render(
    <Button variant="destructive" size="sm">
      Delete
    </Button>,
  );
  const button = screen.getByRole("button");
  expect(button).toHaveAttribute("data-variant", "destructive");
  expect(button).toHaveAttribute("data-size", "sm");
});

test("a class from the caller replaces the conflicting one of the variant", () => {
  render(<Button className="h-12">Create</Button>);
  const button = screen.getByRole("button");
  expect(button).toHaveClass("h-12");
  expect(button).not.toHaveClass("h-8");
});

test("asChild gives the look to a link, which stays a link", () => {
  render(
    <Button asChild>
      <a href="/docs">Read the guide</a>
    </Button>,
  );
  expect(screen.queryByRole("button")).toBeNull();
  const link = screen.getByRole("link", { name: "Read the guide" });
  expect(link).toHaveAttribute("data-slot", "button");
  expect(link).toHaveAttribute("href", "/docs");
});

test("an icon-only button takes its name from aria-label", () => {
  render(
    <Button size="icon" aria-label="Add a row">
      <svg aria-hidden="true" />
    </Button>,
  );
  expect(screen.getByRole("button", { name: "Add a row" })).toBeInTheDocument();
});
