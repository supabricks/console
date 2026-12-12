import { type ReactNode, useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { DropdownMenuItem } from "@/ui/dropdown-menu";
import { TooltipProvider } from "@/ui/tooltip";
import { FileDropzone } from "./file-dropzone";
import { fileProblem, fileSize } from "./file-rules";
import { KeyValueEditor } from "./key-value-editor";
import { duplicateKeys, type KeyValueRow, keyValueMap, keyValueRow, keyValueRows } from "./key-value-rows";
import { MultiSelectMenu } from "./multi-select-menu";

beforeAll(() => {
  // Radix asks the browser for these when a menu opens.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.scrollIntoView ??= () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const withTooltips = (ui: ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);

test("rows know which keys are used twice and what map they stand for", () => {
  const rows = [keyValueRow("a", "1"), keyValueRow("b", "2"), keyValueRow("a", "3"), keyValueRow("", "4")];
  expect(duplicateKeys(rows)).toEqual(new Set([rows[0]!.id, rows[2]!.id]));
  // An empty key is not a key twice.
  expect(duplicateKeys([keyValueRow(), keyValueRow()]).size).toBe(0);
  expect(keyValueMap(rows)).toEqual({ a: "3", b: "2" });
  const loaded = keyValueRows({ region: "eu", since: "2026" });
  expect(loaded.map((row) => [row.key, row.value])).toEqual([
    ["region", "eu"],
    ["since", "2026"],
  ]);
  expect(new Set(loaded.map((row) => row.id)).size).toBe(2);
});

function Editor({
  start = [],
  errors,
  max,
  disabled,
  onRows,
}: {
  start?: KeyValueRow[];
  errors?: Record<string, string>;
  max?: number;
  disabled?: boolean;
  onRows?: (rows: KeyValueRow[]) => void;
}) {
  const [rows, setRows] = useState<KeyValueRow[]>(start);
  return (
    <KeyValueEditor
      label="Parameters"
      rows={rows}
      onChange={(next) => {
        onRows?.(next);
        setRows(next);
      }}
      addLabel="Add parameter"
      empty="No parameters."
      errors={errors ?? {}}
      max={max}
      disabled={disabled}
    />
  );
}

test("an editor with no rows says so, and a row that is added takes the cursor", async () => {
  const onRows = vi.fn();
  withTooltips(<Editor onRows={onRows} />);
  expect(screen.getByRole("group", { name: "Parameters" })).toBeInTheDocument();
  expect(screen.getByText("No parameters.")).toBeVisible();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Add parameter" }));
  expect(screen.queryByText("No parameters.")).toBeNull();
  const name = screen.getByRole("textbox", { name: "Name 1" });
  expect(name).toHaveFocus();
  await user.keyboard("region{Tab}eu-west");
  expect(screen.getByRole("textbox", { name: "Value of region" })).toHaveValue("eu-west");
  expect(keyValueMap(onRows.mock.lastCall![0])).toEqual({ region: "eu-west" });
});

test("removing a row leaves focus on the row that took its place, or on the button that adds", async () => {
  withTooltips(<Editor start={[keyValueRow("a", "1"), keyValueRow("b", "2"), keyValueRow("c", "3")]} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Remove b" }));
  expect(screen.queryByRole("textbox", { name: "Value of b" })).toBeNull();
  expect(screen.getByRole("button", { name: "Remove c" })).toHaveFocus();
  // The last row gone: the one before it.
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Remove a" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Add parameter" })).toHaveFocus();
  expect(screen.getByText("No parameters.")).toBeVisible();
});

test("a key used twice is an error on both rows, and the page's own errors are shown by row", () => {
  const rows = [keyValueRow("region", "eu"), keyValueRow("region", "us"), keyValueRow("2nd", "x")];
  withTooltips(<Editor start={rows} errors={{ [rows[2]!.id]: "A name starts with a letter." }} />);
  for (const name of ["Name 1", "Name 2"]) {
    const input = screen.getByRole("textbox", { name });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Error: region is here more than once.");
  }
  expect(screen.getByRole("textbox", { name: "Name 3" })).toHaveAccessibleDescription(
    "Error: A name starts with a letter.",
  );
  // A row without a name is named by its place.
  expect(screen.queryByRole("button", { name: "Remove row 1" })).toBeNull();
});

test("an editor that is full or disabled does not add", async () => {
  const start = [keyValueRow("a", "1"), keyValueRow("", "")];
  const { unmount } = withTooltips(<Editor start={start} max={2} />);
  expect(screen.getByRole("button", { name: "Add parameter" })).toBeDisabled();
  expect(screen.getByText("No more than 2.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Remove row 2" })).toBeEnabled();
  unmount();
  withTooltips(<Editor start={start} disabled />);
  expect(screen.getByRole("button", { name: "Add parameter" })).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "Name 1" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Remove a" })).toBeDisabled();
});

const DESTINATIONS = [
  { value: "oncall", label: "On-call webhook", detail: "Webhook" },
  { value: "data", label: "Data team" },
  { value: "old", label: "Old pager", disabled: true },
];

function Menu({ start = [], onValue }: { start?: string[]; onValue?: (value: string[]) => void }) {
  const [value, setValue] = useState<string[]>(start);
  return (
    <MultiSelectMenu
      label="Send to"
      options={DESTINATIONS}
      value={value}
      onValueChange={(next) => {
        onValue?.(next);
        setValue(next);
      }}
      placeholder="Console only"
      heading="Also send to"
      footer={<DropdownMenuItem>Manage destinations</DropdownMenuItem>}
    />
  );
}

test("a multi-select's button says what is chosen, or what none chosen means", () => {
  const { unmount } = render(<Menu />);
  expect(screen.getByRole("button", { name: "Send to: Console only" })).toHaveTextContent("Console only");
  unmount();
  render(<Menu start={["data", "oncall"]} />);
  // In the order of the options.
  const button = screen.getByRole("button", { name: "Send to: On-call webhook, Data team" });
  expect(button).toHaveAttribute("title", "On-call webhook, Data team");
});

test("its menu stays open while boxes are ticked, and gives the values in the options' order", async () => {
  const onValue = vi.fn();
  render(<Menu start={["data"]} onValue={onValue} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Send to: Data team" }));
  const menu = within(screen.getByRole("menu"));
  expect(menu.getByText("Also send to")).toBeVisible();
  expect(menu.getByRole("menuitemcheckbox", { name: "Data team" })).toBeChecked();
  await user.click(menu.getByRole("menuitemcheckbox", { name: /On-call webhook/ }));
  expect(onValue).toHaveBeenLastCalledWith(["oncall", "data"]);
  // Still open, and the box is ticked.
  expect(menu.getByRole("menuitemcheckbox", { name: /On-call webhook/ })).toBeChecked();
  await user.click(menu.getByRole("menuitemcheckbox", { name: "Data team" }));
  expect(onValue).toHaveBeenLastCalledWith(["oncall"]);
  expect(menu.getByRole("menuitemcheckbox", { name: "Old pager" })).toHaveAttribute("aria-disabled", "true");
  // What comes after the options closes the menu as any item does.
  await user.click(menu.getByRole("menuitem", { name: "Manage destinations" }));
  expect(screen.queryByRole("menu")).toBeNull();
});

test("a file's size is said in binary units", () => {
  expect(fileSize(0)).toBe("0 B");
  expect(fileSize(1023)).toBe("1023 B");
  expect(fileSize(1536)).toBe("1.5 KiB");
  expect(fileSize(48 * 1024 * 1024)).toBe("48 MiB");
  expect(fileSize(100 * 1024 * 1024)).toBe("100 MiB");
  expect(fileSize(3.25 * 1024 ** 3)).toBe("3.3 GiB");
});

const RULES = { extensions: [".csv", ".parquet"], maxBytes: 10 * 1024 * 1024 };

test("a file is refused for its ending, its size, being empty, or not being alone", () => {
  const ok = { name: "Orders.CSV", size: 2048 };
  expect(fileProblem([ok], RULES)).toBeNull();
  expect(fileProblem([{ name: "orders.xlsx", size: 2048 }], RULES)).toBe("orders.xlsx is not a file this takes.");
  expect(fileProblem([{ name: "orders.csv", size: 0 }], RULES)).toBe("orders.csv is empty.");
  expect(fileProblem([{ name: "big.parquet", size: 240 * 1024 * 1024 }], RULES)).toBe(
    "big.parquet is 240 MiB. The most is 10 MiB.",
  );
  expect(fileProblem([ok, ok], RULES)).toBe("One file at a time.");
  expect(fileProblem([], RULES)).toBe("That was not a file.");
  // With no rules, anything that has bytes.
  expect(fileProblem([{ name: "notes", size: 1 }], {})).toBeNull();
});

function file(name: string, size = 16): File {
  const made = new File(["x"], name);
  Object.defineProperty(made, "size", { value: size });
  return made;
}

test("a dropzone is a button named by all it shows, and gives a chosen file that passes", async () => {
  const onFile = vi.fn();
  const { container } = render(<FileDropzone hint="CSV or Parquet, up to 10 MiB" rules={RULES} onFile={onFile} />);
  const button = screen.getByRole("button", {
    name: "Drop a file here, or choose one CSV or Parquet, up to 10 MiB",
  });
  expect(button).toHaveAccessibleDescription("");
  const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
  expect(input).toHaveAttribute("accept", ".csv,.parquet");
  // Pressing the button asks the browser for a file.
  const asked = vi.spyOn(input, "click").mockImplementation(() => {});
  await userEvent.click(button);
  expect(asked).toHaveBeenCalledOnce();
  const orders = file("orders.csv");
  await userEvent.upload(input, orders);
  expect(onFile).toHaveBeenCalledExactlyOnceWith(orders);
  expect(input.value).toBe("");
});

test("a dropped file that does not pass is refused in words, and the next good one clears them", () => {
  const onFile = vi.fn();
  render(<FileDropzone hint="CSV or Parquet" rules={RULES} onFile={onFile} />);
  const button = screen.getByRole("button");
  fireEvent.dragEnter(button, { dataTransfer: { files: [] } });
  expect(button).toHaveAttribute("data-over");
  fireEvent.drop(button, { dataTransfer: { files: [file("orders.xlsx")] } });
  expect(button).not.toHaveAttribute("data-over");
  expect(onFile).not.toHaveBeenCalled();
  expect(button).toHaveAccessibleDescription("Error: orders.xlsx is not a file this takes.");
  fireEvent.drop(button, { dataTransfer: { files: [file("a.csv"), file("b.csv")] } });
  expect(screen.getByText("One file at a time.")).toBeVisible();
  const good = file("a.csv");
  fireEvent.drop(button, { dataTransfer: { files: [good] } });
  expect(onFile).toHaveBeenCalledExactlyOnceWith(good);
  expect(screen.queryByText("One file at a time.")).toBeNull();
  expect(button).toHaveAccessibleDescription("");
});

test("a dropzone shows the page's error, and takes nothing while disabled", () => {
  const onFile = vi.fn();
  const { rerender } = render(<FileDropzone hint="Any file" onFile={onFile} error="The upload did not finish." />);
  expect(screen.getByRole("button")).toHaveAccessibleDescription("Error: The upload did not finish.");
  rerender(<FileDropzone hint="Any file" onFile={onFile} disabled />);
  const button = screen.getByRole("button");
  expect(button).toBeDisabled();
  fireEvent.dragEnter(button, { dataTransfer: { files: [] } });
  expect(button).not.toHaveAttribute("data-over");
  fireEvent.drop(button, { dataTransfer: { files: [file("a.csv")] } });
  expect(onFile).not.toHaveBeenCalled();
});
