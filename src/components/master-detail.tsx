import type { ReactNode } from "react";
import { cn } from "cn";

export interface MasterDetailItem {
  readonly id: string;
  readonly label: ReactNode;
  // At the right of the row: a count.
  readonly meta?: ReactNode;
}

interface MasterDetailBase {
  readonly items: readonly MasterDetailItem[];
  // The id of the item whose details are shown.
  readonly value: string | undefined;
  // What the list is of, for a screen reader: "Groups".
  readonly label: string;
  // The details of the item named by `value`.
  readonly children: ReactNode;
  readonly className?: string;
}

// The choice is either part of the address, and the rows are links, or it is
// the caller's state, and the rows are buttons.
export type MasterDetailProps = MasterDetailBase &
  (
    | { readonly href: (id: string) => string; readonly onValueChange?: undefined }
    | { readonly href?: undefined; readonly onValueChange: (id: string) => void }
  );

const ROW =
  "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=true]:bg-muted aria-[current=true]:shadow-[inset_2px_0_0_var(--foreground)]";

// A short list at the left and the details of the chosen item at the right,
// for a handful of things that each need room: groups, roles, destinations.
// Where there is no room for both, the list sits above the details.
//
// With no items there is nothing to choose from: show an Empty instead.
export function MasterDetail({
  items,
  value,
  label,
  href,
  onValueChange,
  children,
  className,
}: MasterDetailProps) {
  return (
    <div data-slot="master-detail" className={cn("@container", className)}>
      <div className="grid gap-6 @3xl:grid-cols-[260px_minmax(0,1fr)]">
        <ul aria-label={label} className="self-start overflow-hidden rounded-lg border">
          {items.map((item) => {
            const current = item.id === value ? "true" : undefined;
            const row = (
              <>
                <span className="min-w-0 truncate text-[13px] font-medium">{item.label}</span>
                {item.meta !== undefined && (
                  <span className="tabular shrink-0 text-xs text-muted-foreground">
                    {item.meta}
                  </span>
                )}
              </>
            );
            return (
              <li key={item.id} className="border-b last:border-b-0">
                {href ? (
                  <a href={href(item.id)} aria-current={current} className={ROW}>
                    {row}
                  </a>
                ) : (
                  <button
                    type="button"
                    aria-current={current}
                    onClick={() => onValueChange(item.id)}
                    className={ROW}
                  >
                    {row}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div data-slot="master-detail-detail" className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-7">
          {children}
        </div>
      </div>
    </div>
  );
}
