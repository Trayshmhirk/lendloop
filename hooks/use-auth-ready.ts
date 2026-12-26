"use client";

import { useCallback, useEffect, useRef } from "react";
import { useConvexAuth } from "convex/react";

/**
 * Waits for Convex to hold the visitor's session before a write. A signed-in page is rendered on
 * the server with its data, so its buttons work at once, but the browser's Convex client gets
 * the token a moment later; a click in that moment would be refused as signed out. The returned
 * function resolves as soon as the token is there (at once, usually), or after `timeoutMs`, when
 * the write goes ahead and any refusal is shown as usual.
 */
export function useAuthReady(timeoutMs = 10_000) {
  const { isAuthenticated } = useConvexAuth();
  const ready = useRef(isAuthenticated);
  const waiting = useRef<Array<() => void>>([]);

  useEffect(() => {
    ready.current = isAuthenticated;
    if (isAuthenticated) waiting.current.splice(0).forEach((resolve) => resolve());
  }, [isAuthenticated]);

  return useCallback(
    () =>
      ready.current
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, timeoutMs);
            waiting.current.push(() => {
              clearTimeout(timer);
              resolve();
            });
          }),
    [timeoutMs],
  );
}
