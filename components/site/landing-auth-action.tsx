"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { Route } from "next";
import { buttonVariants } from "@/components/ui/button";
import { useLandingSession } from "@/hooks/use-landing-session";
import { cn } from "@/lib/utils";

/*
 * The landing page's actions, worded for who is looking (§8.1, decision D23). Signed out, each
 * one says it signs you in and where it leads ("Sign in to borrow"); the link goes straight to
 * that page, and proxy.ts sends you through sign-in and back. Signed in, it names the
 * destination. The server and the first paint show the signed-out wording.
 *
 * Links don't prefetch: the destinations load Clerk and Convex, which this page keeps out of
 * its first load.
 */

const LandingAccount = dynamic(() => import("@/components/site/landing-account"), {
  ssr: false,
  // The avatar's footprint, so the header doesn't shift when it arrives.
  loading: () => <span aria-hidden className="block size-9 rounded-full bg-line" />,
});

/** The hero's main button. */
export function HeroAction() {
  const signedIn = useLandingSession();
  return (
    <Link href="/tools" prefetch={false} className={buttonVariants()}>
      {signedIn ? "Browse tools" : "Sign in to borrow"}
    </Link>
  );
}

/** The header's right side: "Sign in", or "Browse tools" and the avatar menu. */
export function HeaderActions() {
  const signedIn = useLandingSession();
  if (!signedIn) {
    return (
      <Link
        href={"/sign-in" as Route}
        prefetch={false}
        className={buttonVariants({ variant: "secondary" })}
      >
        Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <Link
        href="/tools"
        prefetch={false}
        className={cn(buttonVariants({ variant: "secondary" }), "max-sm:h-10 max-sm:px-3")}
      >
        Browse tools
      </Link>
      <div className="flex size-11 items-center justify-center">
        <LandingAccount />
      </div>
    </div>
  );
}

/** The closing band's button: lending. */
export function ClosingAction({ className }: { className?: string }) {
  const signedIn = useLandingSession();
  return (
    <Link
      href="/my/listings"
      prefetch={false}
      className={cn(buttonVariants({ variant: "secondary" }), className)}
    >
      {signedIn ? "List a tool" : "Sign in to lend"}
    </Link>
  );
}

/** The action on a public tag: to that tool's page, where the request is made. */
export function TagAction({ toolId, toolName }: { toolId: string; toolName: string }) {
  const signedIn = useLandingSession();
  const label = signedIn ? "Request to borrow" : "Sign in to borrow";
  return (
    <Link
      href={`/tools/${toolId}` as Route}
      prefetch={false}
      aria-label={`${label}: ${toolName}`}
      className="inline-flex min-h-11 items-center font-bold text-shed underline decoration-shed/40 underline-offset-4 hover:decoration-shed"
    >
      {label}
    </Link>
  );
}
