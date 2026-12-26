"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

/**
 * The signed-in neighbour, once Convex has their session and their account row exists (null
 * until then). Lists don't wait for it (they start with the session, useLiveList); the nav
 * uses it for the admin item, and error states use it to retry once the account is ready.
 */
export function useViewer() {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  return isAuthenticated ? (me ?? null) : null;
}
