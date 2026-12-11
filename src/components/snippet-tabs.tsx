import { useState } from "react";
import { cn } from "cn";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";
import { CodeBlock } from "./code-block";
import type { CodeLanguage } from "./code-language";

export interface Snippet {
  // The tab's name: "Python", "Node.js", "psql".
  readonly label: string;
  readonly code: string;
  // Left out, "text": no colours.
  readonly language?: CodeLanguage;
}

export interface SnippetTabsProps {
  // What the snippets are for: "Connection examples". The tabs' accessible
  // name.
  readonly label: string;
  // In the order of their tabs. The first is shown first.
  readonly snippets: readonly Snippet[];
  // The secret every snippet contains. Shown in one, it is shown in all.
  readonly secret?: string;
  readonly secretName?: string;
  readonly className?: string;
}

// The same thing written for several languages or tools, one to a tab.
// The tabs share one secret: uncovering it in one snippet uncovers it in
// the others, so nobody has to do it again after changing tab.
//
// It needs a TooltipProvider above it, which the app renders once.
export function SnippetTabs({ label, snippets, secret, secretName, className }: SnippetTabsProps) {
  const [shown, setShown] = useState(false);
  const first = snippets[0];
  if (first === undefined) return null;
  return (
    <Tabs data-slot="snippet-tabs" defaultValue={first.label} className={cn("min-w-0", className)}>
      <TabsList aria-label={label} className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
        {snippets.map((snippet) => (
          <TabsTrigger key={snippet.label} value={snippet.label} className="flex-none">
            {snippet.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {snippets.map((snippet) => (
        <TabsContent key={snippet.label} value={snippet.label}>
          <CodeBlock
            code={snippet.code}
            language={snippet.language}
            secret={secret}
            secretName={secretName}
            shown={shown}
            onShownChange={setShown}
            copyLabel={`Copy the ${snippet.label} example`}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
}
