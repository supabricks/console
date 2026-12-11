import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Input } from "./input";
import { Label } from "./label";
import { Textarea } from "./textarea";

test("an input is a textbox named by its label, and reports what is typed", async () => {
  const onChange = vi.fn();
  render(
    <>
      <Label htmlFor="name">Branch name</Label>
      <Input id="name" onChange={onChange} />
    </>,
  );
  const input = screen.getByRole("textbox", { name: "Branch name" });
  await userEvent.type(input, "main");
  expect(input).toHaveValue("main");
  expect(onChange).toHaveBeenCalledTimes(4);
});

test("a click on the label focuses the input", async () => {
  render(
    <>
      <Label htmlFor="name">Branch name</Label>
      <Input id="name" />
    </>,
  );
  await userEvent.click(screen.getByText("Branch name"));
  expect(screen.getByRole("textbox")).toHaveFocus();
});

test("a disabled input is skipped by Tab and takes no text", async () => {
  render(<Input aria-label="Branch name" disabled />);
  await userEvent.tab();
  const input = screen.getByRole("textbox");
  expect(input).not.toHaveFocus();
  await userEvent.type(input, "main");
  expect(input).toHaveValue("");
});

test("an invalid input says so to assistive technology", () => {
  render(<Input aria-label="Branch name" aria-invalid />);
  expect(screen.getByRole("textbox")).toBeInvalid();
});

test("the type is passed on", () => {
  render(<Input aria-label="Size" type="number" />);
  expect(screen.getByRole("spinbutton", { name: "Size" })).toBeInTheDocument();
});

test("a textarea is a multi-line textbox named by its label", async () => {
  render(
    <>
      <Label htmlFor="note">Note</Label>
      <Textarea id="note" />
    </>,
  );
  const area = screen.getByRole("textbox", { name: "Note" });
  await userEvent.type(area, "one{Enter}two");
  expect(area).toHaveValue("one\ntwo");
});

test("a class from the caller replaces the conflicting one", () => {
  render(<Input aria-label="Branch name" className="h-10" />);
  expect(screen.getByRole("textbox")).toHaveClass("h-10");
  expect(screen.getByRole("textbox")).not.toHaveClass("h-8");
});
