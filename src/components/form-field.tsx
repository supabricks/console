import { type ReactNode, useId } from "react";
import { CircleAlertIcon } from "lucide-react";
import { cn } from "cn";

// What a control takes from its field.
export interface FormFieldControl {
  // Spread onto the control: its id or its name, what describes it, and
  // whether what it holds is refused.
  readonly props: {
    readonly id?: string;
    readonly "aria-labelledby"?: string;
    readonly "aria-describedby": string | undefined;
    readonly "aria-invalid": true | undefined;
  };
  // The label's id, for a control inside the field that needs a name of its
  // own beside the field's.
  readonly labelId: string;
}

export interface FormFieldProps {
  readonly label: ReactNode;
  // Under the control: what to enter, or what the value does. It stays
  // when there is an error, since it is often how to put the error right.
  readonly hint?: ReactNode;
  // What is wrong with the value, in words that say how to put it right.
  // With one the control is marked invalid.
  readonly error?: ReactNode;
  // Beside the label: a badge, a count.
  readonly tag?: ReactNode;
  // Say "Optional" beside the label. A field is needed unless it says so.
  readonly optional?: boolean;
  // The control is several controls (radio cards, a set of checkboxes):
  // the label names the group, and `props` has `aria-labelledby` in place
  // of `id`.
  readonly group?: boolean;
  // A function that returns the control, given what to spread onto it:
  //
  //   {(field) => <Input {...field.props} value={name} onChange={...} />}
  readonly children: (field: FormFieldControl) => ReactNode;
  readonly className?: string;
}

// One field of a form: its label, its control, a hint and an error.
//
// The field ties them together, so the control has the label as its name,
// the hint and the error as its description, and is marked invalid when
// there is an error, without the page writing an id.
export function FormField({
  label,
  hint,
  error,
  tag,
  optional = false,
  group = false,
  children,
  className,
}: FormFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const controlId = `${id}-control`;
  const props: FormFieldControl["props"] = {
    ...(group ? { "aria-labelledby": labelId } : { id: controlId }),
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
  };
  const labelClass = "flex min-h-4 items-center gap-2 text-sm leading-none font-medium";
  const beside = (
    <>
      {optional && <span className="font-normal text-muted-foreground">Optional</span>}
      {tag}
    </>
  );
  return (
    <div
      data-slot="form-field"
      data-invalid={error ? "" : undefined}
      className={cn("grid min-w-0 content-start gap-1.5", className)}
    >
      {group ? (
        <div className={labelClass}>
          <span id={labelId}>{label}</span>
          {beside}
        </div>
      ) : (
        <div className={labelClass}>
          <label id={labelId} htmlFor={controlId}>
            {label}
          </label>
          {beside}
        </div>
      )}
      {children({ props, labelId })}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {/* There before the error is, so that a screen reader hears it arrive. */}
      <div aria-live="polite" className="empty:hidden">
        {error && (
          <p id={errorId} data-slot="form-field-error" className="flex gap-1.5 text-xs text-destructive">
            <CircleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            <span>
              <span className="sr-only">Error:</span> {error}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
