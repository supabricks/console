import { createContext, type ReactNode, useContext, useId } from "react";
import { RadioGroup, RadioGroupItem } from "@/ui/radio-group";
import { cn } from "cn";

const Chosen = createContext<string | undefined>(undefined);

export interface RadioCardsProps<T extends string> {
  readonly value: T | undefined;
  readonly onValueChange: (value: T) => void;
  // The group's name, when it is not in a FormField: a FormField with
  // `group` gives `aria-labelledby` through its props.
  readonly "aria-label"?: string;
  readonly "aria-labelledby"?: string;
  readonly "aria-describedby"?: string | undefined;
  readonly "aria-invalid"?: true | undefined;
  readonly disabled?: boolean;
  // How the cards are laid out: the page's grid. Left out, one under another.
  readonly className?: string;
  // RadioCard elements.
  readonly children: ReactNode;
}

// A choice of one among a few, where each option needs a sentence to
// explain it: a size, a mode, a role. Each option is a card.
export function RadioCards<T extends string>({
  value,
  onValueChange,
  className,
  children,
  ...group
}: RadioCardsProps<T>) {
  return (
    <RadioGroup
      data-slot="radio-cards"
      // Radix calls an unset value "", and gives back plain strings.
      value={value ?? ""}
      onValueChange={(next) => onValueChange(next as T)}
      className={cn("grid gap-2", className)}
      {...group}
    >
      <Chosen.Provider value={value}>{children}</Chosen.Provider>
    </RadioGroup>
  );
}

export interface RadioCardProps {
  readonly value: string;
  readonly title: ReactNode;
  // Under the title: what choosing it means.
  readonly description?: ReactNode;
  // Before the title.
  readonly icon?: ReactNode;
  // At the end of the title's line: "Recommended", a price.
  readonly pill?: ReactNode;
  // Lines under the description that are part of the option: a size's
  // processors and memory.
  readonly meta?: ReactNode;
  readonly disabled?: boolean;
  // Shown inside the card while it is the chosen one: the settings that
  // only this option has. They are not part of the option's label.
  readonly children?: ReactNode;
  readonly className?: string;
}

// One option. The whole card chooses it, and the chosen one is told by its
// radio as well as by its border.
export function RadioCard({
  value,
  title,
  description,
  icon,
  pill,
  meta,
  disabled,
  children,
  className,
}: RadioCardProps) {
  const id = useId();
  const chosen = useContext(Chosen) === value;
  const about = [description ? `${id}-description` : null, meta ? `${id}-meta` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      data-slot="radio-card"
      data-state={chosen ? "checked" : "unchecked"}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "min-w-0 rounded-lg border bg-card transition-colors",
        chosen
          ? "border-primary bg-accent/50 shadow-[inset_0_0_0_1px_var(--primary)]"
          : "hover:bg-muted/50 data-disabled:hover:bg-card",
        "has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        className,
      )}
    >
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 p-3",
          disabled && "cursor-not-allowed",
        )}
      >
        <RadioGroupItem
          value={value}
          disabled={disabled}
          aria-labelledby={`${id}-title`}
          aria-describedby={about || undefined}
          // The card shows the focus.
          className="mt-0.5 focus-visible:ring-0"
        />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex items-center gap-2">
            {icon && (
              <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">
                {icon}
              </span>
            )}
            <span
              id={`${id}-title`}
              // An option that cannot be chosen has a quieter title. What
              // is under it stays readable: it is where the reason is.
              className={cn("min-w-0 text-sm font-medium", disabled && "opacity-60")}
            >
              {title}
            </span>
            {pill && <span className="ml-auto shrink-0">{pill}</span>}
          </span>
          {description && (
            <span id={`${id}-description`} className="text-[0.8125rem] text-muted-foreground">
              {description}
            </span>
          )}
          {meta && (
            <span id={`${id}-meta`} className="tabular mt-1 grid gap-0.5 text-xs text-muted-foreground">
              {meta}
            </span>
          )}
        </span>
      </label>
      {chosen && children && (
        <div data-slot="radio-card-content" className="border-t border-primary/30 p-3">
          {children}
        </div>
      )}
    </div>
  );
}
