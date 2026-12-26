"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useClerk } from "@clerk/nextjs";

/**
 * Clerk's card, taken away the moment the sign-in or sign-up has made a session. Clerk then
 * draws its first step again for a moment while it redirects, and its `isSignedIn` only turns
 * true once it has moved on, so this watches the client's sessions instead; the loader behind
 * the card shows until the next page arrives.
 */
export function HideWhenSignedIn({ children }: { children: ReactNode }) {
  const clerk = useClerk();
  const [hasSession, setHasSession] = useState(false);

  useEffect(
    () =>
      clerk.addListener(({ client }) => {
        if (client?.sessions.some((session) => session.status === "active")) setHasSession(true);
      }),
    [clerk],
  );

  return hasSession ? null : children;
}
