import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Input } from "@/ui/input";
import { FormField } from "./form-field";
import { InlineSaveField } from "./inline-save-field";
import { NameField } from "./name-field";
import { nameProblem } from "./name-rule";
import type { NameRule } from "./name-rule";

test("a field gives its control the label as its name and the hint as its description", () => {
  render(
    <FormField label="Batch interval" hint="Between 1 and 300 seconds.">
      {(field) => <Input {...field.props} defaultValue="10" />}
    </FormField>,
  );
  const input = screen.getByRole("textbox", { name: "Batch interval" });
  expect(input).toHaveAccessibleDescription("Between 1 and 300 seconds.");
  expect(input).not.toHaveAttribute("aria-invalid");
  // The label is a label: a click on it goes to the control.
  expect(screen.getByText("Batch interval").tagName).toBe("LABEL");
  expect(screen.getByText("Batch interval")).toHaveAttribute("for", input.id);
});

test("an error marks the control invalid and is read after the hint, which stays", () => {
  const { rerender } = render(
    <FormField label="Batch interval" hint="Between 1 and 300 seconds.">
      {(field) => <Input {...field.props} />}
    </FormField>,
  );
  const live = document.querySelector("[aria-live='polite']")!;
  // The place the error arrives in is there before the error is.
  expect(live).toBeEmptyDOMElement();
  rerender(
    <FormField label="Batch interval" hint="Between 1 and 300 seconds." error="Enter 300 or less.">
      {(field) => <Input {...field.props} />}
    </FormField>,
  );
  const input = screen.getByRole("textbox", { name: "Batch interval" });
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription("Between 1 and 300 seconds. Error: Enter 300 or less.");
  expect(live).toContainElement(screen.getByText("Enter 300 or less."));
  expect(screen.getByText("Between 1 and 300 seconds.")).toBeVisible();
});

test("a field without hint or error describes its control by nothing", () => {
  render(<FormField label="Description">{(field) => <Input {...field.props} />}</FormField>);
  expect(screen.getByRole("textbox", { name: "Description" })).not.toHaveAttribute("aria-describedby");
});

test("what is beside the label is not part of the control's name", () => {
  render(
    <FormField label="Comment" optional tag={<span>Shown in the catalog</span>}>
      {(field) => <Input {...field.props} />}
    </FormField>,
  );
  expect(screen.getByRole("textbox", { name: "Comment" })).toBeInTheDocument();
  expect(screen.getByText("Optional")).toBeVisible();
  expect(screen.getByText("Shown in the catalog")).toBeVisible();
});

test("a group is named by the label, which is not a label for one control", () => {
  render(
    <FormField group label="Mode" hint="How changes arrive." error="Choose one.">
      {(field) => (
        <div role="radiogroup" {...field.props}>
          <input type="radio" name="mode" aria-label="Continuous" />
        </div>
      )}
    </FormField>,
  );
  const group = screen.getByRole("radiogroup", { name: "Mode" });
  expect(group).toHaveAccessibleDescription("How changes arrive. Error: Choose one.");
  expect(group).not.toHaveAttribute("id");
  expect(screen.getByText("Mode").tagName).toBe("SPAN");
});

test("two fields on a page do not share ids", () => {
  render(
    <>
      <FormField label="One" hint="First">{(field) => <Input {...field.props} />}</FormField>
      <FormField label="Two" hint="Second">{(field) => <Input {...field.props} />}</FormField>
    </>,
  );
  expect(screen.getByRole("textbox", { name: "One" })).toHaveAccessibleDescription("First");
  expect(screen.getByRole("textbox", { name: "Two" })).toHaveAccessibleDescription("Second");
});

function Description({ onSave, error }: { onSave: (value: string) => void; error?: string }) {
  const [value, setValue] = useState("Orders");
  return (
    <InlineSaveField label="Description" dirty={value !== "Orders"} error={error} onSave={() => onSave(value)}>
      {(field) => <Input {...field.props} value={value} onChange={(event) => setValue(event.target.value)} />}
    </InlineSaveField>
  );
}

test("the save button waits until the value has changed, and says what it saves", async () => {
  const onSave = vi.fn();
  render(<Description onSave={onSave} />);
  const save = screen.getByRole("button", { name: "Save Description" });
  expect(save).toBeDisabled();
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Description" }), " EU");
  expect(save).toBeEnabled();
  await user.click(save);
  expect(onSave).toHaveBeenCalledExactlyOnceWith("Orders EU");
  // Back to the saved value: nothing to save.
  await user.type(screen.getByRole("textbox", { name: "Description" }), "{Backspace}{Backspace}{Backspace}");
  expect(save).toBeDisabled();
});

test("Enter in the field saves, and does nothing when there is nothing to save", async () => {
  const onSave = vi.fn();
  render(<Description onSave={onSave} />);
  const user = userEvent.setup();
  const input = screen.getByRole("textbox", { name: "Description" });
  await user.click(input);
  await user.keyboard("{Enter}");
  expect(onSave).not.toHaveBeenCalled();
  await user.keyboard("!{Enter}");
  expect(onSave).toHaveBeenCalledExactlyOnceWith("Orders!");
});

test("a value in error cannot be saved, by the button or by Enter", async () => {
  const onSave = vi.fn();
  render(<Description onSave={onSave} error="Too long." />);
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Description" }), "!{Enter}");
  expect(screen.getByRole("button", { name: "Save Description" })).toBeDisabled();
  expect(onSave).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox", { name: "Description" })).toHaveAttribute("aria-invalid", "true");
});

test("while it saves the button is busy and cannot be pressed again", async () => {
  const onSave = vi.fn();
  render(
    <InlineSaveField label="Name" saveLabel="Rename" saveName="Rename the project" dirty saving onSave={onSave}>
      {(field) => <Input {...field.props} defaultValue="sales" />}
    </InlineSaveField>,
  );
  const save = screen.getByRole("button", { name: "Rename the project" });
  expect(save).toBeDisabled();
  expect(save).toHaveAttribute("aria-busy", "true");
  expect(save).toHaveTextContent("Rename");
  await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "{Enter}");
  expect(onSave).not.toHaveBeenCalled();
});

const RULE: NameRule = { pattern: /^[a-z][a-z0-9_]{0,9}$/, words: "Lowercase letters, digits and underscores. Up to 10." };

test("a name's problem is one of four things", () => {
  expect(nameProblem("", RULE)).toBe("empty");
  expect(nameProblem("Orders", RULE)).toBe("pattern");
  expect(nameProblem("orders_2026x", RULE)).toBe("pattern");
  expect(nameProblem("orders", RULE)).toBeNull();
  expect(nameProblem("orders", RULE, ["orders"])).toBe("taken");
  expect(nameProblem("orders", RULE, (name) => name.startsWith("ord"))).toBe("taken");
  // The rule comes first: a name that breaks it is not looked up.
  expect(nameProblem("Orders", RULE, ["Orders"])).toBe("pattern");
});

function Name({ showProblem, error, start = "" }: { showProblem?: boolean; error?: string; start?: string }) {
  const [name, setName] = useState(start);
  return (
    <NameField
      label="Table name"
      value={name}
      onChange={setName}
      rule={RULE}
      taken={["orders"]}
      showProblem={showProblem}
      error={error}
    />
  );
}

test("the rule is the hint, and nothing is said of a name while it is typed", async () => {
  render(<Name />);
  const field = screen.getByRole("textbox", { name: "Table name" });
  expect(field).toHaveAccessibleDescription(RULE.words);
  const user = userEvent.setup();
  await user.type(field, "Orders");
  expect(field).not.toHaveAttribute("aria-invalid");
  // Once the field is left it is said, and from then on as the name changes.
  await user.tab();
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("The name does not follow this rule.")).toBeVisible();
  await user.clear(field);
  await user.type(field, "orders");
  expect(screen.getByText("orders already exists.")).toBeVisible();
  await user.type(field, "_eu");
  expect(field).not.toHaveAttribute("aria-invalid");
  // An empty field that has been left is not an error until the page asks.
  await user.clear(field);
  expect(field).not.toHaveAttribute("aria-invalid");
});

test("the page can ask for the problem now, and an empty name is one then", () => {
  const { rerender } = render(<Name showProblem />);
  expect(screen.getByText("Enter a name.")).toBeVisible();
  rerender(<Name />);
  expect(screen.queryByText("Enter a name.")).toBeNull();
});

test("what the server says is shown whatever the field thinks", () => {
  render(<Name start="invoices" error="invoices is being deleted." />);
  const field = screen.getByRole("textbox", { name: "Table name" });
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(`${RULE.words} Error: invoices is being deleted.`);
});

test("a name is typed as it is: nothing corrects, capitalises or completes it", () => {
  render(<Name />);
  const field = screen.getByRole("textbox", { name: "Table name" });
  expect(field).toHaveAttribute("autocapitalize", "off");
  expect(field).toHaveAttribute("autocomplete", "off");
  expect(field).toHaveAttribute("spellcheck", "false");
});
