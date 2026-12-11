import { python } from "@codemirror/lang-python";
import { PostgreSQL, SQLDialect, sql } from "@codemirror/lang-sql";
import type { LanguageSupport } from "@codemirror/language";
import { highlightCode, tagHighlighter, tags } from "@lezer/highlight";

// What CodeEditor and CodeView know about the languages they show: the
// grammar of each, and the one set of colours for both.

export type CodeLanguage = "sql" | "python" | "text";

// Which SQL: PostgreSQL's for a database, Spark's for the analytical engine.
export type SqlDialect = "postgres" | "spark";

// Spark SQL as far as highlighting goes: names quoted with backticks,
// strings with either quote, and backslash escapes in them.
const SparkSQL = SQLDialect.define({
  backslashEscapes: true,
  doubleQuotedStrings: true,
  identifierQuotes: "`",
});

const supports = new Map<string, LanguageSupport>();

// The grammar of a language, or null for plain text. One object per
// language, so that an editor told the same language twice changes nothing.
export function languageSupport(
  language: CodeLanguage,
  dialect: SqlDialect = "postgres",
): LanguageSupport | null {
  if (language === "text") return null;
  const key = language === "sql" ? `sql:${dialect}` : language;
  let support = supports.get(key);
  if (!support) {
    support =
      language === "python"
        ? python()
        : sql({ dialect: dialect === "spark" ? SparkSQL : PostgreSQL, upperCaseKeywords: true });
    supports.set(key, support);
  }
  return support;
}

// The colour of each kind of token, as classes of the console's stylesheet.
// They are the tokens' text colours, which have the contrast for text on the
// background in both themes; the chart colours the prototype used do not.
export const codeHighlighter = tagHighlighter([
  { tag: tags.keyword, class: "font-medium text-primary" },
  { tag: tags.comment, class: "text-muted-foreground italic" },
  { tag: tags.string, class: "text-success" },
  // A quoted name in SQL, a formatted string in Python.
  { tag: tags.special(tags.string), class: "text-warning" },
  { tag: [tags.number, tags.bool, tags.null], class: "text-info" },
  // A type; and where the grammar tells them apart from other names, a
  // function that is part of the language and a function being called.
  {
    tag: [tags.typeName, tags.standard(tags.name), tags.function(tags.variableName), tags.className],
    class: "text-chart-4",
  },
]);

export interface CodeToken {
  readonly text: string;
  // The classes of the token's colour, or "" for plain text and line breaks.
  readonly classes: string;
}

// The text cut into coloured pieces, for showing it without an editor.
export function highlightTokens(
  code: string,
  language: CodeLanguage,
  dialect?: SqlDialect,
): CodeToken[] {
  const support = languageSupport(language, dialect);
  if (!support) return [{ text: code, classes: "" }];
  const tokens: CodeToken[] = [];
  highlightCode(
    code,
    support.language.parser.parse(code),
    codeHighlighter,
    (text, classes) => tokens.push({ text, classes }),
    () => tokens.push({ text: "\n", classes: "" }),
  );
  return tokens;
}
