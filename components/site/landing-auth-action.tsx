"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import type { Route } from "next";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/*
 * The landing page is static and loads no auth SDK, so it can't ask Clerk who is signed in.
 * Clerk keeps a non-sensitive `__client_uat` cookie on this site (the time of the last sign-in,
 * or 0 when signed out); reading it only chooses which button to show. It grants nothing: the
 * signed-in pages are protected by proxy.ts, auth.protect() and every Convex function.
 */
const CLIENT_UAT = /(?:^|;\s*)__client_uat(?:_[\w-]+)?=(\d+)/;

function hasSession() {
  const match = CLIENT_UAT.exec(document.cookie);
  return match !== null && Number(match[1]) > 0;
}

const noop = () => () => {};

// Links from this page don't prefetch: the destinations load Clerk and Convex, which this page
// keeps out of its first load.
// Typed routes only accept "/sign-in/" for an optional catch-all route, not the bare path.
const SIGN_IN = "/sign-in" as Route;

export function LandingAuthAction({
  variant,
  compact = false,
  className,
}: {
  variant: "primary" | "secondary";
  /** Short labels for the header on small screens. */
  compact?: boolean;
  className?: string;
}) {
  // Server render and first paint show the signed-out button; the check runs after hydration.
  const signedIn = useSyncExternalStore(noop, hasSession, () => false);
  const classes = cn(buttonVariants({ variant }), className);

  return signedIn ? (
    <Link href="/tools" prefetch={false} className={classes}>
      {compact ? "Open the board" : "Go to the tools"}
    </Link>
  ) : (
    <Link href={SIGN_IN} prefetch={false} className={classes}>
      {compact ? "Sign in" : "Sign in to lend or borrow"}
    </Link>
  );
}
