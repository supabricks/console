import { cn } from "cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip";

export interface StackedBarPart {
  readonly label: string;
  readonly value: number;
  // Any CSS colour. The colour belongs to the part, wherever it is shown:
  // "var(--oltp)".
  readonly color: string;
}

export interface StackedBarProps {
  // What the whole is: "Storage by kind". The bar's accessible name begins
  // with it and goes on to name every part, its amount and its share.
  readonly label: string;
  readonly parts: readonly StackedBarPart[];
  // The value at which the bar is full: a disk's size. Left out, the parts'
  // sum, and the bar is always full.
  readonly max?: number;
  // How an amount is written: (value) => "18.2 GB". Left out, the number.
  readonly format?: (value: number) => string;
  // Under the bar: each part's colour, name and amount. Without it,
  // something beside the bar must say the amounts: the tooltips are an
  // extra, not the only way to them.
  readonly legend?: boolean;
  readonly className?: string;
}

const percent = (value: number, whole: number) => {
  const share = whole > 0 ? (value / whole) * 100 : 0;
  return share > 0 && share < 1 ? "under 1%" : `${Math.round(share)}%`;
};

// One whole split into parts: storage by kind, time by state. A thin bar
// with a gap between the parts; a part of nothing draws nothing.
//
// It needs a TooltipProvider above it, which the app renders once.
export function StackedBar({
  label,
  parts,
  max,
  format = String,
  legend = false,
  className,
}: StackedBarProps) {
  const shown = parts.filter((part) => part.value > 0);
  const sum = shown.reduce((total, part) => total + part.value, 0);
  const whole = Math.max(max ?? sum, sum);
  const said = (part: StackedBarPart) =>
    `${part.label}: ${format(part.value)}, ${percent(part.value, whole)}`;
  return (
    <div data-slot="stacked-bar" className={cn("min-w-0", className)}>
      <div
        // The bar is drawn from elements, not from a file: there is no
        // <img> to use.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={
          shown.length === 0 ? `${label}: nothing` : `${label}. ${shown.map(said).join(". ")}`
        }
        className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full"
      >
        {shown.map((part) => (
          <Tooltip key={part.label}>
            <TooltipTrigger asChild>
              <div
                data-slot="stacked-bar-part"
                className="h-full min-w-[2px]"
                style={{ width: `${(part.value / whole) * 100}%`, backgroundColor: part.color }}
              />
            </TooltipTrigger>
            <TooltipContent>{said(part)}</TooltipContent>
          </Tooltip>
        ))}
        {/* What is left of the whole. */}
        {whole > sum || shown.length === 0 ? <div className="h-full min-w-0 flex-1 bg-muted" /> : null}
      </div>
      {legend && (
        <ul
          data-slot="stacked-bar-legend"
          // The bar's name already says all of it.
          aria-hidden="true"
          className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
          {parts.map((part) => (
            <li key={part.label} className="flex items-center gap-1.5">
              <span className="size-2 rounded-xs" style={{ backgroundColor: part.color }} />
              {part.label}
              <span className="tabular text-foreground">{format(part.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
