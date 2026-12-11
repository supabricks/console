import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "cn";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/ui/button";

export interface WizardStep {
  readonly id: string;
  readonly label: string;
}

export interface StepperProps {
  readonly steps: readonly WizardStep[];
  // The id of the step being shown.
  readonly value: string;
  // Going back to a step already done. Steps ahead cannot be jumped to.
  readonly onValueChange: (id: string) => void;
  // While work is under way, or when it is finished: no step can be gone
  // back to.
  readonly locked?: boolean;
  // What the steps are of, for a screen reader.
  readonly label?: string;
  readonly className?: string;
}

// The steps of a wizard in a row: those done, the one being shown, and those
// to come. A step that is done is a button that goes back to it.
export function Stepper({
  steps,
  value,
  onValueChange,
  locked = false,
  label = "Steps",
  className,
}: StepperProps) {
  const shown = steps.findIndex((step) => step.id === value);
  return (
    <ol
      data-slot="stepper"
      aria-label={label}
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]", className)}
    >
      {steps.map((step, index) => {
        const done = index < shown;
        const current = index === shown;
        const mark = (
          <span
            aria-hidden="true"
            className={cn(
              "tabular flex size-5.5 shrink-0 items-center justify-center rounded-full border text-xs",
              done && "border-primary bg-primary text-primary-foreground",
              current && "border-primary text-primary",
            )}
          >
            {done ? <CheckIcon className="size-3" /> : index + 1}
          </span>
        );
        const row = "flex items-center gap-2 rounded-md py-1 pr-2 pl-1";
        return (
          <li
            key={step.id}
            aria-current={current ? "step" : undefined}
            className="flex items-center gap-2"
          >
            {done && !locked ? (
              <button
                type="button"
                onClick={() => onValueChange(step.id)}
                className={cn(
                  row,
                  "outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                )}
              >
                {mark}
                {step.label}
                <span className="sr-only">, done. Go back to this step</span>
              </button>
            ) : (
              <span className={cn(row, current ? "font-semibold" : !done && "text-muted-foreground")}>
                {mark}
                {step.label}
                {done && <span className="sr-only">, done</span>}
              </span>
            )}
            {index < steps.length - 1 && (
              <ChevronRightIcon aria-hidden="true" className="size-3.5 text-border" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export interface WizardFrameProps {
  readonly steps: readonly WizardStep[];
  readonly value: string;
  readonly onValueChange: (id: string) => void;
  readonly locked?: boolean;
  // The body of the step named by `value`.
  readonly children: ReactNode;
  // A WizardFooter. Leave it out when the wizard has finished.
  readonly footer?: ReactNode;
  readonly className?: string;
}

// A task done in steps, on a page of its own under a PageHeader: the steps,
// the body of the current one, and the buttons that move between them.
//
// When the step changes, focus moves to the new step's body, which is named
// "Step 2 of 4: Columns". Without that, a screen reader says nothing after
// "Continue" and a keyboard is left on a button below what has changed.
export function WizardFrame({
  steps,
  value,
  onValueChange,
  locked = false,
  children,
  footer,
  className,
}: WizardFrameProps) {
  const body = useRef<HTMLElement>(null);
  const shown = steps.findIndex((step) => step.id === value);
  const focused = useRef(shown);
  useEffect(() => {
    // Not when the wizard first appears: the page decides where focus starts.
    if (focused.current === shown) return;
    focused.current = shown;
    body.current?.focus();
  }, [shown]);

  return (
    <div data-slot="wizard" className={className}>
      <Stepper
        steps={steps}
        value={value}
        onValueChange={onValueChange}
        locked={locked}
        className="mb-7"
      />
      <section
        ref={body}
        data-slot="wizard-body"
        aria-label={`Step ${shown + 1} of ${steps.length}: ${steps[shown]?.label ?? ""}`}
        tabIndex={-1}
        className="min-h-80 outline-none"
      >
        {children}
      </section>
      {footer}
    </div>
  );
}

export interface WizardFooterProps {
  // To the step before. On the first step leave it out and give onCancel.
  readonly onBack?: () => void;
  // Out of the wizard, with nothing done.
  readonly onCancel?: () => void;
  // While work is under way: no going back.
  readonly locked?: boolean;
  // The step's action at the right: "Continue", or the button that does the
  // work on the last step.
  readonly children: ReactNode;
  readonly className?: string;
}

// The buttons under a wizard's step: back or cancel at the left, the step's
// action at the right.
export function WizardFooter({
  onBack,
  onCancel,
  locked = false,
  children,
  className,
}: WizardFooterProps) {
  return (
    <div
      data-slot="wizard-footer"
      className={cn(
        "mt-6 flex flex-wrap items-center justify-between gap-2 border-t pt-4",
        className,
      )}
    >
      {onBack ? (
        <Button variant="outline" disabled={locked} onClick={onBack}>
          Back
        </Button>
      ) : onCancel ? (
        <Button variant="outline" disabled={locked} onClick={onCancel}>
          Cancel
        </Button>
      ) : (
        <span />
      )}
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
