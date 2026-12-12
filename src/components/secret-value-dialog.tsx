import { type ReactNode, useState } from "react";
import { Input } from "@/ui/input";
import { Textarea } from "@/ui/textarea";
import { cn } from "cn";
import { ConfirmDialog } from "./confirm-dialog";
import { fileSize } from "./file-rules";
import { FormField } from "./form-field";
import { SecretToggle } from "./secret-toggle";

export interface SecretValueDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  // Which value, as it is written: "STRIPE_KEY", "client secret".
  readonly name: string;
  // The name is an identifier: set it in the monospaced face.
  readonly mono?: boolean;
  // Whether there is a value already, which this replaces.
  readonly replaces: boolean;
  // What replacing or setting it does: who reads the new value, and when.
  readonly description?: ReactNode;
  // Under the field: what a value may be.
  readonly hint?: ReactNode;
  // A value of one line, such as a password. Left out, it may have many:
  // a key, a certificate.
  readonly singleLine?: boolean;
  // The most bytes a value may have.
  readonly maxBytes?: number;
  // The dialog does not close itself: close it when the value is saved.
  readonly onSave: (value: string) => void;
  readonly pending?: boolean;
  readonly error?: ReactNode;
}

// Where a value that cannot be read back is given: typed or pasted,
// covered unless it is asked to be shown, and gone from the page when the
// dialog closes.
export function SecretValueDialog({
  open,
  onOpenChange,
  name,
  mono = false,
  replaces,
  description,
  hint,
  singleLine = false,
  maxBytes,
  onSave,
  pending = false,
  error,
}: SecretValueDialogProps) {
  const [value, setValue] = useState("");
  const [shown, setShown] = useState(false);
  // What was typed for one opening is not there at the next.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setValue("");
      setShown(false);
    }
  }
  const bytes = maxBytes === undefined ? 0 : new TextEncoder().encode(value).length;
  const tooLong =
    maxBytes !== undefined && bytes > maxBytes
      ? `The value is ${fileSize(bytes)}. The most is ${fileSize(maxBytes)}.`
      : undefined;
  const verb = replaces ? "Replace" : "Set";
  const field = "font-mono text-[0.8125rem]";
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        <>
          {verb} the value of{" "}
          <span className={cn("break-all", mono && "font-mono text-[0.9375rem]")}>{name}</span>
        </>
      }
      description={description ?? "It cannot be read back once it is saved."}
      confirmLabel={`${verb} value`}
      confirmDisabled={value.length === 0 || tooLong !== undefined}
      onConfirm={() => onSave(value)}
      pending={pending}
      error={error}
      size="md"
      guarded={value.length > 0}
    >
      <FormField label={replaces ? "New value" : "Value"} hint={hint} error={tooLong}>
        {(control) => (
          // The field first and the button that shows it after, so that
          // the dialog opens with the cursor in the field.
          <div className="flex min-w-0 items-start gap-1">
            {singleLine ? (
              <Input
                {...control.props}
                data-slot="secret-value-input"
                type={shown ? "text" : "password"}
                value={value}
                disabled={pending}
                // Not a password of this site's, for a password manager.
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={field}
                onChange={(event) => setValue(event.target.value)}
              />
            ) : (
              <Textarea
                {...control.props}
                data-slot="secret-value-input"
                rows={3}
                value={value}
                disabled={pending}
                placeholder="Paste the value"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                // A textarea has no password type. This covers what is in
                // it as one does.
                className={cn(field, "max-h-48 break-all", !shown && "[-webkit-text-security:disc]")}
                onChange={(event) => setValue(event.target.value)}
              />
            )}
            <SecretToggle shown={shown} onShownChange={setShown} name="value" />
          </div>
        )}
      </FormField>
    </ConfirmDialog>
  );
}
