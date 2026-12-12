import type { ReactNode } from "react";
import { ConfirmDialog } from "./confirm-dialog";

export interface FormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  // What is made or changed: "New database".
  readonly title: ReactNode;
  readonly description?: ReactNode;
  // The fields, as FormFields.
  readonly children: ReactNode;
  // What the form does, as a verb and its object: "Create database".
  readonly submitLabel: string;
  // The dialog does not close itself: close it when the thing is made.
  readonly onSubmit: () => void;
  // The form is not ready: a required field is empty or wrong.
  readonly submitDisabled?: boolean;
  // Something has been typed into it: a click outside does not close it.
  readonly dirty?: boolean;
  readonly pending?: boolean;
  // The service refused it. The dialog stays, with this above the buttons.
  readonly error?: ReactNode;
  // lg, unless the form is one or two fields.
  readonly size?: "md" | "lg";
}

// A short form in a dialog: a thing is made, or one of its settings
// changed, from a few fields, without leaving the page. A form with steps,
// or with more fields than a window holds comfortably, is a page with a
// WizardFrame.
//
// It waits, fails, and gives focus back as a ConfirmDialog does, and when
// it is taller than the window its fields scroll between the title and the
// buttons.
export function FormDialog({
  submitLabel,
  onSubmit,
  submitDisabled = false,
  dirty = false,
  size = "lg",
  ...dialog
}: FormDialogProps) {
  return (
    <ConfirmDialog
      {...dialog}
      size={size}
      guarded={dirty}
      confirmLabel={submitLabel}
      confirmDisabled={submitDisabled}
      onConfirm={onSubmit}
    />
  );
}
