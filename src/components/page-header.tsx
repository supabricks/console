import type { ReactNode } from "react";
import { cn } from "cn";

// One fact under the title: "Engine  PostgreSQL 17".
export interface PageHeaderFact {
  readonly label: string;
  readonly value: ReactNode;
}

interface PageHeaderBase {
  // Beside the title: a status or a chip.
  readonly status?: ReactNode;
  readonly description?: ReactNode;
  // Label and value facts in a row under the title.
  readonly meta?: readonly PageHeaderFact[];
  // Buttons at the right.
  readonly actions?: ReactNode;
  readonly className?: string;
}

// A page has a title, an identifier, or both.
//
// The identifier is a name somebody typed, such as a branch or a job, and is
// set in the monospace face. With a title it follows it after a slash
// ("checkout / preview-eu"); alone it is the heading.
export type PageHeaderProps = PageHeaderBase &
  (
    | { readonly title: ReactNode; readonly identifier?: ReactNode }
    | { readonly title?: undefined; readonly identifier: ReactNode }
  );

// The heading of a padded page: the h1, what the page is about, and its
// actions. Every padded page starts with one.
export function PageHeader({
  title,
  identifier,
  status,
  description,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  const facts = meta?.filter((fact) => fact.value !== null && fact.value !== undefined);
  // Actions sit on the title's baseline. With facts below the title that
  // baseline is no longer the bottom of the block, so they go to the top.
  const tall = Boolean(facts?.length);
  // A long heading is cut. Where it is plain text, the whole of it is the
  // heading's tooltip.
  const whole = [title, identifier].filter((part) => typeof part === "string").join(" / ");
  const plain = [title, identifier].every(
    (part) => part === undefined || typeof part === "string",
  );

  return (
    <div
      data-slot="page-header"
      className={cn(
        "flex flex-wrap justify-between gap-x-6 gap-y-3 pb-5",
        tall ? "items-start" : "items-end",
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1
            title={plain ? whole : undefined}
            className={cn(
              "truncate leading-tight font-semibold tracking-tight",
              title === undefined ? "font-mono text-[1.45rem]" : "text-[1.6rem]",
            )}
          >
            {title}
            {title !== undefined && identifier !== undefined && (
              <span className="text-muted-foreground"> / </span>
            )}
            {identifier !== undefined &&
              (title === undefined ? (
                identifier
              ) : (
                <span className="font-mono text-[1.35rem]">{identifier}</span>
              ))}
          </h1>
          {status}
        </div>
        {description && (
          <div className="mt-1.5 max-w-[72ch] text-muted-foreground">{description}</div>
        )}
        {tall && (
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
            {facts?.map((fact) => (
              <div key={fact.label} className="flex items-center gap-1.5">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
