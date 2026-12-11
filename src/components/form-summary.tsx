import { type ReactNode, useId } from "react";
import { cn } from "cn";

export interface FormWithSummaryProps {
  // The FormSummaryAside.
  readonly aside: ReactNode;
  readonly className?: string;
  // The form's sections.
  readonly children: ReactNode;
}

// A long form with its summary beside it. Where there is no room for both,
// the summary follows the form.
export function FormWithSummary({ aside, className, children }: FormWithSummaryProps) {
  return (
    <div data-slot="form-with-summary" className={cn("@container", className)}>
      <div className="grid items-start gap-8 @4xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-7">{children}</div>
        {aside}
      </div>
    </div>
  );
}

export interface FormSummaryAsideProps {
  readonly title?: ReactNode;
  // What the form will do as it stands, in a sentence, and what follows from
  // it.
  readonly children: ReactNode;
  // The form's submit button, and nothing else.
  readonly footer?: ReactNode;
  readonly className?: string;
}

// The summary of a long form: what it will do as filled in so far, with the
// button that submits it. It stays in view while the form scrolls.
//
// It stays below whatever is fixed at the top of the page: the shell sets
// --page-sticky-top to the height of that.
export function FormSummaryAside({
  title = "Summary",
  children,
  footer,
  className,
}: FormSummaryAsideProps) {
  const heading = useId();
  return (
    <aside
      data-slot="form-summary"
      aria-labelledby={heading}
      className={cn(
        "sticky top-[calc(var(--page-sticky-top,0px)+1rem)] grid min-w-0 grid-cols-1 gap-4 rounded-lg border bg-card p-4 text-[13px] [&>*]:min-w-0",
        className,
      )}
    >
      <h2 id={heading} className="font-semibold">
        {title}
      </h2>
      {children}
      {footer && <div className="grid">{footer}</div>}
    </aside>
  );
}
