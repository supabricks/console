import type { CSSProperties, ReactNode } from "react";
import { cn } from "cn";

export interface KeyValueListProps {
  // How the pairs are set out.
  //
  // "grid": a column of labels and a column of values, for a sheet or a
  // card. "inline": pairs side by side that wrap, for under a page's title.
  // "rows": one pair to a ruled row with a fixed width for the label, for a
  // review step or a settings page.
  readonly layout?: "grid" | "inline" | "rows";
  // For "rows": without a box of its own, for the inside of a flush Section.
  readonly flush?: boolean;
  // For "rows": the labels' width, as a CSS length. Left out, 10rem.
  readonly labelWidth?: string;
  readonly className?: string;
  // KeyValue elements.
  readonly children: ReactNode;
}

const LAYOUT = {
  // Its rows keep together at the top when its place is taller than it is.
  grid: "grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-5 gap-y-2 *:col-span-2 *:grid *:grid-cols-subgrid",
  inline: "flex flex-wrap gap-x-6 gap-y-1 *:flex *:min-w-0 *:gap-1.5",
  rows: "divide-y *:flex *:gap-4 *:py-2.5 [&_dt]:w-(--label-width) [&_dt]:shrink-0",
};

// Labels with their values: what a thing is, in a sheet, under a page's
// title or on a review step. It is a description list, so a screen reader
// says each value with its label.
export function KeyValueList({
  layout = "grid",
  flush = false,
  labelWidth = "10rem",
  className,
  children,
}: KeyValueListProps) {
  return (
    <dl
      data-slot="key-value-list"
      data-layout={layout}
      style={layout === "rows" ? ({ "--label-width": labelWidth } as CSSProperties) : undefined}
      className={cn(
        "text-[0.8125rem]",
        LAYOUT[layout],
        layout === "rows" && (flush ? "*:px-4" : "rounded-lg border *:px-4"),
        className,
      )}
    >
      {children}
    </dl>
  );
}

export interface KeyValueProps {
  readonly label: ReactNode;
  // The value is an identifier, a path or a number of bytes: set it in the
  // monospaced face.
  readonly mono?: boolean;
  readonly className?: string;
  // The value. With nothing to show, say so in words ("None", "Never"), not
  // with a dash.
  readonly children: ReactNode;
}

// One label and its value, inside a KeyValueList.
export function KeyValue({ label, mono = false, className, children }: KeyValueProps) {
  return (
    <div data-slot="key-value" className={className}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words", mono && "font-mono text-[0.78125rem]")}>
        {children}
      </dd>
    </div>
  );
}
