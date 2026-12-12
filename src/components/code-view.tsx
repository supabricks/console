import { useMemo } from "react";
import { cn } from "cn";
import { highlightTokens } from "./code-language";
import type { CodeLanguage, SqlDialect } from "./code-language";

export interface CodeViewProps {
  readonly code: string;
  readonly language: CodeLanguage;
  readonly dialect?: SqlDialect;
  readonly className?: string;
}

// Code to read: the definition of a table, the SQL a dialog is about to
// run. It has the editor's colours and no editor. Long lines wrap, so it
// never scrolls sideways.
//
// For code that somebody copies, put it in a CodeBlock.
export function CodeView({ code, language, dialect, className }: CodeViewProps) {
  const tokens = useMemo(() => highlightTokens(code, language, dialect), [code, language, dialect]);
  return (
    <pre
      data-slot="code-view"
      data-language={language}
      className={cn(
        "rounded-md border bg-muted/40 p-3 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap",
        className,
      )}
    >
      <code>
        {tokens.map((token, index) =>
          token.classes ? (
            // The pieces of one text, in order: their place is their identity.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} className={token.classes}>
              {token.text}
            </span>
          ) : (
            token.text
          ),
        )}
      </code>
    </pre>
  );
}
