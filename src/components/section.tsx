import { type ReactNode, useId } from "react";
import { cn } from "cn";

export interface SectionProps {
  readonly title: ReactNode;
  // Beside the title: a chip or a count.
  readonly tag?: ReactNode;
  readonly description?: ReactNode;
  // Buttons at the right of the title.
  readonly actions?: ReactNode;
  // No padding, for a table that fills the box edge to edge. Its first and
  // last cells are then inset by 16 pixels, in line with the title.
  readonly flush?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

// A titled group of a page. The title sits on the page; only the content is
// in a box. It is a region named by its title.
export function Section({
  title,
  tag,
  description,
  actions,
  flush = false,
  className,
  children,
}: SectionProps) {
  const heading = useId();
  return (
    <section data-slot="section" aria-labelledby={heading} className={className}>
      <header className="mb-2.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 id={heading} className="text-[15px] font-semibold">
              {title}
            </h2>
            {tag}
          </div>
          {description && (
            <p className="mt-0.5 max-w-[78ch] text-[13px] text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
      <div
        data-slot="section-content"
        className={cn(
          "rounded-lg border bg-card",
          flush
            ? "overflow-hidden [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4"
            : "p-4",
        )}
      >
        {children}
      </div>
    </section>
  );
}
