import type { CSSProperties, ReactNode } from "react";
import { cn } from "cn";

export interface RowListProps {
  // The list's accessible name, when no heading beside it gives one.
  readonly label?: string;
  // With a box of its own. Without one it goes inside a flush Section.
  readonly boxed?: boolean;
  // One width for what leads every row, as a CSS length, so that times of
  // different lengths leave the text in one column: "4rem". Left out, each
  // lead is as wide as it is.
  readonly leadWidth?: string;
  readonly className?: string;
  // RowListItem elements.
  readonly children: ReactNode;
}

// Ruled rows of "when and what" or "what and where": recent things,
// activity, a history. For things one acts on, with columns, use a
// DataTable.
export function RowList({ label, boxed = false, leadWidth, className, children }: RowListProps) {
  return (
    <ul
      data-slot="row-list"
      aria-label={label}
      style={leadWidth ? ({ "--lead-width": leadWidth } as CSSProperties) : undefined}
      className={cn(
        "divide-y text-[0.8125rem]",
        boxed && "overflow-hidden rounded-lg border",
        className,
      )}
    >
      {children}
    </ul>
  );
}

export interface RowListItemProps {
  // Before the text: an icon, or a time in a narrow column of its own.
  readonly lead?: ReactNode;
  // What the row is. Left to wrap unless `truncate` is set.
  readonly title: ReactNode;
  // Under the title, in smaller, quieter type: where it is, or more about it.
  readonly sub?: ReactNode;
  // At the end of the row: a time, a state, a size.
  readonly trail?: ReactNode;
  // The whole row is a link to this address.
  readonly href?: string;
  // The title and the sub-line are cut short with an ellipsis instead of
  // wrapping: for names, where the rest is on the page the row leads to.
  readonly truncate?: boolean;
  readonly className?: string;
}

// One row of a RowList.
export function RowListItem({
  lead,
  title,
  sub,
  trail,
  href,
  truncate = false,
  className,
}: RowListItemProps) {
  const row = cn(
    "flex gap-3 px-4 py-2.5",
    // A row with a sub-line is centred on its two lines; a row of one line
    // sits on the baseline, so a time and a sentence line up.
    sub ? "items-center" : "items-baseline",
    href &&
      "outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
  );
  const content = (
    <>
      {lead !== undefined && (
        <span
          data-slot="row-list-lead"
          className="tabular w-(--lead-width) shrink-0 text-xs text-muted-foreground [&_svg]:size-4"
        >
          {lead}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block", truncate ? "truncate" : "break-words", sub && "font-medium")}>
          {title}
        </span>
        {sub && (
          <span
            className={cn(
              "block text-xs text-muted-foreground",
              truncate ? "truncate" : "break-words",
            )}
          >
            {sub}
          </span>
        )}
      </span>
      {trail !== undefined && (
        <span data-slot="row-list-trail" className="tabular shrink-0 text-xs text-muted-foreground">
          {trail}
        </span>
      )}
    </>
  );
  return (
    <li data-slot="row-list-item" className={className}>
      {href ? (
        <a href={href} className={row}>
          {content}
        </a>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}
