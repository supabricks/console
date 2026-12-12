import { useState } from "react";
import { EditorView } from "@codemirror/view";
import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { CodeEditor } from "./code-editor";
import type { CodeEditorProps } from "./code-editor";
import { highlightTokens } from "./code-language";
import { CodeView } from "./code-view";

// What these tests cannot see is in tests/stories/editor.spec.ts, in Chrome:
// typing, the colours, the list of completions, and that the editor adds no
// <style> element under the console's policy. Here the editor is driven as
// CodeMirror itself is: by changes to its state, and by key events.

const box = () => screen.getByRole("textbox");
const editor = () => EditorView.findFromDOM(box().closest<HTMLElement>(".cm-editor")!)!;
const text = () => editor().state.doc.toString();

function type(insert: string, at = editor().state.doc.length) {
  act(() =>
    editor().dispatch({ changes: { from: at, insert }, selection: { anchor: at + insert.length } }),
  );
}
function press(key: string, modifiers: KeyboardEventInit = {}) {
  act(() => {
    box().dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers }),
    );
  });
}

function Editor({
  start = "",
  onText,
  ...props
}: Partial<CodeEditorProps> & { start?: string; onText?: (value: string) => void }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <CodeEditor
        ariaLabel="SQL statement"
        language="sql"
        value={value}
        onChange={(next) => {
          onText?.(next);
          setValue(next);
        }}
        {...props}
      />
      <button type="button" onClick={() => setValue("SELECT 2;")}>
        Open another
      </button>
    </>
  );
}

test("it is a text box with a name, showing the page's text", () => {
  render(<Editor start="SELECT 1;" />);
  expect(box()).toHaveAccessibleName("SQL statement");
  expect(box()).toHaveAttribute("aria-multiline", "true");
  expect(box()).toHaveTextContent("SELECT 1;");
  expect(text()).toBe("SELECT 1;");
  expect(document.querySelector('[data-slot="code-editor"]')).toHaveAttribute("data-language", "sql");
});

test("what is typed is reported to the page, once for each change", () => {
  const onText = vi.fn();
  render(<Editor start="SELECT 1" onText={onText} />);
  type(";");
  expect(onText).toHaveBeenCalledExactlyOnceWith("SELECT 1;");
  expect(text()).toBe("SELECT 1;");
});

test("text from the page replaces the editor's, and is not reported back", () => {
  const onText = vi.fn();
  render(<Editor start="SELECT 1;" onText={onText} />);
  act(() => screen.getByRole("button", { name: "Open another" }).click());
  expect(text()).toBe("SELECT 2;");
  expect(onText).not.toHaveBeenCalled();
  // And typing goes on from there.
  type(" --");
  expect(onText).toHaveBeenCalledExactlyOnceWith("SELECT 2; --");
});

test("Control Enter runs the whole, or what is selected", () => {
  const onRun = vi.fn();
  render(<Editor start="SELECT 1; SELECT 2;" onRun={onRun} />);
  press("Enter", { ctrlKey: true });
  expect(onRun).toHaveBeenLastCalledWith(null);
  act(() => editor().dispatch({ selection: { anchor: 10, head: 19 } }));
  press("Enter", { ctrlKey: true });
  expect(onRun).toHaveBeenLastCalledWith("SELECT 2;");
  expect(onRun).toHaveBeenCalledTimes(2);
  // It ran; it did not also break the line.
  expect(text()).toBe("SELECT 1; SELECT 2;");
});

test("Control with a full stop cancels", () => {
  const onCancel = vi.fn();
  render(<Editor start="SELECT pg_sleep(60);" onCancel={onCancel} />);
  press(".", { ctrlKey: true });
  expect(onCancel).toHaveBeenCalledOnce();
  expect(text()).toBe("SELECT pg_sleep(60);");
});

test("the handlers called are the page's current ones", () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = render(
    <CodeEditor ariaLabel="SQL" language="sql" value="SELECT 1;" onChange={() => {}} onRun={first} />,
  );
  rerender(
    <CodeEditor ariaLabel="SQL" language="sql" value="SELECT 1;" onChange={() => {}} onRun={second} />,
  );
  press("Enter", { ctrlKey: true });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledOnce();
  // The editor was not made again for it.
  const made = editor();
  rerender(<CodeEditor ariaLabel="SQL" language="sql" value="SELECT 1;" onChange={() => {}} />);
  expect(editor()).toBe(made);
});

test("a read-only editor can be read and not changed, and says so", () => {
  const onText = vi.fn();
  const { rerender } = render(
    <CodeEditor ariaLabel="Saved query" language="sql" value="SELECT 1;" onChange={onText} readOnly />,
  );
  expect(box()).toHaveAttribute("aria-readonly", "true");
  expect(editor().state.readOnly).toBe(true);
  // Typing is refused by the editor itself.
  press("Backspace");
  expect(text()).toBe("SELECT 1;");
  expect(onText).not.toHaveBeenCalled();
  expect(box()).toHaveAccessibleDescription("");

  rerender(<CodeEditor ariaLabel="Saved query" language="sql" value="SELECT 1;" onChange={onText} />);
  expect(box()).not.toHaveAttribute("aria-readonly");
  expect(editor().state.readOnly).toBe(false);
});

test("it says which keys it has", () => {
  render(<Editor onRun={() => {}} onCancel={() => {}} />);
  expect(box()).toHaveAccessibleDescription(
    "Tab indents. Press Escape and then Tab to leave the editor. " +
      "Control Enter runs, or Command Enter on a Mac. " +
      "Control full stop cancels, or Command full stop.",
  );
});

test("over the limit it says by how much, and does not run", () => {
  const onRun = vi.fn();
  // Twelve characters, of which one is two bytes.
  render(<Editor start="SELECT 'é';" maxBytes={12} onRun={onRun} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(box()).not.toHaveAttribute("aria-invalid");
  press("Enter", { ctrlKey: true });
  expect(onRun).toHaveBeenCalledOnce();

  type("é");
  expect(screen.getByRole("status")).toHaveTextContent(
    "This is 2 bytes over the limit of 12 bytes and cannot be run.",
  );
  expect(box()).toHaveAttribute("aria-invalid", "true");
  press("Enter", { ctrlKey: true });
  expect(onRun).toHaveBeenCalledOnce();
});

test("the language can change while the text and the editor stay", () => {
  const { rerender } = render(
    <CodeEditor ariaLabel="Statement" language="sql" value="SELECT `a` FROM t" onChange={() => {}} />,
  );
  const made = editor();
  const quoted = () => box().querySelector(".text-warning")?.textContent;
  // A backtick quotes nothing in PostgreSQL, and a name in Spark.
  expect(quoted()).toBeUndefined();
  expect(box().querySelector(".text-primary")).toHaveTextContent("SELECT");
  rerender(
    <CodeEditor
      ariaLabel="Statement"
      language="sql"
      dialect="spark"
      value="SELECT `a` FROM t"
      onChange={() => {}}
    />,
  );
  expect(quoted()).toBe("`a`");
  expect(editor()).toBe(made);
  rerender(<CodeEditor ariaLabel="Statement" language="text" value="SELECT `a` FROM t" onChange={() => {}} />);
  expect(box().querySelector("[class*='text-']")).toBeNull();
  expect(text()).toBe("SELECT `a` FROM t");
});

test("an empty editor shows its placeholder, and line numbers can be left out", () => {
  const { unmount } = render(<Editor placeholder="Write a statement" />);
  expect(screen.getByText("Write a statement")).toBeVisible();
  expect(document.querySelector(".cm-lineNumbers")).not.toBeNull();
  unmount();
  render(<Editor lineNumbers={false} />);
  expect(document.querySelector(".cm-lineNumbers")).toBeNull();
});

test("the editor is taken down with its component", () => {
  const { unmount } = render(<Editor start="SELECT 1;" />);
  const made = editor();
  unmount();
  expect(document.querySelector(".cm-editor")).toBeNull();
  // A destroyed editor has let go of its place in the page.
  expect(made.dom.isConnected).toBe(false);
});

test("tokens are coloured by what they are", () => {
  const kinds = (code: string, language: "sql" | "python", dialect?: "postgres" | "spark") =>
    highlightTokens(code, language, dialect)
      .filter((token) => token.classes)
      .map((token) => [token.text, token.classes.split(" ").at(-1)]);
  // The SQL grammar counts the functions of the standard, such as count,
  // among the keywords.
  expect(kinds(`SELECT count(*), 'x', 42, "Odd name", a::timestamptz FROM t -- all`, "sql")).toEqual([
    ["SELECT", "text-primary"],
    ["count", "text-primary"],
    ["'x'", "text-success"],
    ["42", "text-info"],
    ['"Odd name"', "text-warning"],
    ["timestamptz", "text-chart-4"],
    ["FROM", "text-primary"],
    ["-- all", "italic"],
  ]);
  // In Spark a double quote makes a string and a backtick a name.
  expect(kinds('SELECT "x", `y`', "sql", "spark")).toEqual([
    ["SELECT", "text-primary"],
    ['"x"', "text-success"],
    ["`y`", "text-warning"],
  ]);
  expect(kinds("def f(a):\n    return len(a)  # n", "python")).toEqual([
    ["def", "text-primary"],
    ["f", "text-chart-4"],
    ["return", "text-primary"],
    ["len", "text-chart-4"],
    ["# n", "italic"],
  ]);
});

test("the pieces of highlighted text add up to the text", () => {
  const code = "SELECT 1,\n  'two'\n\nFROM t;\n";
  expect(
    highlightTokens(code, "sql")
      .map((token) => token.text)
      .join(""),
  ).toBe(code);
  expect(highlightTokens(code, "text")).toEqual([{ text: code, classes: "" }]);
});

test("a code view shows code in the editor's colours, without an editor", () => {
  render(<CodeView language="sql" code={"CREATE TABLE t (\n  id integer PRIMARY KEY\n);"} />);
  const view = document.querySelector('[data-slot="code-view"]')!;
  expect(view.tagName).toBe("PRE");
  expect(view).toHaveTextContent("CREATE TABLE t ( id integer PRIMARY KEY );");
  expect(view.textContent).toBe("CREATE TABLE t (\n  id integer PRIMARY KEY\n);");
  expect(view.querySelector(".text-primary")).toHaveTextContent("CREATE");
  expect(view.querySelector(".text-chart-4")).toHaveTextContent("integer");
  expect(document.querySelector(".cm-editor")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
});
