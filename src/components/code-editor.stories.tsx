import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { startCompletion } from "@codemirror/autocomplete";
import { EditorView } from "@codemirror/view";
import { expect, waitFor, within } from "storybook/test";
import { CodeEditor } from "./code-editor";
import type { CodeEditorProps } from "./code-editor";

const meta: Meta<typeof CodeEditor> = { title: "Patterns/CodeEditor", component: CodeEditor };
export default meta;
type Story = StoryObj<typeof CodeEditor>;

const STATEMENT = `-- Orders placed this week, by customer
SELECT c.name, count(*) AS orders, sum(o.total) AS spent
FROM public.orders o
JOIN public.customers c ON c.id = o.customer_id
WHERE o.placed_at >= now() - interval '7 days'
  AND o.status <> 'cancelled'
GROUP BY c.name
ORDER BY spent DESC
LIMIT 20;`;

// The page keeps the text. The editor stands in a box the page gives it.
function Editor({
  start,
  box = "h-64",
  ...props
}: Omit<CodeEditorProps, "value" | "onChange"> & { start: string; box?: string }) {
  const [value, setValue] = useState(start);
  return (
    <div className={`flex max-w-3xl flex-col overflow-hidden rounded-lg border ${box}`}>
      <CodeEditor className="flex-1" value={value} onChange={setValue} {...props} />
    </div>
  );
}

export const Sql: Story = {
  render: () => <Editor ariaLabel="SQL statement" language="sql" start={STATEMENT} onRun={() => {}} />,
};

// The analytical engine's SQL: names are quoted with backticks.
export const SparkSql: Story = {
  render: () => (
    <Editor
      ariaLabel="SQL statement"
      language="sql"
      dialect="spark"
      start={
        "SELECT `order id`, region, sum(total) AS spent\nFROM checkout.orders VERSION AS OF 42\nWHERE region IN (\"eu-central\", 'eu-west')\nGROUP BY `order id`, region;"
      }
    />
  ),
};

export const Python: Story = {
  render: () => (
    <Editor
      ariaLabel="Cell"
      language="python"
      start={
        'import pandas as pd\n\n# Orders by day\ndef by_day(frame: pd.DataFrame, since="2026-10-01"):\n    recent = frame[frame.placed_at >= since]\n    return recent.groupby("day").total.sum()\n\nprint(f"{len(orders)} orders")'
      }
    />
  ),
};

export const PlainText: Story = {
  render: () => (
    <Editor
      ariaLabel="Notes"
      language="text"
      lineNumbers={false}
      box="h-32"
      start={"Nothing here is highlighted: SELECT 1 is only words.\nA second line."}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <Editor
      ariaLabel="SQL statement"
      language="sql"
      box="h-40"
      start=""
      placeholder="Write a statement, then press Ctrl Enter to run it"
    />
  ),
};

// To read, select and copy: the text cannot be changed.
export const ReadOnly: Story = {
  render: () => <Editor ariaLabel="Saved query" language="sql" box="h-56" start={STATEMENT} readOnly />,
};

// More than can be run. The editor says by how much, and does not run it.
export const OverTheLimit: Story = {
  render: () => (
    <Editor ariaLabel="SQL statement" language="sql" box="h-56" start={STATEMENT} maxBytes={256} onRun={() => {}} />
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("status")).toHaveTextContent(
      "This is 32 bytes over the limit of 256 bytes and cannot be run.",
    );
  },
};

const NAMES = [
  { label: "orders", type: "table" },
  { label: "order_items", type: "table" },
  { label: "ordered_at", type: "column" },
  { label: "customers", type: "table" },
];

// The page's own names are offered for the word being typed, with the
// language's words.
export const Completions: Story = {
  render: () => (
    <Editor
      ariaLabel="SQL statement"
      language="sql"
      box="h-56"
      start={"SELECT *\nFROM "}
      completions={({ word }) => NAMES.filter((name) => name.label.startsWith(word.toLowerCase()))}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The editor is made after the first render.
    const box = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(".cm-editor");
      if (!found) throw new Error("no editor yet");
      return found;
    });
    const editor = EditorView.findFromDOM(box)!;
    editor.focus();
    const end = editor.state.doc.length;
    editor.dispatch({
      changes: { from: end, insert: "ord" },
      selection: { anchor: end + 3 },
      userEvent: "input.type",
    });
    startCompletion(editor);
    await waitFor(() => expect(canvas.getByRole("listbox")).toBeVisible());
    // The page's names first, then the words of SQL that match.
    const offered = canvas.getAllByRole("option").map((option) => option.textContent);
    await expect(offered).toEqual([
      "order_itemstable",
      "ordered_atcolumn",
      "orderstable",
      "ORDER",
      "ORDERING",
      "ORDINALITY",
    ]);
  },
};

// A short editor scrolls inside its box.
export const Scrolling: Story = {
  render: () => <Editor ariaLabel="SQL statement" language="sql" box="h-28" start={STATEMENT} />,
};
