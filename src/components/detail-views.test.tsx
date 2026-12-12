import { useState } from "react";
import { render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { DetailSheet, DetailSheetSection } from "./detail-sheet";
import { MasterDetail, type MasterDetailItem } from "./master-detail";
import { useLastPresent } from "./use-last-present";

interface Run {
  readonly id: string;
  readonly took: string | undefined;
}
const RUNS: readonly Run[] = [
  { id: "Run 128", took: "2 min 14 s" },
  { id: "Run 129", took: undefined },
];

// A list whose rows open the sheet, the way a page uses it.
function Runs({ footer = false }: { footer?: boolean }) {
  const [selected, setSelected] = useState<Run | null>(null);
  const shown = useLastPresent(selected);
  return (
    <>
      {RUNS.map((run) => (
        <button key={run.id} onClick={() => setSelected(run)}>
          {run.id}
        </button>
      ))}
      <DetailSheet
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        title={shown?.id}
        status={<span>Succeeded</span>}
        description="nightly_orders_rollup"
        facts={[
          { label: "Started by", value: "Schedule" },
          { label: "Took", value: shown?.took },
        ]}
        footer={footer ? <button>Open run log</button> : undefined}
      >
        <DetailSheetSection title="What happened">Wrote 12,408 rows.</DetailSheetSection>
      </DetailSheet>
    </>
  );
}

test("a detail sheet is a dialog named by its title and described by its description", async () => {
  render(<Runs />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Run 128" }));
  const dialog = screen.getByRole("dialog", { name: "Run 128" });
  expect(dialog).toHaveAccessibleDescription("nightly_orders_rollup");
  expect(within(dialog).getByRole("heading", { level: 2, name: "Run 128" })).toBeInTheDocument();
  expect(within(dialog).getByText("Succeeded")).toBeInTheDocument();
});

test("its facts are terms and values, and a fact with no value is left out", async () => {
  render(<Runs />);
  await userEvent.click(screen.getByRole("button", { name: "Run 128" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Started by",
    "Took",
  ]);
  expect(within(dialog).getAllByRole("definition").map((item) => item.textContent)).toEqual([
    "Schedule",
    "2 min 14 s",
  ]);
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole("button", { name: "Run 129" }));
  expect(
    within(screen.getByRole("dialog")).getAllByRole("term").map((term) => term.textContent),
  ).toEqual(["Started by"]);
});

test("a section of the sheet is a region with a third-level heading", async () => {
  render(<Runs />);
  await userEvent.click(screen.getByRole("button", { name: "Run 128" }));
  const region = screen.getByRole("region", { name: "What happened" });
  expect(within(region).getByRole("heading", { level: 3 })).toHaveTextContent("What happened");
  expect(region).toHaveTextContent("Wrote 12,408 rows.");
});

test("closing returns focus to the row that opened it", async () => {
  render(<Runs />);
  const row = screen.getByRole("button", { name: "Run 129" });
  await userEvent.click(row);
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(row).toHaveFocus();

  await userEvent.click(screen.getByRole("button", { name: "Run 128" }));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Run 128" })).toHaveFocus();
});

test("the footer holds the sheet's actions", async () => {
  render(<Runs footer />);
  await userEvent.click(screen.getByRole("button", { name: "Run 128" }));
  const footer = document.querySelector<HTMLElement>('[data-slot="detail-sheet-footer"]')!;
  expect(within(footer).getByRole("button", { name: "Open run log" })).toBeInTheDocument();
});

test("a sheet with a title alone opens without a complaint", async () => {
  // The test setup fails a test that writes a warning, which the dialog
  // underneath does when it has no description and is not told so.
  render(<DetailSheet open onOpenChange={() => {}} title="preview-checkout" />);
  const dialog = screen.getByRole("dialog", { name: "preview-checkout" });
  expect(dialog).not.toHaveAttribute("aria-describedby");
  expect(dialog.querySelector("dl")).toBeNull();
});

test("the sheet takes three widths", () => {
  const { rerender } = render(<DetailSheet open onOpenChange={() => {}} title="x" />);
  expect(screen.getByRole("dialog")).toHaveClass("data-[side=right]:sm:max-w-lg");
  rerender(<DetailSheet open onOpenChange={() => {}} title="x" size="md" />);
  expect(screen.getByRole("dialog")).toHaveClass("data-[side=right]:sm:max-w-md");
  rerender(<DetailSheet open onOpenChange={() => {}} title="x" size="xl" />);
  expect(screen.getByRole("dialog")).toHaveClass("data-[side=right]:sm:max-w-xl");
});

test("the last value there was is kept while there is none", () => {
  const { result, rerender } = renderHook(({ value }) => useLastPresent(value), {
    initialProps: { value: null as string | null },
  });
  expect(result.current).toBeNull();
  rerender({ value: "Run 128" });
  expect(result.current).toBe("Run 128");
  rerender({ value: null });
  expect(result.current).toBe("Run 128");
  rerender({ value: "Run 129" });
  expect(result.current).toBe("Run 129");
  rerender({ value: null });
  expect(result.current).toBe("Run 129");
});

const GROUPS: readonly MasterDetailItem[] = [
  { id: "analysts", label: "analysts", meta: 12 },
  { id: "finance", label: "finance", meta: 0 },
];

test("master and detail: a named list of buttons, the chosen one marked", async () => {
  const onValueChange = vi.fn();
  render(
    <MasterDetail items={GROUPS} value="analysts" onValueChange={onValueChange} label="Groups">
      <p>Members of analysts</p>
    </MasterDetail>,
  );
  const list = screen.getByRole("list", { name: "Groups" });
  const rows = within(list).getAllByRole("button");
  expect(rows.map((row) => row.textContent)).toEqual(["analysts12", "finance0"]);
  expect(rows[0]).toHaveAttribute("aria-current", "true");
  expect(rows[1]).not.toHaveAttribute("aria-current");
  expect(rows[0]).toHaveAttribute("type", "button");
  expect(screen.getByText("Members of analysts")).toBeInTheDocument();

  await userEvent.click(rows[1]!);
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith("finance");
});

test("master and detail: the rows are links when the choice is part of the address", () => {
  render(
    <MasterDetail
      items={GROUPS}
      value="finance"
      href={(id) => `#/admin/groups/${id}`}
      label="Groups"
    >
      <p>Members of finance</p>
    </MasterDetail>,
  );
  const links = within(screen.getByRole("list", { name: "Groups" })).getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "#/admin/groups/analysts",
    "#/admin/groups/finance",
  ]);
  expect(links[1]).toHaveAttribute("aria-current", "true");
  expect(links[0]).not.toHaveAttribute("aria-current");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("master and detail: nothing is marked when nothing is chosen", () => {
  render(
    <MasterDetail items={GROUPS} value={undefined} onValueChange={() => {}} label="Groups">
      <p>Choose a group.</p>
    </MasterDetail>,
  );
  expect(document.querySelector("[aria-current]")).toBeNull();
  expect(screen.getByText("Choose a group.")).toBeInTheDocument();
});
