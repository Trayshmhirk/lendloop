"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { ConvexReactClient, useConvexAuth } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
if (!url) {
  throw new Error("Missing NEXT_PUBLIC_CONVEX_URL. Run `npx convex dev` to create it.");
}

const convex = new ConvexReactClient(url);

/*
 * Sits inside ClerkProvider so Convex can ask Clerk for the session token on every request.
 *
 * Recovering from a lost connection: Clerk's token lasts a minute, and while offline it can't
 * be refreshed. Convex then gets no token, treats the session as gone, and only asks again
 * when the Clerk session changes, so a neighbour who comes back online would stay signed out
 * of Convex until a reload. `attempt` is folded into the session id Convex watches; raising it
 * makes Convex ask Clerk for a fresh token. It goes up when the browser comes back online, and
 * when Convex reports no session although Clerk still has one.
 */
export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const useAuthWithRecovery = useCallback(
    function useAuthWithRecovery() {
      const clerk = useAuth();
      return {
        ...clerk,
        sessionId: clerk.sessionId ? `${clerk.sessionId}#${attempt}` : clerk.sessionId,
      } as ReturnType<typeof useAuth>;
    },
    [attempt],
  );

  useEffect(() => {
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [retry]);

  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuthWithRecovery}>
      <SessionWatch onLost={retry} />
      {children}
    </ConvexProviderWithClerk>
  );
}

/** Asks for a fresh token when Clerk is signed in but Convex has given up on the session. */
function SessionWatch({ onLost }: { onLost: () => void }) {
  const { isSignedIn } = useAuth();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const lost = isSignedIn === true && !isLoading && !isAuthenticated;

  useEffect(() => {
    if (!lost) return;
    // A short pause, so a token that is simply on its way isn't asked for twice.
    const timer = window.setTimeout(onLost, 3000);
    return () => window.clearTimeout(timer);
  }, [lost, onLost]);

  return null;
}
