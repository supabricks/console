import type { ReactNode } from "react";
import { cn } from "cn";

export interface SparklineProps {
  // The values, oldest first. Fewer than two draw nothing.
  readonly data: readonly number[];
  // Any CSS colour. A token: "var(--olap)".
  readonly color?: string;
  readonly className?: string;
}

// A small line of how a figure has moved. It is decoration beside the
// figure, which says the value, so it is hidden from a screen reader.
export function Sparkline({ data, color = "var(--oltp)", className }: SparklineProps) {
  const values = data.filter((value) => Number.isFinite(value));
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values
    .map(
      (value, index) =>
        `${(index / (values.length - 1)) * 100},${26 - ((value - min) / span) * 22}`,
    )
    .join(" ");
  return (
    <svg
      data-slot="sparkline"
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      className={cn("h-7 w-24 shrink-0", className)}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface StatProps {
  readonly label: string;
  readonly value: ReactNode;
  // A line under the value: what it is compared with, or since when.
  readonly sub?: ReactNode;
  // Beside the label: a chip.
  readonly tag?: ReactNode;
  readonly spark?: readonly number[];
  readonly sparkColor?: string;
  // Where the figure leads. The whole stat is then the link's target.
  readonly href?: string;
  readonly className?: string;
}

// One figure of a StatStrip. It sits on the page with a hairline at its
// left, not in a card. Use it inside a StatStrip: together they are a list
// of labels and values.
export function Stat({ label, value, sub, tag, spark, sparkColor, href, className }: StatProps) {
  return (
    <div
      data-slot="stat"
      className={cn(
        "relative border-l py-0.5 pl-4",
        href !== undefined && "rounded-r-md transition-colors hover:bg-muted/50",
        className,
      )}
    >
      <dt className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <span>{label}</span>
        {tag}
      </dt>
      <dd>
        {/* In a narrow column the sparkline goes under the value, and a value
            wider than the column breaks, so that neither runs into the next
            stat. */}
        <div className="mt-1 flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
          <div className="tabular min-w-0 text-[1.55rem] leading-none font-semibold tracking-tight [overflow-wrap:anywhere]">
            {href === undefined ? (
              value
            ) : (
              <a
                href={href}
                className="rounded-sm outline-none after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {value}
              </a>
            )}
          </div>
          {spark && (sparkColor === undefined ? (
            <Sparkline data={spark} />
          ) : (
            <Sparkline data={spark} color={sparkColor} />
          ))}
        </div>
        {sub && <div className="mt-1.5 text-xs text-muted-foreground">{sub}</div>}
      </dd>
    </div>
  );
}

export interface StatStripProps {
  // How many stats sit side by side where there is room. Two where not.
  readonly columns?: 3 | 4;
  readonly className?: string;
  readonly children: ReactNode;
}

// The figures at the top of a page, side by side.
//
// The number of columns follows the width of the strip, not of the window:
// a strip in a narrow column or beside an open panel stays two wide.
export function StatStrip({ columns = 4, className, children }: StatStripProps) {
  return (
    <div data-slot="stat-strip" className={cn("@container", className)}>
      <dl
        className={cn(
          "grid grid-cols-2 gap-x-6 gap-y-5",
          columns === 3 ? "@2xl:grid-cols-3" : "@3xl:grid-cols-4",
        )}
      >
        {children}
      </dl>
    </div>
  );
}
