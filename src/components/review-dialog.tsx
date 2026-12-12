import type { ReactNode } from "react";
import { type Change, ChangeReview } from "./change-review";
import { ConfirmDialog } from "./confirm-dialog";
import { ConsequenceList } from "./consequence-list";

export interface ReviewDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  // The question, naming the thing: "Resize orders-db?".
  readonly title: ReactNode;
  readonly description?: ReactNode;
  // What will change, line by line.
  readonly changes: readonly Change[];
  // What the list of changes is, for a screen reader. Left out, "Changes".
  readonly changesLabel?: string;
  // What will happen besides, one sentence each.
  readonly consequences?: readonly ReactNode[];
  // Under the consequences: a field the approval needs.
  readonly children?: ReactNode;
  // The action with its size: "Resize to Medium", "Apply 3 changes".
  readonly confirmLabel: string;
  // "Back", where the dialog is a step and not a question.
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  // The dialog does not close itself: close it when the action is done.
  readonly onConfirm: () => void;
  readonly confirmDisabled?: boolean;
  readonly pending?: boolean;
  readonly error?: ReactNode;
}

// The step between choosing a change and making it, for a change with
// parts: what each value is now and will be, what else will happen, and
// one button that says what it does.
export function ReviewDialog({
  changes,
  changesLabel = "Changes",
  consequences = [],
  children,
  ...dialog
}: ReviewDialogProps) {
  return (
    <ConfirmDialog {...dialog} size="md">
      <ChangeReview label={changesLabel} changes={changes} />
      <ConsequenceList items={consequences} />
      {children}
    </ConfirmDialog>
  );
}
