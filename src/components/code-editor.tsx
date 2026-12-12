import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import type { CompletionSource } from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  temporarilySetTabFocusMode,
} from "@codemirror/commands";
import { bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { Annotation, Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, placeholder } from "@codemirror/view";
import { cn } from "cn";
import { codeHighlighter, languageSupport } from "./code-language";
import type { CodeLanguage, SqlDialect } from "./code-language";
import { formatCount } from "@/lib/format";

export interface CodeCompletion {
  readonly label: string;
  // What kind of thing it is, shown beside it: "table", "column".
  readonly type: string;
}

export interface CodeEditorProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly language: CodeLanguage;
  // Which SQL. Left out, PostgreSQL's.
  readonly dialect?: SqlDialect;
  // The text can be read, selected and copied, and not changed.
  readonly readOnly?: boolean;
  // Control Enter, or Command Enter: run the selected text, or with nothing
  // selected (null) the whole.
  readonly onRun?: (selection: string | null) => void;
  // Control or Command with a full stop: stop what is running.
  readonly onCancel?: () => void;
  // Names to offer for the word being typed: the tables and columns of the
  // database. The language's own words are offered besides.
  readonly completions?: (context: { word: string }) => readonly CodeCompletion[];
  // The most the text may be, in bytes of UTF-8. Over it the editor says so
  // and does not run.
  readonly maxBytes?: number;
  // The editor's accessible name: "SQL statement".
  readonly ariaLabel: string;
  // Line numbers at the left. On unless told otherwise.
  readonly lineNumbers?: boolean;
  // What an empty editor shows.
  readonly placeholder?: string;
  readonly className?: string;
}

// Marks a change that came from the page, so that it is not reported back.
const fromOutside = Annotation.define<boolean>();

// The editor's look, in the console's tokens, so that it follows the theme.
const look = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--foreground)",
    backgroundColor: "var(--background)",
    fontSize: "13px",
  },
  "&.cm-focused": { outline: "none" },
  // The face and its settings are those of .font-mono in src/ui/index.css:
  // a slashed zero and no ligatures, so that ">=" stays two characters.
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "var(--font-mono)",
    fontFeatureSettings: '"zero", "calt" 0',
    lineHeight: "1.6",
  },
  ".cm-content": { padding: "12px 0", caretColor: "var(--foreground)" },
  ".cm-line": { padding: "0 12px 0 8px" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--foreground)" },
  ".cm-gutters": {
    color: "var(--muted-foreground)",
    backgroundColor: "color-mix(in oklab, var(--muted) 30%, var(--background))",
    borderRight: "1px solid var(--border)",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 10px", minWidth: "36px" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "color-mix(in oklab, var(--primary) 22%, transparent)",
  },
  "&.cm-focused .cm-nonmatchingBracket": {
    backgroundColor: "color-mix(in oklab, var(--destructive) 22%, transparent)",
  },
  ".cm-tooltip": {
    color: "var(--popover-foreground)",
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "8px",
    boxShadow: "0 8px 24px rgb(0 0 0 / 12%)",
    overflow: "hidden",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": {
    fontFamily: "var(--font-mono)",
    fontFeatureSettings: '"zero", "calt" 0',
    maxHeight: "14em",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "2px 8px" },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    color: "var(--accent-foreground)",
    backgroundColor: "var(--accent)",
  },
  ".cm-completionDetail": {
    marginLeft: "1.5em",
    color: "var(--muted-foreground)",
    fontFamily: "var(--font-sans)",
    fontStyle: "normal",
  },
  ".cm-completionMatchedText": { textDecoration: "none", fontWeight: "600" },
});

const bytesOf = (text: string) => new TextEncoder().encode(text).length;
const count = (bytes: number) => `${formatCount(bytes)} ${bytes === 1 ? "byte" : "bytes"}`;

// A place to write code: SQL for a database or for the analytical engine,
// Python, or plain text. It is CodeMirror, given the console's colours.
//
// The text is the page's: `value` is shown and each change is reported.
// Control Enter runs, Control with a full stop cancels (Command on a Mac).
// Tab indents; Escape and then Tab moves on to what follows the editor.
export function CodeEditor({
  value,
  onChange,
  language,
  dialect = "postgres",
  readOnly = false,
  onRun,
  onCancel,
  completions,
  maxBytes,
  ariaLabel,
  lineNumbers: numbered = true,
  placeholder: hint,
  className,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const help = useId();
  const over = maxBytes === undefined ? 0 : Math.max(0, bytesOf(value) - maxBytes);

  // What the editor starts with. The rest of what it is told can change
  // while it lives, through the slots below.
  const first = useRef({ value, numbered, hint });
  const [slots] = useState(() => ({
    language: new Compartment(),
    reading: new Compartment(),
    naming: new Compartment(),
  }));

  // The page's handlers, as they are now: the editor is made once and calls
  // whichever are current.
  const now = useRef({ onChange, onRun, onCancel, completions, over });
  useEffect(() => {
    now.current = { onChange, onRun, onCancel, completions, over };
  });

  useEffect(() => {
    if (!host.current) return;
    const offer: CompletionSource = (context) => {
      const provide = now.current.completions;
      const word = context.matchBefore(/\w+/);
      if (!provide || !word) return null;
      const options = provide({ word: word.text });
      return options.length === 0
        ? null
        : {
            from: word.from,
            // The page's names come before the language's words that match
            // as well.
            options: options.map(({ label, type }) => ({ label, detail: type, boost: 10 })),
          };
    };
    const created = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: first.current.value,
        extensions: [
          Prec.highest(
            keymap.of([
              {
                key: "Mod-Enter",
                run: ({ state }) => {
                  const run = now.current.onRun;
                  if (!run) return false;
                  // Over the limit the text would be refused: the editor
                  // says so under itself, and runs nothing.
                  if (now.current.over > 0) return true;
                  const { from, to, empty } = state.selection.main;
                  run(empty ? null : state.sliceDoc(from, to));
                  return true;
                },
              },
              {
                key: "Mod-.",
                run: () => {
                  const cancel = now.current.onCancel;
                  if (!cancel) return false;
                  cancel();
                  return true;
                },
              },
            ]),
          ),
          first.current.numbered ? lineNumbers() : [],
          first.current.hint ? placeholder(first.current.hint) : [],
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          // Only what starts with the word typed is offered, and the kind of
          // each name is said in words: CodeMirror's icons are emoji, which
          // look different on every system.
          autocompletion({ icons: false, filterStrict: true }),
          EditorState.languageData.of(() => [{ autocomplete: offer }]),
          syntaxHighlighting(codeHighlighter),
          keymap.of([
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
            // Tab indents, so it cannot leave the editor. After Escape the
            // next Tab does.
            { key: "Escape", run: temporarilySetTabFocusMode },
          ]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            if (update.transactions.some((transaction) => transaction.annotation(fromOutside))) return;
            now.current.onChange(update.state.doc.toString());
          }),
          look,
          slots.language.of([]),
          slots.reading.of([]),
          slots.naming.of([]),
        ],
      }),
    });
    view.current = created;
    return () => {
      created.destroy();
      view.current = null;
    };
  }, [slots]);

  useEffect(() => {
    view.current?.dispatch({
      effects: slots.language.reconfigure(languageSupport(language, dialect) ?? []),
    });
  }, [slots, language, dialect]);

  useEffect(() => {
    view.current?.dispatch({ effects: slots.reading.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [slots, readOnly]);

  useEffect(() => {
    view.current?.dispatch({
      effects: slots.naming.reconfigure(
        EditorView.contentAttributes.of({
          "aria-label": ariaLabel,
          "aria-describedby": help,
          // The text is in the Tab order as it is. Saying so lets a checker
          // that does not know editable content see that the box it scrolls
          // in can be reached.
          tabindex: "0",
          ...(readOnly ? { "aria-readonly": "true" } : {}),
          ...(over > 0 ? { "aria-invalid": "true" } : {}),
        }),
      ),
    });
  }, [slots, ariaLabel, help, readOnly, over]);

  // The page's text, when it is not what the editor already has: another
  // query was opened, or the page changed what was typed.
  useEffect(() => {
    const current = view.current;
    if (!current) return;
    const text = current.state.doc.toString();
    if (text === value) return;
    current.dispatch({
      changes: { from: 0, to: text.length, insert: value },
      annotations: fromOutside.of(true),
    });
  }, [value]);

  const keys = useMemo(
    () =>
      [
        readOnly ? null : "Tab indents. Press Escape and then Tab to leave the editor.",
        onRun ? "Control Enter runs, or Command Enter on a Mac." : null,
        onCancel ? "Control full stop cancels, or Command full stop." : null,
      ]
        .filter(Boolean)
        .join(" "),
    [readOnly, onRun, onCancel],
  );

  return (
    <div
      data-slot="code-editor"
      data-language={language}
      className={cn("flex min-h-0 flex-col bg-background", className)}
    >
      <div ref={host} className="min-h-0 flex-1" />
      {maxBytes !== undefined && over > 0 && (
        <output
          data-slot="code-editor-limit"
          className="shrink-0 border-t border-destructive/30 bg-destructive/8 px-3 py-1.5 text-xs text-destructive"
        >
          This is {count(over)} over the limit of {count(maxBytes)} and cannot be run.
        </output>
      )}
      <p id={help} className="sr-only">
        {keys}
      </p>
    </div>
  );
}
