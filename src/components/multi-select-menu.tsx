import type { ReactNode } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu";
import { cn } from "cn";

export interface MultiSelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  // After the label, quieter: what kind of thing it is.
  readonly detail?: ReactNode;
  readonly disabled?: boolean;
}

export interface MultiSelectMenuProps<T extends string> {
  // What is being chosen: "Send to". With what is chosen, the button's name.
  readonly label: string;
  readonly options: readonly MultiSelectOption<T>[];
  readonly value: readonly T[];
  // The chosen values, in the order of the options.
  readonly onValueChange: (value: T[]) => void;
  // On the button when none is chosen: what that means. "Console only".
  readonly placeholder: string;
  // At the head of the menu: "Also send to".
  readonly heading?: ReactNode;
  // Menu items after the options: a way to where the options are managed.
  readonly footer?: ReactNode;
  readonly disabled?: boolean;
  readonly size?: "sm" | "default";
  // The button's width. It does not grow with what is chosen.
  readonly className?: string;
}

// A choice of any number among a few, kept in the space of one button: who
// is told of an alert, which schemas a search covers. The menu stays open
// while its boxes are ticked.
export function MultiSelectMenu<T extends string>({
  label,
  options,
  value,
  onValueChange,
  placeholder,
  heading,
  footer,
  disabled = false,
  size = "default",
  className,
}: MultiSelectMenuProps<T>) {
  const chosen = options.filter((option) => value.includes(option.value));
  const summary = chosen.length ? chosen.map((option) => option.label).join(", ") : placeholder;
  const toggle = (option: T, on: boolean) =>
    onValueChange(
      options
        .filter((each) => (each.value === option ? on : value.includes(each.value)))
        .map((each) => each.value),
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          variant="outline"
          size={size}
          data-slot="multi-select-menu"
          aria-label={`${label}: ${summary}`}
          title={chosen.length > 1 ? summary : undefined}
          className={cn("w-56 max-w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", chosen.length === 0 && "text-muted-foreground")}>{summary}</span>
          <ChevronDownIcon data-icon="inline-end" className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-(--radix-dropdown-menu-trigger-width)">
        {heading && <DropdownMenuLabel className="text-xs text-muted-foreground">{heading}</DropdownMenuLabel>}
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option.value}
            checked={value.includes(option.value)}
            disabled={option.disabled}
            // Ticking one is not the end of choosing.
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(on) => toggle(option.value, on)}
          >
            {option.label}
            {option.detail && <span className="ml-auto pl-3 text-xs text-muted-foreground">{option.detail}</span>}
          </DropdownMenuCheckboxItem>
        ))}
        {options.length === 0 && (
          <p className="px-2 py-1.5 text-[0.8125rem] text-muted-foreground">Nothing to choose from.</p>
        )}
        {footer && (
          <>
            <DropdownMenuSeparator />
            {footer}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
