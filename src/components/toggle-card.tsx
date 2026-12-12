import { type ReactNode, useId } from "react";
import { Switch } from "@/ui/switch";
import { cn } from "cn";

export interface ToggleCardProps {
  readonly title: ReactNode;
  // Beside the title, quieter: a version, a count.
  readonly meta?: ReactNode;
  readonly description?: ReactNode;
  // The title is an identifier: set it in the monospaced face.
  readonly mono?: boolean;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  // It cannot be changed here. Say why in `note`.
  readonly disabled?: boolean;
  // The change is on its way: the switch waits.
  readonly pending?: boolean;
  // Under the description: why it cannot be changed, or what changing it
  // needs ("Needs a restart").
  readonly note?: ReactNode;
  readonly className?: string;
}

// One thing that is on or off, among others like it: an extension, an
// alert rule. The title names the switch and the description describes it.
export function ToggleCard({
  title,
  meta,
  description,
  mono = false,
  checked,
  onCheckedChange,
  disabled = false,
  pending = false,
  note,
  className,
}: ToggleCardProps) {
  const id = useId();
  const about = [description ? `${id}-description` : null, note ? `${id}-note` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <div
      data-slot="toggle-card"
      data-state={checked ? "on" : "off"}
      className={cn("flex min-w-0 items-start gap-3 rounded-lg border bg-card p-3", className)}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <label
            htmlFor={`${id}-switch`}
            className={cn(
              "min-w-0 text-sm font-medium break-words",
              mono && "font-mono text-[0.8125rem]",
              !disabled && "cursor-pointer",
            )}
          >
            {title}
          </label>
          {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
        </div>
        {description && (
          <p id={`${id}-description`} className="mt-0.5 text-xs text-muted-foreground">
            {description}
          </p>
        )}
        {note && (
          <p id={`${id}-note`} className="mt-1 text-xs">
            {note}
          </p>
        )}
      </div>
      <Switch
        id={`${id}-switch`}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        aria-describedby={about || undefined}
      />
    </div>
  );
}
