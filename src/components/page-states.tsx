import type { ReactNode } from "react";
import { cn } from "cn";
import { CircleSlashIcon, CompassIcon, OctagonAlertIcon, RotateCwIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { Skeleton } from "@/ui/skeleton";

// What a padded page shows in place of its content: while it loads, when
// loading failed, when the address matches nothing, and when the page exists
// but is not available here. Every page has all four.

interface PageStateProps {
  readonly icon: ReactNode;
  readonly tone?: "muted" | "destructive";
  readonly title: ReactNode;
  readonly children?: ReactNode;
  readonly detail?: ReactNode;
  readonly actions?: ReactNode;
  readonly role?: "alert";
  readonly slot: string;
  readonly className: string | undefined;
}

// The state stands in for the page, so its title is the page's h1.
function PageState({
  icon,
  tone = "muted",
  title,
  children,
  detail,
  actions,
  role,
  slot,
  className,
}: PageStateProps) {
  return (
    <div
      data-slot={slot}
      role={role}
      className={cn(
        "mx-auto flex max-w-lg flex-col items-center px-6 py-20 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "mb-4 flex size-10 items-center justify-center rounded-full [&>svg]:size-5",
          tone === "destructive"
            ? "bg-destructive/10 text-destructive"
            : "bg-muted text-muted-foreground",
        )}
      >
        {icon}
      </div>
      <h1 className="text-lg leading-tight font-semibold tracking-tight">{title}</h1>
      {children && <div className="mt-2 text-muted-foreground">{children}</div>}
      {detail && (
        <div className="mt-3 max-w-full rounded-md border bg-muted/40 px-3 py-2 text-left font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
          {detail}
        </div>
      )}
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

export interface PageLoadingProps {
  // What is read to a screen reader while the page loads.
  readonly label?: string;
  readonly className?: string;
}

// The outline of a padded page while its data loads: a header and two
// sections. It says "Loading" once to a screen reader.
export function PageLoading({ label = "Loading", className }: PageLoadingProps) {
  return (
    <output data-slot="page-loading" className={cn("block", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        <div className="pb-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="mt-3 h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-7">
          {[0, 1].map((section) => (
            <div key={section}>
              <Skeleton className="mb-2.5 h-5 w-32" />
              <div className="grid gap-3 rounded-lg border p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </output>
  );
}

export interface PageErrorProps {
  readonly title?: ReactNode;
  // What went wrong, in words for the person. The feature supplies it.
  readonly children?: ReactNode;
  // What support would ask for: a request id, the server's own message.
  readonly detail?: ReactNode;
  // Loads the page again. Without it there is no "Try again".
  readonly onRetry?: () => void;
  // While a retry is under way.
  readonly retrying?: boolean;
  // Another way out, beside "Try again".
  readonly action?: ReactNode;
  readonly className?: string;
}

// The page could not be loaded. It is announced when it appears.
export function PageError({
  title = "This page could not be loaded",
  children,
  detail,
  onRetry,
  retrying = false,
  action,
  className,
}: PageErrorProps) {
  return (
    <PageState
      slot="page-error"
      role="alert"
      tone="destructive"
      icon={<OctagonAlertIcon />}
      title={title}
      detail={detail}
      className={className}
      actions={
        (onRetry || action) && (
          <>
            {onRetry && (
              <Button onClick={onRetry} disabled={retrying}>
                <RotateCwIcon className={cn(retrying && "animate-spin")} />
                {retrying ? "Trying again" : "Try again"}
              </Button>
            )}
            {action}
          </>
        )
      }
    >
      {children}
    </PageState>
  );
}

export interface NotFoundProps {
  readonly title?: ReactNode;
  readonly children?: ReactNode;
  // A way on: a link to somewhere that exists.
  readonly action?: ReactNode;
  readonly className?: string;
}

// The address matches no page, or names a thing that does not exist.
export function NotFound({
  title = "Page not found",
  children = "The address does not match a page of this console.",
  action,
  className,
}: NotFoundProps) {
  return (
    <PageState
      slot="not-found"
      icon={<CompassIcon />}
      title={title}
      actions={action}
      className={className}
    >
      {children}
    </PageState>
  );
}

export interface UnavailableProps {
  // What is not available: "Notebooks are not available on this server".
  readonly title: ReactNode;
  // Why, and what would change it.
  readonly children?: ReactNode;
  readonly action?: ReactNode;
  readonly className?: string;
}

// The page exists, but not here: the server does not offer it, or this
// person may not open it. It says which, so that nobody takes it for a fault.
export function Unavailable({ title, children, action, className }: UnavailableProps) {
  return (
    <PageState
      slot="unavailable"
      icon={<CircleSlashIcon />}
      title={title}
      actions={action}
      className={className}
    >
      {children}
    </PageState>
  );
}
