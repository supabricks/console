import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";
import { IconButton } from "@/ui/icon-button";
import { formatCount } from "@/lib/format";

export interface PagerProps {
  // The first and the last of the rows shown, counted from 1. With `to`
  // less than `from` there are none.
  readonly from: number;
  readonly to: number;
  // How many there are in all, when that is known.
  readonly total?: number;
  // The total is an estimate, as a table's row count is: "of about 12,400".
  readonly approximate?: boolean;
  // What is counted, in the plural: "Rows", "Entries".
  readonly noun?: string;
  // Left out, there is no page that way and the button is disabled.
  readonly onPrevious?: () => void;
  readonly onNext?: () => void;
  readonly className?: string;
}

const number = formatCount;

// Which rows of a long list are shown, and the way to the page before and
// the page after. It knows nothing of page numbers: a list read from a
// server a page at a time has a place and a direction, not a page count.
export function Pager({
  from,
  to,
  total,
  approximate = false,
  noun = "Rows",
  onPrevious,
  onNext,
  className,
}: PagerProps) {
  return (
    <nav
      data-slot="pager"
      aria-label={`Pages of ${noun.toLowerCase()}`}
      className={cn("tabular flex items-center gap-1 text-xs text-muted-foreground", className)}
    >
      <span className="mr-1">
        {to < from ? (
          `No ${noun.toLowerCase()}`
        ) : (
          <>
            {noun} {number(from)} to {number(to)}
            {total !== undefined && ` of ${approximate ? "about " : ""}${number(total)}`}
          </>
        )}
      </span>
      <IconButton label="Previous page" size="icon-xs" disabled={!onPrevious} onClick={onPrevious}>
        <ChevronLeftIcon />
      </IconButton>
      <IconButton label="Next page" size="icon-xs" disabled={!onNext} onClick={onNext}>
        <ChevronRightIcon />
      </IconButton>
    </nav>
  );
}
