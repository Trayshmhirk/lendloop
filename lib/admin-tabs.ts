/*
 * The admin page's tab and filter, kept in the URL (`?tab=loans&show=overdue`). Each tab has its
 * own filter values and default; anything unknown falls back to the defaults. Shared by the
 * server's first page and the client's live lists.
 */

export const ADMIN_TABS = ["listings", "loans", "lenders"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

export type ListingsShow = "all" | "listed" | "removed";
export type LoansShow = "all" | "active" | "overdue" | "returned";

type Param = string | string[] | null | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value) ?? undefined;

export function parseAdminTab(value: Param): AdminTab {
  const tab = first(value);
  return (ADMIN_TABS as readonly string[]).includes(tab ?? "") ? (tab as AdminTab) : "listings";
}

// Each table opens on everything; the filters narrow it down.
export function parseListingsShow(value: Param): ListingsShow {
  const show = first(value);
  return show === "listed" || show === "removed" ? show : "all";
}

export function parseLoansShow(value: Param): LoansShow {
  const show = first(value);
  return show === "active" || show === "overdue" || show === "returned" ? show : "all";
}

/** The address for a tab and filter, leaving defaults out. */
export function adminHref(tab: AdminTab, show?: string): string {
  const params = new URLSearchParams();
  if (tab !== "listings") params.set("tab", tab);
  if (show && show !== "all") params.set("show", show);
  const search = params.toString();
  return search ? `/admin?${search}` : "/admin";
}

export const ADMIN_PAGE_SIZE = 20;
