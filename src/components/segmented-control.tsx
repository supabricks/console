import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/ui/toggle-group";
import { cn } from "cn";

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly icon?: ReactNode;
  // How many things it would show: "Open 3".
  readonly count?: number;
  readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  // What is being chosen: "View", "Alerts to show". Its accessible name.
  readonly label: string;
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly options: readonly SegmentedOption<T>[];
  readonly size?: "sm" | "default";
  readonly className?: string;
}

// A choice of one among two to five short words, shown all at once: which
// view of a thing, which part of a list. One is always chosen.
//
// It is a radio group to a screen reader. Unlike a plain one, the arrow
// keys move without choosing and Space or Enter chooses, so that a view is
// not built for every key on the way to another.
//
// For a choice that needs explaining there is RadioCards, and for more
// than five options a Select.
export function SegmentedControl<T extends string>({
  label,
  value,
  onValueChange,
  options,
  size = "sm",
  className,
}: SegmentedControlProps<T>) {
  return (
    <ToggleGroup
      data-slot="segmented-control"
      type="single"
      variant="outline"
      size={size}
      spacing={0}
      aria-label={label}
      value={value}
      // Pressing the chosen one again does not leave none chosen.
      onValueChange={(next) => {
        if (next) onValueChange(next as T);
      }}
      // In a grid or a flex row it may be narrower than its words.
      className={cn("max-w-full min-w-0", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className="min-w-0 shrink text-muted-foreground data-[state=on]:bg-accent data-[state=on]:text-accent-foreground data-[state=on]:shadow-[inset_0_-2px_0_var(--primary)]"
        >
          {option.icon && (
            <span aria-hidden="true" className="flex shrink-0 [&_svg]:size-3.5">
              {option.icon}
            </span>
          )}
          <span className="truncate">{option.label}</span>{" "}
          {option.count !== undefined && (
            <span className="tabular shrink-0 text-xs font-normal">{option.count}</span>
          )}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
