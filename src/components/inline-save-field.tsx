import type { FormEvent, ReactNode } from "react";
import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "cn";
import { FormField } from "./form-field";
import type { FormFieldControl } from "./form-field";

export interface InlineSaveFieldProps {
  readonly label: ReactNode;
  readonly hint?: ReactNode;
  // What is wrong with the value. With one it cannot be saved.
  readonly error?: ReactNode;
  readonly tag?: ReactNode;
  // Whether the value differs from the one that is saved. The button
  // waits for it.
  readonly dirty: boolean;
  readonly onSave: () => void;
  // The save is on its way: the button is busy and cannot be pressed again.
  readonly saving?: boolean;
  // The button's word: "Save", "Rename".
  readonly saveLabel?: string;
  // What the button does, for a screen reader, when its word alone does
  // not say: "Save the idle timeout". Left out, the word and the label.
  readonly saveName?: string;
  readonly children: (field: FormFieldControl) => ReactNode;
  readonly className?: string;
}

// One setting that is saved by itself: its field, and a button beside the
// control that waits until the value has changed.
//
// It is a form, so Enter in a text field saves. It cannot stand inside
// another form: a setting that is saved with others is a FormField.
export function InlineSaveField({
  label,
  hint,
  error,
  tag,
  dirty,
  onSave,
  saving = false,
  saveLabel = "Save",
  saveName,
  children,
  className,
}: InlineSaveFieldProps) {
  const ready = dirty && !error && !saving;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) onSave();
  };
  return (
    <form data-slot="inline-save-field" noValidate onSubmit={submit} className={cn("min-w-0", className)}>
      <FormField label={label} hint={hint} error={error} tag={tag}>
        {(field) => (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">{children(field)}</div>
            <Button
              type="submit"
              variant="outline"
              disabled={!ready}
              aria-busy={saving || undefined}
              aria-label={saveName}
              aria-labelledby={saveName ? undefined : `${field.labelId}-save ${field.labelId}`}
            >
              {saving && (
                <LoaderCircleIcon
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              )}
              <span id={`${field.labelId}-save`}>{saveLabel}</span>
            </Button>
          </div>
        )}
      </FormField>
    </form>
  );
}
