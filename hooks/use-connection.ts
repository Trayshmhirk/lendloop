"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useConvexConnectionState } from "convex/react";

export const OFFLINE_MESSAGE = "You're offline. Check your connection and try again.";

function subscribeToNetwork(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Whether LendLoop has lost its connection (decision D26): the browser says it's offline (it
 * knows at once), or Convex has lost its socket (which it only notices when heartbeats stop,
 * since an open socket isn't closed by going offline). Only after `graceMs`, so a brief blip
 * doesn't flash anything.
 */
export function useOffline(graceMs = 0): boolean {
  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState();
  const browserOnline = useSyncExternalStore(
    subscribeToNetwork,
    () => navigator.onLine,
    () => true,
  );
  const disconnected = !browserOnline || (hasEverConnected && !isWebSocketConnected);
  const waited = useElapsed(disconnected && graceMs > 0, graceMs);
  return disconnected && (graceMs === 0 || waited);
}

/** True once `active` has lasted `afterMs`: a send that is taking suspiciously long. */
export function useSlow(active: boolean, afterMs = 10_000): boolean {
  return useElapsed(active, afterMs) && active;
}

/** Whether `active` has stayed true for `ms`; back to false (in cleanup) when it ends. */
function useElapsed(active: boolean, ms: number): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setElapsed(true), ms);
    return () => {
      window.clearTimeout(timer);
      setElapsed(false);
    };
  }, [active, ms]);
  return elapsed;
}
