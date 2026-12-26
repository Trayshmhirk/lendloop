import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { MarkClerkWithoutUI, ReloadIfClerkWithoutUI } from "@/components/providers/clerk-ui-guard";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clerkAppearance } from "@/lib/clerk-appearance";

/*
 * Clerk's and Convex's browser code, loaded only by the signed-in and sign-in areas. The public
 * landing page stays out of it: it checks the session on the server, so a first visit downloads
 * none of this.
 *
 * Only the sign-in and sign-up pages (`clerkUI`) load Clerk's UI, from Clerk's servers (minified,
 * and cached by the browser after the first visit). Everywhere else Clerk runs without it
 * (`prefetchUI={false}`, which Clerk documents for custom UIs like our account menu).
 */
export function AppProviders({
  children,
  clerkUI = false,
}: {
  children: ReactNode;
  clerkUI?: boolean;
}) {
  return (
    <ClerkProvider appearance={clerkAppearance} telemetry={false} prefetchUI={clerkUI}>
      <ConvexClientProvider>
        <TooltipProvider>{children}</TooltipProvider>
      </ConvexClientProvider>
      <Toaster />
      {clerkUI ? <ReloadIfClerkWithoutUI /> : <MarkClerkWithoutUI />}
    </ClerkProvider>
  );
}
