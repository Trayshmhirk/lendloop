"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { AccountMenu } from "@/components/site/account-menu";
import { MarkClerkWithoutUI } from "@/components/providers/clerk-ui-guard";
import { clerkAppearance } from "@/lib/clerk-appearance";

// The account menu on the landing page. Loaded on demand by HeaderActions, only for a browser
// with a LendLoop session, so a first visit and a signed-out one never download Clerk; even
// then, Clerk's UI bundle isn't loaded (see AccountMenu).
export default function LandingAccount() {
  return (
    <ClerkProvider appearance={clerkAppearance} telemetry={false} prefetchUI={false}>
      <AccountMenu />
      <MarkClerkWithoutUI />
    </ClerkProvider>
  );
}
