const MAX_PAGE_SIZE = 50;

/**
 * The server decides how much one call may read: a page holds 1 to 50 items whatever the client
 * asks for, so a request for 0 can't fail and a request for 100,000 can't pull a whole table.
 */
export function boundedPage<T extends { numItems: number }>(paginationOpts: T): T {
  const numItems = Math.min(Math.max(Math.floor(paginationOpts.numItems) || 1, 1), MAX_PAGE_SIZE);
  return { ...paginationOpts, numItems };
}
