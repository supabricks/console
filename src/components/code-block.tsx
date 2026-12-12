import { useState } from "react";
import { cn } from "cn";
import type { CodeLanguage, SqlDialect } from "./code-language";
import { CodeView } from "./code-view";
import { CopyButton } from "./copy-button";
import { masked } from "./masked";
import { SecretToggle } from "./secret-toggle";

export interface CodeBlockProps {
  readonly code: string;
  // Left out, "text": no colours.
  readonly language?: CodeLanguage;
  readonly dialect?: SqlDialect;
  // The part of the code that is a secret. It is covered until it is
  // shown; copying always copies the code as it is.
  readonly secret?: string;
  // What the secret is, in its button's name. Left out, "password".
  readonly secretName?: string;
  // Whether the secret is shown, when something outside keeps it: tabs of
  // snippets that share one. Left out, the block keeps it itself.
  readonly shown?: boolean;
  readonly onShownChange?: (shown: boolean) => void;
  // The copy button's name. Left out, "Copy".
  readonly copyLabel?: string;
  readonly className?: string;
}

// Code that somebody copies: a snippet, a command, a connection example.
// Long lines wrap, so it never scrolls sideways and nothing is out of
// reach of the keyboard.
//
// It needs a TooltipProvider above it, which the app renders once.
export function CodeBlock({
  code,
  language = "text",
  dialect,
  secret,
  secretName = "password",
  shown,
  onShownChange,
  copyLabel = "Copy",
  className,
}: CodeBlockProps) {
  const [own, setOwn] = useState(false);
  const uncovered = shown ?? own;
  return (
    <div data-slot="code-block" className={cn("relative min-w-0", className)}>
      <CodeView
        code={masked(code, secret, uncovered)}
        language={language}
        dialect={dialect}
        // Room for the buttons beside the first lines.
        className={secret ? "pr-20" : "pr-11"}
      />
      <div className="absolute top-1.5 right-1.5 flex gap-0.5">
        {secret && (
          <SecretToggle
            shown={uncovered}
            onShownChange={(next) => {
              setOwn(next);
              onShownChange?.(next);
            }}
            name={secretName}
          />
        )}
        <CopyButton text={code} label={copyLabel} />
      </div>
    </div>
  );
}
