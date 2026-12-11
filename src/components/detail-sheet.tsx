import { type ReactNode, useId, useRef } from "react";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/ui/sheet";
import { useOverflows } from "@/ui/use-overflows";
import { useReturnFocus } from "@/ui/use-return-focus";

// One fact of the thing shown: "Started  09:41 UTC".
export interface DetailFact {
  readonly label: string;
  readonly value: ReactNode;
}

const WIDTH = {
  md: "data-[side=right]:sm:max-w-md",
  lg: "data-[side=right]:sm:max-w-lg",
  xl: "data-[side=right]:sm:max-w-xl",
} as const;

export interface DetailSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: ReactNode;
  // Beside the title: a status.
  readonly status?: ReactNode;
  // Under the title: what the thing belongs to, or one line about it.
  readonly description?: ReactNode;
  readonly facts?: readonly DetailFact[];
  // Buttons that stay at the bottom while the body scrolls.
  readonly footer?: ReactNode;
  readonly size?: keyof typeof WIDTH;
  // Text and DetailSheetSections, below the facts.
  readonly children?: ReactNode;
}

// The details of one row of a list, in a sheet at the right. The list stays
// where it was, so closing the sheet returns to the same place, and focus
// returns to what opened it.
//
// It is opened by state: the row that was chosen. See use-last-present.ts for
// keeping its content while it closes.
export function DetailSheet({
  open,
  onOpenChange,
  title,
  status,
  description,
  facts,
  footer,
  size = "lg",
  children,
}: DetailSheetProps) {
  const returnFocus = useReturnFocus();
  const shown = facts?.filter((fact) => fact.value !== null && fact.value !== undefined);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        {...returnFocus}
        // Without a description there is nothing to describe the sheet by.
        {...(description ? {} : { "aria-describedby": undefined })}
        className={cn("gap-0 data-[side=right]:w-full", WIDTH[size])}
      >
        <SheetHeader>
          <div className="flex items-center gap-3 pr-8">
            <SheetTitle className="min-w-0 break-words">{title}</SheetTitle>
            {status}
          </div>
          {description && (
            <SheetDescription asChild>
              <div>{description}</div>
            </SheetDescription>
          )}
        </SheetHeader>
        <Body>
          {shown && shown.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2 text-[13px]">
              {shown.map((fact) => (
                <div key={fact.label} className="contents">
                  <dt className="text-muted-foreground">{fact.label}</dt>
                  <dd className="min-w-0 break-words">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {children}
        </Body>
        {footer && (
          <div
            data-slot="detail-sheet-footer"
            className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3"
          >
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// The part of the sheet that scrolls, between the title and the footer.
//
// While there is something to scroll it can be focused, so the arrow keys
// scroll it; a body that fits adds no stop to the Tab order. It is its own
// component because the sheet's content exists only while the sheet is open,
// and the measuring has to start when the content does.
function Body({ children }: { readonly children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null);
  const scrolls = useOverflows(body);
  return (
    <div
      ref={body}
      data-slot="detail-sheet-body"
      {...(scrolls ? { tabIndex: 0, role: "group", "aria-label": "Details" } : {})}
      className="min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      {/* One child, so that any change in the content changes its size, which
          is what the measuring watches. */}
      <div className="grid min-w-0 grid-cols-1 gap-6 px-4 pb-6 [&>*]:min-w-0">{children}</div>
    </div>
  );
}

export interface DetailSheetSectionProps {
  readonly title: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}

// A titled part of a detail sheet's body: "What happened", "Output".
export function DetailSheetSection({ title, className, children }: DetailSheetSectionProps) {
  const heading = useId();
  return (
    <section data-slot="detail-sheet-section" aria-labelledby={heading} className={className}>
      <h3 id={heading} className="mb-2 text-[13px] font-medium">
        {title}
      </h3>
      <div className="text-[13px]">{children}</div>
    </section>
  );
}
