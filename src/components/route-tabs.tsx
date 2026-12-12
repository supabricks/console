import { useEffect, useRef } from "react";
import { cn } from "cn";
import type { RouteTab } from "./route-tab";

export interface RouteTabsProps {
  readonly tabs: readonly RouteTab[];
  // The id of the tab being shown, from resolveRouteTab.
  readonly value: string;
  // The address of a tab: (id) => `#/databases/checkout/${id}`.
  readonly href: (id: string) => string;
  // What the tabs are of, for a screen reader: "Database".
  readonly label: string;
  readonly className?: string;
}

// How much of the next tab stays in view beside the current one, in pixels.
const PEEK = 24;

// The tabs under a page header. Each tab is an address, so they are links
// in a navigation landmark, not a tab list: a tab can be opened in a new
// window, bookmarked and reached with Back, and the one being shown is
// marked as the current page.
//
// It draws the row of tabs only. The page draws the body of the tab named
// by `value`.
export function RouteTabs({ tabs, value, href, label, className }: RouteTabsProps) {
  const list = useRef<HTMLUListElement>(null);

  // With more tabs than fit, the row scrolls sideways. Keep the current tab
  // in view, with a little of its neighbour, which shows that there are more.
  // Only the row is moved, never the page.
  const shown = tabs.findIndex((tab) => tab.id === value);
  useEffect(() => {
    const row = list.current;
    const current = row?.children[shown];
    if (!row || !(current instanceof HTMLElement)) return;
    const left = current.offsetLeft;
    const right = left + current.offsetWidth;
    if (left < row.scrollLeft) row.scrollLeft = Math.max(0, left - PEEK);
    else if (right > row.scrollLeft + row.clientWidth)
      row.scrollLeft = right - row.clientWidth + PEEK;
  }, [shown]);

  return (
    <nav
      data-slot="route-tabs"
      aria-label={label}
      // The hairline is a shadow so that the current tab's line lies on it.
      className={cn("mb-6 shadow-[inset_0_-1px_0_var(--border)]", className)}
    >
      <ul ref={list} className="relative flex h-10 gap-1 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((tab) => {
          const current = tab.id === value;
          return (
            <li key={tab.id} className="flex shrink-0">
              <a
                href={href(tab.id)}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none",
                  "hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground after:opacity-0 after:transition-opacity",
                  "aria-[current=page]:text-foreground aria-[current=page]:after:opacity-100",
                  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                )}
              >
                {tab.icon}
                {tab.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
