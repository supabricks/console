import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "./confirm-dialog";
import { confirmsName } from "./confirm-rules";
import { TypedConfirmField } from "./typed-confirm-field";

export interface ConfirmDeleteProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  // What kind of thing, in lower case: "database", "branch".
  readonly kind: string;
  // Which one. It is typed to confirm.
  readonly name: string;
  // What is done to it, where that is not deleting: "Drop", "Replace".
  readonly action?: string;
  readonly description?: ReactNode;
  // What goes with it, one sentence each.
  readonly consequences?: readonly ReactNode[];
  // The dialog does not close itself: close it when the thing is gone.
  readonly onConfirm: () => void;
  readonly pending?: boolean;
  readonly error?: ReactNode;
}

// The confirmation of removing a thing that has a name: the name is typed
// before the button can be pressed.
export function ConfirmDelete({
  open,
  onOpenChange,
  kind,
  name,
  action = "Delete",
  description,
  consequences,
  onConfirm,
  pending = false,
  error,
}: ConfirmDeleteProps) {
  const [typed, setTyped] = useState("");
  // What was typed for one opening is not there at the next, however the
  // dialog was closed.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setTyped("");
  }
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      destructive
      title={
        <>
          {action} {kind} <span className="font-mono text-[0.9375rem] break-all">{name}</span>?
        </>
      }
      description={description}
      {...(consequences ? { consequences } : {})}
      confirmLabel={`${action} ${kind}`}
      confirmDisabled={!confirmsName(typed, name)}
      onConfirm={onConfirm}
      pending={pending}
      error={error}
    >
      <TypedConfirmField name={name} value={typed} onChange={setTyped} disabled={pending} />
    </ConfirmDialog>
  );
}
