import type { CSSProperties } from "react";
import { TriangleAlertIcon } from "lucide-react";
import { cn } from "cn";

export interface MeterProps {
  // What is measured: "Storage". It is the meter's accessible name, and is
  // shown above the bar unless `hideLabel` is set.
  readonly label: string;
  readonly value: number;
  // The value at which the bar is full. Left out, 100.
  readonly max?: number;
  // The measure in words: "18.2 GB of 200 GB". Shown beside the label and
  // read out in place of a bare percentage.
  readonly valueText: string;
  // A mark on the bar, as a value on its scale, and what it means:
  // "Pressure begins at 160 GB". At or past the mark the bar is in the
  // danger colour, with a warning sign beside the measure.
  readonly threshold?: { readonly at: number; readonly label: string };
  // The bar's colour below the mark: any CSS colour. A token:
  // "var(--olap)". Left out, the primary colour.
  readonly color?: string;
  // The label and the measure are not shown: something beside the bar
  // already says them. A screen reader still hears both.
  readonly hideLabel?: boolean;
  readonly className?: string;
}

const share = (value: number, max: number) =>
  max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

// How much of something limited is used: storage against a disk, bytes
// against a budget. It is a measure, not the progress of a task: for that
// there is Progress.
export function Meter({
  label,
  value,
  max = 100,
  valueText,
  threshold,
  color = "var(--primary)",
  hideLabel = false,
  className,
}: MeterProps) {
  const over = threshold !== undefined && value >= threshold.at;
  const filled = share(value, max);
  return (
    <div data-slot="meter" data-state={over ? "over" : "under"} className={cn("min-w-0", className)}>
      {!hideLabel && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.8125rem]">
          <span className="font-medium">{label}</span>
          <span className="tabular flex items-center gap-1 text-muted-foreground">
            {over && <TriangleAlertIcon aria-hidden="true" className="size-3.5 text-destructive" />}
            {valueText}
          </span>
        </div>
      )}
      <div
        // A <meter> draws itself differently in every browser and cannot
        // hold the mark; the role is the same.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(max, Math.max(0, value))}
        aria-valuetext={over ? `${valueText}. Past the mark: ${threshold.label}` : valueText}
        className="relative h-1.5 rounded-full bg-muted"
      >
        <div
          data-slot="meter-fill"
          className={cn("h-full rounded-full", over && "bg-destructive")}
          style={
            {
              // Anything above nothing is shown, however little.
              width: `${value > 0 ? Math.max(filled, 1) : 0}%`,
              backgroundColor: over ? undefined : color,
            } as CSSProperties
          }
        />
        {threshold && (
          <div
            data-slot="meter-mark"
            title={threshold.label}
            className="absolute -top-0.5 h-2.5 w-px bg-foreground/50"
            style={{ left: `${share(threshold.at, max)}%` }}
          />
        )}
      </div>
    </div>
  );
}
