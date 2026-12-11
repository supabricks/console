import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "./input-group";

function Search({ onClear }: { onClear?: () => void }) {
  return (
    <InputGroup aria-label="Search">
      <InputGroupAddon>
        <InputGroupText>public.</InputGroupText>
      </InputGroupAddon>
      <InputGroupInput aria-label="Search tables" />
      <InputGroupAddon align="inline-end">
        <InputGroupButton aria-label="Clear the search" onClick={onClear}>
          x
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

test("is a named group around a textbox and its buttons", () => {
  render(<Search />);
  const group = screen.getByRole("group", { name: "Search" });
  expect(group).toContainElement(screen.getByRole("textbox", { name: "Search tables" }));
  expect(group).toContainElement(screen.getByRole("button", { name: "Clear the search" }));
  // The addons are not groups of their own.
  expect(screen.getAllByRole("group")).toHaveLength(1);
});

test("a click on an addon focuses the field", async () => {
  render(<Search />);
  await userEvent.click(screen.getByText("public."));
  expect(screen.getByRole("textbox")).toHaveFocus();
});

test("a click on a button in an addon presses the button and leaves focus on it", async () => {
  const onClear = vi.fn();
  render(<Search onClear={onClear} />);
  await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("textbox")).not.toHaveFocus();
});

test("Tab goes from the field to the button, and the button does not submit a form", async () => {
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Search />
    </form>,
  );
  await userEvent.tab();
  expect(screen.getByRole("textbox")).toHaveFocus();
  await userEvent.tab();
  const button = screen.getByRole("button", { name: "Clear the search" });
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute("type", "button");
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("takes a text area as its field", async () => {
  render(
    <InputGroup>
      <InputGroupTextarea aria-label="Note" />
    </InputGroup>,
  );
  await userEvent.type(screen.getByRole("textbox", { name: "Note" }), "one{Enter}two");
  expect(screen.getByRole("textbox")).toHaveValue("one\ntwo");
});
