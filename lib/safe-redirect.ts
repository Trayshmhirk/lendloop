import type { Route } from "next";

/**
 * Where to send someone after signing in, from a `redirect_url` they arrived with, but only if it
 * points at this site: a path ("/tools/abc"), or a full URL whose host is this site's. Anything
 * else (another site, "//other.site", "javascript:", nothing) gives null, so the link can't be
 * used to bounce people somewhere else.
 */
export function sameSitePath(value: string | null | undefined, host: string | null): Route | null {
  if (!value) return null;
  try {
    const base = `https://${host ?? "this.site"}`;
    const target = new URL(value, base);
    if (target.protocol !== "https:" && target.protocol !== "http:") return null;
    if (target.host !== new URL(base).host) return null;
    return `${target.pathname}${target.search}${target.hash}` as Route;
  } catch {
    return null;
  }
}
