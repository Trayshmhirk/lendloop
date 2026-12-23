/*
 * My listings' filter, kept in the URL (`?show=available`, `?show=on_loan`); "all" stays out of
 * the URL, and anything unknown falls back to it. Shared by the server's first page and the
 * client's live list.
 */
export type MyListingsShow = "all" | "available" | "on_loan";

export function parseShow(value: string | string[] | null | undefined): MyListingsShow {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "available" || first === "on_loan" ? first : "all";
}

/** The query arguments for `tools.listMine`. */
export function mineArgs(show: MyListingsShow): { show?: "available" | "on_loan" } {
  return show === "all" ? {} : { show };
}
