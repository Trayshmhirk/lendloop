"use client";

import { useSyncExternalStore } from "react";

/*
 * Whether this browser has a LendLoop session, for the static landing page, which loads no
 * auth SDK. Clerk keeps a non-sensitive `__client_uat_<suffix>` cookie (the time of the last
 * sign-in, or 0 once signed out); only this app's cookie counts, never another app's on the
 * same host (next.config.ts). It only chooses labels and loads the avatar: the signed-in pages
 * are protected by proxy.ts, auth.protect() and every Convex function.
 */
const SUFFIX = process.env.NEXT_PUBLIC_CLERK_COOKIE_SUFFIX;
const COOKIE = SUFFIX ? new RegExp(`(?:^|;\\s*)__client_uat_${SUFFIX}=(\\d+)`) : null;

function hasSession() {
  const match = COOKIE?.exec(document.cookie);
  return !!match && Number(match[1]) > 0;
}

// Cookies send no events; look again whenever the page is shown or regains focus (coming back
// from signing in or out in another tab, or through the back button).
function subscribe(onChange: () => void) {
  const events = ["focus", "pageshow", "visibilitychange"] as const;
  events.forEach((event) => window.addEventListener(event, onChange));
  return () => events.forEach((event) => window.removeEventListener(event, onChange));
}

/** False on the server and the first paint; the real answer right after hydration. */
export function useLandingSession(): boolean {
  return useSyncExternalStore(subscribe, hasSession, () => false);
}
