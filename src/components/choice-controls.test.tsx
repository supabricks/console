import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { FormField } from "./form-field";
import { RadioCard, RadioCards } from "./radio-card";
import { SegmentedControl } from "./segmented-control";
import { ToggleCard } from "./toggle-card";

beforeAll(() => {
  // Radix measures its switch and its roving focus group.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

function Points({ onChange, start }: { onChange?: (value: string) => void; start?: string }) {
  const [point, setPoint] = useState<string | undefined>(start);
  return (
    <FormField group label="Branch from" hint="Where the new branch starts.">
      {(field) => (
        <RadioCards
          {...field.props}
          value={point}
          onValueChange={(next) => {
            onChange?.(next);
            setPoint(next);
          }}
        >
          <RadioCard value="now" title="Now" description="The newest data." />
          <RadioCard value="time" title="A moment in the past" description="Any time in 7 days." meta={<span>Needs history</span>}>
            <input aria-label="Date and time" />
          </RadioCard>
          <RadioCard value="lsn" title="A position in the log" disabled description="Not on this plan." />
        </RadioCards>
      )}
    </FormField>
  );
}

test("radio cards are one group named by the field, each option named by its title alone", () => {
  render(<Points />);
  const group = screen.getByRole("radiogroup", { name: "Branch from" });
  expect(group).toHaveAccessibleDescription("Where the new branch starts.");
  const radios = within(group).getAllByRole("radio");
  expect(radios.map((radio) => radio.getAttribute("aria-checked"))).toEqual(["false", "false", "false"]);
  expect(screen.getByRole("radio", { name: "Now" })).toHaveAccessibleDescription("The newest data.");
  // The description and the figures describe it; they are not its name.
  expect(screen.getByRole("radio", { name: "A moment in the past" })).toHaveAccessibleDescription(
    "Any time in 7 days. Needs history",
  );
});

test("a click anywhere on a card chooses it, and only the chosen card shows what is inside it", async () => {
  const onChange = vi.fn();
  render(<Points onChange={onChange} start="now" />);
  expect(screen.queryByRole("textbox", { name: "Date and time" })).toBeNull();
  const user = userEvent.setup();
  await user.click(screen.getByText("Any time in 7 days."));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("time");
  expect(screen.getByRole("radio", { name: "A moment in the past" })).toBeChecked();
  const inside = screen.getByRole("textbox", { name: "Date and time" });
  // What is inside is in the card and outside the option's label.
  const card = inside.closest("[data-slot='radio-card']")!;
  expect(card).toHaveAttribute("data-state", "checked");
  expect(inside.closest("label")).toBeNull();
  // Typing in it does not choose again.
  await user.type(inside, "2026");
  expect(onChange).toHaveBeenCalledTimes(1);
  await user.click(screen.getByText("Now"));
  expect(screen.queryByRole("textbox", { name: "Date and time" })).toBeNull();
});

test("an option that cannot be chosen is not, and its reason is still its description", async () => {
  const onChange = vi.fn();
  render(<Points onChange={onChange} start="now" />);
  const locked = screen.getByRole("radio", { name: "A position in the log" });
  expect(locked).toBeDisabled();
  expect(locked).toHaveAccessibleDescription("Not on this plan.");
  await userEvent.click(screen.getByText("A position in the log"));
  expect(onChange).not.toHaveBeenCalled();
});

test("the arrow keys move the choice past an option that cannot be chosen", async () => {
  const onChange = vi.fn();
  render(<Points onChange={onChange} start="now" />);
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole("radio", { name: "Now" })).toHaveFocus();
  // The key is held for a moment, as a finger holds it: the group moves
  // focus a moment after the key goes down and chooses if it is still down.
  const press = async (key: string) => {
    await user.keyboard(`{${key}>}`);
    await new Promise((done) => setTimeout(done, 10));
    await user.keyboard(`{/${key}}`);
  };
  await press("ArrowDown");
  expect(onChange).toHaveBeenLastCalledWith("time");
  await press("ArrowDown");
  expect(onChange).toHaveBeenLastCalledWith("now");
});

test("a toggle card's switch is named by its title and described by what is under it", async () => {
  const onCheckedChange = vi.fn();
  render(
    <ToggleCard
      title="pgcrypto"
      meta="1.3"
      description="Cryptographic functions."
      note="Needs a restart."
      checked={false}
      onCheckedChange={onCheckedChange}
    />,
  );
  const toggle = screen.getByRole("switch", { name: "pgcrypto" });
  expect(toggle).toHaveAccessibleDescription("Cryptographic functions. Needs a restart.");
  expect(toggle).not.toBeChecked();
  const user = userEvent.setup();
  await user.click(toggle);
  expect(onCheckedChange).toHaveBeenLastCalledWith(true);
  // The title is the switch's label: a click on it is a click on the switch.
  await user.click(screen.getByText("pgcrypto"));
  expect(onCheckedChange).toHaveBeenCalledTimes(2);
  // The version beside the title is not part of the name.
  expect(screen.getByText("1.3")).toBeVisible();
});

test("a toggle card that is locked or on its way cannot be changed", async () => {
  const onCheckedChange = vi.fn();
  const { rerender } = render(<ToggleCard title="plpgsql" checked disabled onCheckedChange={onCheckedChange} />);
  const toggle = screen.getByRole("switch", { name: "plpgsql" });
  expect(toggle).toBeDisabled();
  expect(toggle).not.toHaveAttribute("aria-busy");
  await userEvent.click(screen.getByText("plpgsql"));
  rerender(<ToggleCard title="plpgsql" checked pending onCheckedChange={onCheckedChange} />);
  expect(toggle).toBeDisabled();
  expect(toggle).toHaveAttribute("aria-busy", "true");
  await userEvent.click(toggle);
  expect(onCheckedChange).not.toHaveBeenCalled();
});

function Views({ onChange }: { onChange?: (value: string) => void }) {
  const [view, setView] = useState<"graph" | "list" | "file">("graph");
  return (
    <SegmentedControl
      label="View"
      value={view}
      onValueChange={(next) => {
        onChange?.(next);
        setView(next);
      }}
      options={[
        { value: "graph", label: "Graph" },
        { value: "list", label: "Apply order", count: 12 },
        { value: "file", label: "File", disabled: true },
      ]}
    />
  );
}

test("a segmented control is a named radio group of which one is chosen", () => {
  render(<Views />);
  const group = screen.getByRole("radiogroup", { name: "View" });
  const options = within(group).getAllByRole("radio");
  expect(options.map((option) => option.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
  expect(screen.getByRole("radio", { name: "Apply order 12" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "File" })).toBeDisabled();
});

test("choosing one changes the value, and pressing the chosen one again keeps it", async () => {
  const onChange = vi.fn();
  render(<Views onChange={onChange} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "Apply order 12" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("list");
  await user.click(screen.getByRole("radio", { name: "Apply order 12" }));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("radio", { name: "Apply order 12" })).toBeChecked();
});

test("Tab comes to the chosen one, the arrows move, and Space chooses", async () => {
  const onChange = vi.fn();
  render(<Views onChange={onChange} />);
  const user = userEvent.setup();
  await user.tab();
  expect(screen.getByRole("radio", { name: "Graph" })).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "Apply order 12" })).toHaveFocus();
  // Moving does not choose: a view is not rebuilt for each key.
  expect(onChange).not.toHaveBeenCalled();
  await user.keyboard(" ");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("list");
  // The one that is not offered is passed over.
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "Graph" })).toHaveFocus();
});
