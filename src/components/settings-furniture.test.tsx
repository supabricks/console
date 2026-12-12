import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Switch } from "@/ui/switch";
import { DangerAction, DangerZone } from "./danger-zone";
import { FormSummaryAside, FormWithSummary } from "./form-summary";
import { SettingList, SettingRow } from "./setting-row";

test("a setting row is a term and its value", () => {
  render(
    <SettingList>
      <SettingRow label="Created">14 August 2026</SettingRow>
      <SettingRow label="Contains">4 databases</SettingRow>
    </SettingList>,
  );
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Created",
    "Contains",
  ]);
  expect(screen.getAllByRole("definition").map((item) => item.textContent)).toEqual([
    "14 August 2026",
    "4 databases",
  ]);
});

function ReadOnly() {
  const [checked, setChecked] = useState(true);
  return (
    <SettingList>
      <SettingRow
        label="SQL editor starts read-only"
        description="Writing needs a switch in the editor each time."
      >
        {({ labelId, descriptionId }) => (
          <Switch
            checked={checked}
            onCheckedChange={setChecked}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
          />
        )}
      </SettingRow>
    </SettingList>
  );
}

test("a row's label and description name and describe its control", async () => {
  render(<ReadOnly />);
  const control = screen.getByRole("switch", { name: "SQL editor starts read-only" });
  expect(control).toHaveAccessibleDescription("Writing needs a switch in the editor each time.");
  expect(control).toBeChecked();
  await userEvent.click(control);
  expect(control).not.toBeChecked();
});

test("a row without a description gives no description id", () => {
  const seen = vi.fn();
  render(
    <SettingList>
      <SettingRow label="Show times in">
        {(ids) => {
          seen(ids);
          return <button aria-labelledby={ids.labelId}>UTC</button>;
        }}
      </SettingRow>
    </SettingList>,
  );
  expect(seen.mock.calls[0]![0].descriptionId).toBeUndefined();
  expect(screen.getByRole("button", { name: "Show times in" })).toBeInTheDocument();
});

test("two rows have their own ids", () => {
  render(
    <SettingList>
      <SettingRow label="One" description="First">
        {({ labelId }) => <button aria-labelledby={labelId} />}
      </SettingRow>
      <SettingRow label="Two" description="Second">
        {({ labelId }) => <button aria-labelledby={labelId} />}
      </SettingRow>
    </SettingList>,
  );
  expect(screen.getByRole("button", { name: "One" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Two" })).toBeInTheDocument();
  const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test("a danger zone is a named region, and its button is described by what it does", async () => {
  const onDelete = vi.fn();
  render(
    <DangerZone>
      <DangerAction
        title="Delete this database"
        description="Removes checkout and all 3 of its branches."
        action="Delete database"
        onAction={onDelete}
      />
    </DangerZone>,
  );
  const zone = screen.getByRole("region", { name: "Danger zone" });
  expect(within(zone).getByRole("heading", { level: 2, name: "Danger zone" })).toBeInTheDocument();
  const button = within(zone).getByRole("button", { name: "Delete database" });
  expect(button).toHaveAttribute("aria-describedby");
  const about = document.getElementById(button.getAttribute("aria-describedby")!)!;
  expect(about).toHaveTextContent("Delete this database");
  expect(about).toHaveTextContent("Removes checkout and all 3 of its branches.");
  expect(button).toHaveAttribute("data-variant", "destructive");
  await userEvent.click(button);
  expect(onDelete).toHaveBeenCalledOnce();
});

test("a caution is not red, and a disabled action cannot be taken", async () => {
  const onResync = vi.fn();
  const onDelete = vi.fn();
  render(
    <DangerZone title="Risky changes">
      <DangerAction
        tone="caution"
        title="Full resync"
        description="Copy every table again."
        action="Review resync"
        onAction={onResync}
      />
      <DangerAction
        title="Delete this branch"
        description="main is the default branch."
        action="Delete branch"
        onAction={onDelete}
        disabled
      />
    </DangerZone>,
  );
  expect(screen.getByRole("region", { name: "Risky changes" })).toBeInTheDocument();
  const resync = screen.getByRole("button", { name: "Review resync" });
  expect(resync).toHaveAttribute("data-variant", "outline");
  await userEvent.click(resync);
  expect(onResync).toHaveBeenCalledOnce();
  const remove = screen.getByRole("button", { name: "Delete branch" });
  expect(remove).toBeDisabled();
  await userEvent.click(remove);
  expect(onDelete).not.toHaveBeenCalled();
});

test("a form's summary is a named complementary landmark beside the form", () => {
  render(
    <FormWithSummary
      aside={
        <FormSummaryAside footer={<button>Create job</button>}>
          <p>Runs rollups/orders.sql every day.</p>
        </FormSummaryAside>
      }
    >
      <p>The form</p>
    </FormWithSummary>,
  );
  const summary = screen.getByRole("complementary", { name: "Summary" });
  expect(within(summary).getByRole("heading", { level: 2, name: "Summary" })).toBeInTheDocument();
  expect(summary).toHaveTextContent("Runs rollups/orders.sql every day.");
  expect(within(summary).getByRole("button", { name: "Create job" })).toBeInTheDocument();
  expect(summary).toHaveClass("sticky");
  // The form comes first in the page, the summary after it.
  const form = screen.getByText("The form");
  expect(form.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("a summary takes another title and needs no footer", () => {
  render(
    <FormSummaryAside title="What you have">
      <p>3 tables</p>
    </FormSummaryAside>,
  );
  expect(screen.getByRole("complementary", { name: "What you have" })).toHaveTextContent("3 tables");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("the label of a control is a form label, and that of a value is quieter", () => {
  render(
    <SettingList>
      <SettingRow label="Created">14 August 2026</SettingRow>
      <SettingRow label="Show times in">
        {({ labelId }) => <button aria-labelledby={labelId}>UTC</button>}
      </SettingRow>
      <SettingRow label="Read-only" description="Writing needs a switch.">
        {({ labelId }) => <button aria-labelledby={labelId}>On</button>}
      </SettingRow>
    </SettingList>,
  );
  expect(screen.getByText("Created")).toHaveClass("text-muted-foreground");
  // With a hint or without one, the labels of two controls look the same.
  expect(screen.getByText("Show times in")).toHaveClass("font-medium");
  expect(screen.getByText("Read-only")).toHaveClass("font-medium");
});
