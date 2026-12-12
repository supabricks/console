import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog";
import { useOverflows } from "@/ui/use-overflows";
import { useReturnFocus } from "@/ui/use-return-focus";
import { cn } from "cn";
import { Callout } from "./callout";
import { ConsequenceList } from "./consequence-list";

// A button whose words may need two lines.
const LONG = "h-auto min-h-8 max-w-full shrink py-1 whitespace-normal";

export interface ConfirmDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  // The question, naming the thing: "Reset the password of app_rw?".
  readonly title: ReactNode;
  // The one thing to know before answering.
  readonly description?: ReactNode;
  // What will happen, one sentence each.
  readonly consequences?: readonly ReactNode[];
  // Between the consequences and the buttons: a field the answer needs.
  readonly children?: ReactNode;
  // What the action is, as a verb and its object: "Reset password". Not
  // "OK" and not "Confirm".
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  // The action removes something or cannot be undone.
  readonly destructive?: boolean;
  // The dialog does not close itself: close it when the action is done.
  readonly onConfirm: () => void;
  // The answer is not ready: a name has not been typed.
  readonly confirmDisabled?: boolean;
  // The action is on its way. The dialog waits and cannot be closed.
  readonly pending?: boolean;
  // The action failed. The dialog stays, with this in it.
  readonly error?: ReactNode;
  // How much room it has. sm: a question. md: a question with a table of
  // changes or a field. lg: a form.
  readonly size?: "sm" | "md" | "lg";
  // Something has been typed into it: a click outside does not close it.
  readonly guarded?: boolean;
}

// What is between the title and the buttons. It is the part that scrolls
// when the dialog would be taller than the window, and takes no room when
// there is nothing in it.
//
// It is a component of its own so that it is measured when the dialog
// opens, and not when the page that holds the closed dialog is drawn.
function Body({ children }: { readonly children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  const scrolls = useOverflows(body);
  // It is a stop for the keyboard while it scrolls and nothing in it can
  // take focus: sentences are then scrolled by the arrow keys. With a field
  // in it, Tab to the field scrolls it, and a stop would only be in the way.
  //
  // Decided a frame after it is drawn, so that focus starts where the dialog
  // puts it, on Cancel or in the first field, and never here.
  const [stop, setStop] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setStop(scrolls && !body.current?.querySelector(FOCUSABLE)),
    );
    return () => cancelAnimationFrame(frame);
  });
  return (
    <div
      ref={body}
      data-slot="confirm-dialog-body"
      // The margins leave room for the focus rings of what is in it.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={stop ? 0 : undefined}
      className="-mx-4 -my-1 grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto px-4 py-1 outline-none empty:hidden focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </div>
  );
}

const SIZE = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl" } as const;

const FOCUSABLE =
  "a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled), [tabindex]:not([tabindex='-1'])";

// A question asked before something is done that cannot be taken back
// lightly: a title that names the thing, what will happen, Cancel and one
// action.
//
// A destructive one is an alert dialog: it is read out whole when it
// opens, and a click outside it does not answer it.
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  consequences = [],
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  confirmDisabled = false,
  pending = false,
  error,
  size = "sm",
  guarded = false,
}: ConfirmDialogProps) {
  const id = useId();
  const returnFocus = useReturnFocus();
  // The description and the consequences are both what the dialog says.
  const says = [description ? `${id}-description` : null, consequences.length ? `${id}-consequences` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing would not stop the action, only hide how it ends.
        if (!pending) onOpenChange(next);
      }}
    >
      <DialogContent
        {...returnFocus}
        data-slot="confirm-dialog"
        role={destructive ? "alertdialog" : "dialog"}
        aria-describedby={says || undefined}
        // Cancel is in the footer.
        showCloseButton={false}
        // Never taller than the window: what is between the title and the
        // buttons scrolls, and they stay.
        className={cn("max-h-[calc(100dvh-2rem)] grid-rows-[minmax(0,1fr)]", SIZE[size])}
        onInteractOutside={(event) => {
          if (destructive || guarded) event.preventDefault();
        }}
      >
        <form
          noValidate
          // One column that is no wider than the dialog, whatever is in it.
          // With something between the title and the buttons, that is the
          // row that gives way when the window is short.
          className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] gap-4 has-[>[data-slot=confirm-dialog-body]:not(:empty)]:grid-rows-[auto_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmDisabled || pending) return;
            onConfirm();
            // If the page answers by marking a field as wrong, focus goes
            // to the first such field, once the page has drawn it so.
            const form = event.currentTarget;
            requestAnimationFrame(() => {
              const wrong = form.querySelector<HTMLElement>('[aria-invalid="true"]');
              const control = wrong?.matches(FOCUSABLE)
                ? wrong
                : wrong?.querySelector<HTMLElement>(FOCUSABLE);
              control?.focus();
            });
          }}
        >
          <DialogHeader>
            <DialogTitle className="leading-snug">{title}</DialogTitle>
            {description && <DialogDescription id={`${id}-description`}>{description}</DialogDescription>}
          </DialogHeader>
          <Body>
            <ConsequenceList id={`${id}-consequences`} items={consequences} />
            {children}
            {error && (
              <Callout tone="destructive" role="alert">
                {error}
              </Callout>
            )}
          </Body>
          {/* Labels too long to sit side by side go one over the other, the
              action above as it is when the window is narrow, and one too
              long for a line goes onto two. */}
          <DialogFooter className="sm:flex-wrap-reverse">
            {/* First in the dialog unless it has a field, so that focus
                starts on the answer that changes nothing. */}
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              className={LONG}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={confirmDisabled || pending}
              aria-busy={pending || undefined}
              className={LONG}
            >
              {pending && <Loader2Icon data-icon="inline-start" aria-hidden="true" className="animate-spin" />}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
