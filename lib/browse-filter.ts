import { CATEGORY_SLUGS, type CategorySlug } from "@/convex/lib/validators";

/*
 * Browse's filter lives in the URL (§7): `?category=garden` and `?show=all`. The defaults stay
 * out of the URL, and anything unknown (an old link, a typo) falls back to them instead of
 * failing.
 */

export type BrowseFilter = { category: CategorySlug | null; availableOnly: boolean };

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

function first(params: Params, key: string): string | undefined {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
}

export function parseBrowseFilter(params: Params): BrowseFilter {
  const category = first(params, "category");
  return {
    category: (CATEGORY_SLUGS as readonly string[]).includes(category ?? "")
      ? (category as CategorySlug)
      : null,
    availableOnly: first(params, "show") !== "all",
  };
}

export function browseSearch({ category, availableOnly }: BrowseFilter): string {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (!availableOnly) params.set("show", "all");
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** The query arguments for `tools.listAll`. */
export function browseArgs({ category, availableOnly }: BrowseFilter) {
  return { ...(category ? { category } : {}), availableOnly };
}

export const BROWSE_PAGE_SIZE = 24;
