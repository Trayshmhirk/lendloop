"use client";

import { WifiOff } from "lucide-react";
import { useOffline } from "@/hooks/use-connection";

/** A slim bar under the header once the connection has been down for a second. */
export function ConnectionBanner() {
  const offline = useOffline(1000);
  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-16 z-20 border-b border-status-loan-fg/20 bg-status-loan-bg text-status-loan-fg"
    >
      <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-sm font-bold sm:px-6 lg:px-8">
        <WifiOff size={16} strokeWidth={2} aria-hidden />
        You&apos;re offline. LendLoop reconnects by itself; nothing is sent until then.
      </p>
    </div>
  );
}
