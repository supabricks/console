import type { ReactNode } from "react";

// One tab of a page that has tabs. A page exports its list once, and the
// page, the sidebar and the command palette all read the same one.
export interface RouteTab {
  // The segment of the address: "branches" in /databases/checkout/branches.
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode;
}

export interface ResolvedRouteTab {
  // The tab to show.
  readonly id: string;
  // The address named a tab that does not exist. The caller replaces the
  // address with the tab's own, so that what is shown and the address agree.
  readonly redirect: boolean;
}

// Which tab an address means.
//
// No segment is the first tab: /databases/checkout shows the overview. A
// segment that names no tab is the first tab too, with `redirect` set. A page
// never shows an empty body for a mistyped or outdated address.
export function resolveRouteTab(
  tabs: readonly RouteTab[],
  segment: string | undefined,
): ResolvedRouteTab {
  const first = tabs[0];
  if (first === undefined) throw new Error("a page with tabs needs at least one tab");
  if (segment === undefined || segment === "") return { id: first.id, redirect: false };
  if (tabs.some((tab) => tab.id === segment)) return { id: segment, redirect: false };
  return { id: first.id, redirect: true };
}
