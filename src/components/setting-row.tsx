import { type ReactNode, useId } from "react";
import { cn } from "cn";

// The ids a control uses to take the row's label and description as its own
// name and description.
export interface SettingRowIds {
  readonly labelId: string;
  readonly descriptionId: string | undefined;
}

export interface SettingRowProps {
  readonly label: ReactNode;
  // Under the label: what the setting does.
  readonly description?: ReactNode;
  // A value to read, or a function that returns the control. The function is
  // given the ids to name the control by:
  //
  //   {({ labelId, descriptionId }) => (
  //     <Switch aria-labelledby={labelId} aria-describedby={descriptionId} ... />
  //   )}
  readonly children: ReactNode | ((ids: SettingRowIds) => ReactNode);
  readonly className?: string;
}

// One setting: its label at the left, and its value or control at the right.
// Use it inside a SettingList.
//
// The label names the control, so the control needs no aria-label of its
// own, and the two cannot come to say different things.
export function SettingRow({ label, description, children, className }: SettingRowProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = description ? `${id}-description` : undefined;
  // The label of a control is a form label. The label of a value to read is
  // the quieter of the two, so that the value stands out.
  const control = typeof children === "function";
  return (
    <div
      data-slot="setting-row"
      className={cn(
        "grid items-center gap-x-6 gap-y-1.5 py-3 text-[13px] @lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]",
        className,
      )}
    >
      <dt className="min-w-0">
        <div id={labelId} className={cn(control ? "font-medium" : "text-muted-foreground")}>
          {label}
        </div>
        {description && (
          <div id={descriptionId} className="mt-0.5 text-xs text-muted-foreground">
            {description}
          </div>
        )}
      </dt>
      <dd className="min-w-0">
        {control ? children({ labelId, descriptionId }) : children}
      </dd>
    </div>
  );
}

export interface SettingListProps {
  readonly className?: string;
  readonly children: ReactNode;
}

// The rows of settings in a Section, with a hairline between them.
export function SettingList({ className, children }: SettingListProps) {
  return (
    <div data-slot="setting-list" className={cn("@container", className)}>
      <dl className="-my-3 divide-y">{children}</dl>
    </div>
  );
}
