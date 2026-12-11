import { cn } from "cn";

export interface SlotMeterProps {
  // What the slots are: "Capacity". The meter's accessible name, shown
  // above the slots.
  readonly label: string;
  readonly used: number;
  readonly total: number;
  // The measure in words. Left out: "2 of 4 slots in use".
  readonly valueText?: string;
  // The colour of a slot in use: any CSS colour. Left out, the primary.
  readonly color?: string;
  readonly className?: string;
}

// Capacity that comes in whole units: session slots, seats. Each unit is a
// block, so "three of four" is seen without reading a scale.
export function SlotMeter({
  label,
  used,
  total,
  valueText,
  color = "var(--primary)",
  className,
}: SlotMeterProps) {
  const slots = Math.max(0, Math.floor(total));
  const taken = Math.min(slots, Math.max(0, Math.floor(used)));
  const said = valueText ?? `${taken} of ${slots} slots in use`;
  return (
    <div data-slot="slot-meter" className={cn("min-w-0", className)}>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-[0.8125rem]">
        <span className="font-medium">{label}</span>
        <span className="tabular text-muted-foreground">{said}</span>
      </div>
      <div
        // A <meter> is one bar and cannot be drawn as blocks; the role is
        // the same.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={slots}
        aria-valuenow={taken}
        aria-valuetext={said}
        className="flex gap-1.5"
      >
        {Array.from({ length: slots }, (_, slot) => (
          <div
            // The slots are alike and never reordered.
            // oxlint-disable-next-line react/no-array-index-key
            key={slot}
            data-slot="slot"
            data-used={slot < taken ? "" : undefined}
            className={cn("h-2.5 min-w-1 flex-1 rounded-sm", slot >= taken && "bg-muted")}
            style={slot < taken ? { backgroundColor: color } : undefined}
          />
        ))}
      </div>
    </div>
  );
}
