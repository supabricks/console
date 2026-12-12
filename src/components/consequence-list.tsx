import type { ReactNode } from "react";
import { cn } from "cn";

export interface ConsequenceListProps {
  // What will happen, one sentence each, the heaviest first.
  readonly items: readonly ReactNode[];
  // Over the list, where it does not follow a sentence that introduces it.
  readonly label?: ReactNode;
  readonly id?: string;
  readonly className?: string;
}

// What an action will do, said before it is done: what stops, what is
// lost, what is kept. It is read before a button is pressed, so it is set
// in the text's own colour and not the quiet one.
export function ConsequenceList({ items, label, id, className }: ConsequenceListProps) {
  if (items.length === 0) return null;
  return (
    <div id={id} data-slot="consequence-list" className={cn("grid min-w-0 gap-1.5", className)}>
      {label && <p className="text-xs font-medium text-muted-foreground">{label}</p>}
      <ul className="grid gap-1.5 text-[0.8125rem]">
        {items.map((item, index) => (
          // The items are sentences in a fixed order and have no identity
          // but their place.
          <li key={index} className="flex gap-2">
            <span aria-hidden="true" className="mt-[0.5em] size-1 shrink-0 rounded-full bg-muted-foreground" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
