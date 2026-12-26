/*
 * The Requests page's tab, kept in the URL (`?tab=sent`; Incoming is the default and stays out
 * of it). Shared by the server's first pages and the client's live lists.
 */
export type RequestsTab = "incoming" | "sent";

export function parseTab(value: string | string[] | null | undefined): RequestsTab {
  return (Array.isArray(value) ? value[0] : value) === "sent" ? "sent" : "incoming";
}

export const REQUESTS_PAGE_SIZE = 10;
