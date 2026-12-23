"use client";

import { useState } from "react";
import { useConvexAuth, usePaginatedQuery } from "convex/react";
import type { PaginatedQueryArgs, PaginatedQueryItem, PaginatedQueryReference } from "convex/react";

/*
 * A live, paged list that never goes blank and never steps back in time (decision D24):
 * - it starts as soon as Convex has the session (no wait for the account row first);
 * - the page the server rendered stands in only until the first live answer; after that the
 *   list shows what it last loaded live, so it can't fall back to an older snapshot;
 * - when the arguments change (a filter), the last loaded result (rows, or an empty result)
 *   stays on screen, marked `stale`, until the new one arrives;
 * - only with nothing at all to show is `rows` null, and the caller shows its skeleton.
 * `shownArgs` says which arguments the rows on screen are for, so an empty state kept on screen
 * while a filter loads keeps its own wording.
 */
export function useLiveList<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query>,
  {
    initial,
    pageSize,
  }: {
    initial?: { args: PaginatedQueryArgs<Query>; page: PaginatedQueryItem<Query>[] } | null;
    pageSize: number;
  },
) {
  const { isAuthenticated } = useConvexAuth();
  const { results, status, loadMore } = usePaginatedQuery(query, isAuthenticated ? args : "skip", {
    initialNumItems: pageSize,
  });
  const key = JSON.stringify(args);
  const loaded = isAuthenticated && status !== "LoadingFirstPage";

  // The last live result and the arguments it was for. Updated during render (React's "adjust
  // state when a value changes" pattern); Convex memoizes `results`, so this settles at once.
  const [kept, setKept] = useState<{ key: string; rows: PaginatedQueryItem<Query>[] } | null>(null);
  if (loaded && (kept?.rows !== results || kept.key !== key)) setKept({ key, rows: results });

  const idle = () => {};
  if (loaded) {
    return {
      rows: results,
      stale: false,
      shownArgs: args,
      status,
      loadMore: () => loadMore(pageSize),
    };
  }
  if (kept) {
    const shownArgs = JSON.parse(kept.key) as PaginatedQueryArgs<Query>;
    return { rows: kept.rows, stale: kept.key !== key, shownArgs, status, loadMore: idle };
  }
  if (initial && JSON.stringify(initial.args) === key) {
    return { rows: initial.page, stale: false, shownArgs: args, status, loadMore: idle };
  }
  return { rows: null, stale: false, shownArgs: args, status, loadMore: idle };
}
