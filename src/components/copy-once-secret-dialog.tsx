import { type ReactNode, useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog";
import { useReturnFocus } from "@/ui/use-return-focus";
import { Callout } from "./callout";
import { copyText } from "./copy-text";

export interface CopyOnceSecretDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;

  // First, the making of it.
  // "Issue a token for weekly-export".
  readonly title: ReactNode;
  readonly description?: ReactNode;
  // The fields that say what is made: what it may do, when it expires.
  readonly children?: ReactNode;
  // "Issue token".
  readonly createLabel: string;
  readonly onCreate: () => void;
  readonly createDisabled?: boolean;
  readonly pending?: boolean;
  readonly error?: ReactNode;

  // Then, once, the secret. Set when it has been made; until then the
  // dialog is at its first step.
  readonly secret: string | undefined;
  // What the secret is, in lower case: "token", "password", "key".
  readonly noun?: string;
  // Over the secret: "Token for weekly-export".
  readonly secretLabel: string;
  // After "This is the only time it is shown.": "It expires in 15 minutes."
  readonly secretNote?: ReactNode;
}

// The making of a credential that is shown once: a step that says what is
// made, then the secret itself, whole, with a button that copies it.
//
// At the second step nothing closes the dialog by accident, and closing
// it before the secret has been copied asks first.
export function CopyOnceSecretDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  createLabel,
  onCreate,
  createDisabled = false,
  pending = false,
  error,
  secret,
  noun = "token",
  secretLabel,
  secretNote,
}: CopyOnceSecretDialogProps) {
  const returnFocus = useReturnFocus();
  const [copied, setCopied] = useState(false);
  const [warned, setWarned] = useState(false);
  // Each secret is copied, or not, for itself.
  const [shown, setShown] = useState(secret);
  if (secret !== shown) {
    setShown(secret);
    setCopied(false);
    setWarned(false);
  }
  // The first step's buttons go when the secret arrives, and focus with
  // them. It is put on the button that copies.
  const copy = useRef<HTMLButtonElement>(null);
  const has = secret !== undefined;
  useEffect(() => {
    if (has) copy.current?.focus();
  }, [has]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Not while it is being made, and not by accident once it is shown.
        if (!pending && !has) onOpenChange(next);
      }}
    >
      <DialogContent
        {...returnFocus}
        data-slot="copy-once-secret-dialog"
        data-step={has ? "secret" : "create"}
        showCloseButton={false}
        className="sm:max-w-md"
        {...(has || description ? {} : { "aria-describedby": undefined })}
      >
        {has ? (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
            <DialogHeader>
              <DialogTitle className="leading-snug">Copy the {noun} now</DialogTitle>
              <DialogDescription>
                This is the only time it is shown.{secretNote && <> {secretNote}</>}
              </DialogDescription>
            </DialogHeader>
            <div className="grid min-w-0 gap-1.5">
              <div className="text-[0.8125rem] text-muted-foreground">{secretLabel}</div>
              <code
                data-slot="secret-value"
                // The whole of it, on as many lines as it needs, and taken
                // whole by one click for those who copy by hand.
                className="rounded-md border bg-muted/50 px-3 py-2 text-[0.8125rem] break-all select-all"
              >
                {secret}
              </code>
              <div className="flex items-center gap-3">
                <Button
                  ref={copy}
                  type="button"
                  onClick={() => {
                    void copyText(secret, `${noun.charAt(0).toUpperCase()}${noun.slice(1)} copied`).then(
                      (done) => {
                        if (done) setCopied(true);
                      },
                    );
                  }}
                >
                  {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
                  Copy {noun}
                </Button>
                <span aria-live="polite" className="text-[0.8125rem] text-muted-foreground">
                  {copied && "Copied."}
                </span>
              </div>
            </div>
            {warned && !copied && (
              <Callout tone="warning" role="alert">
                The {noun} has not been copied. Once this is closed it cannot be shown again.
              </Callout>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant={warned && !copied ? "destructive" : "outline"}
                onClick={() => {
                  if (copied || warned) onOpenChange(false);
                  else setWarned(true);
                }}
              >
                {warned && !copied ? "Close without copying" : "Done"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            noValidate
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!createDisabled && !pending) onCreate();
            }}
          >
            <DialogHeader>
              <DialogTitle className="leading-snug">{title}</DialogTitle>
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>
            {children}
            {error && (
              <Callout tone="destructive" role="alert">
                {error}
              </Callout>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createDisabled || pending} aria-busy={pending || undefined}>
                {pending && <Loader2Icon data-icon="inline-start" aria-hidden="true" className="animate-spin" />}
                {createLabel}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
