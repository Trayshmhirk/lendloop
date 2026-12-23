import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clerkAppearance } from "@/lib/clerk-appearance";

/*
 * Clerk's and Convex's browser code, loaded only by the signed-in and sign-in areas. The public
 * landing page stays out of it: it checks the session on the server, so a first visit downloads
 * none of this.
 */
export function AppProviders({
  children,
  clerkUI = false,
}: {
  children: ReactNode;
  /** Load Clerk's UI bundle: only the sign-in and sign-up pages, which show Clerk's forms. */
  clerkUI?: boolean;
}) {
  return (
    <ClerkProvider appearance={clerkAppearance} telemetry={false} prefetchUI={clerkUI}>
      <ConvexClientProvider>
        <TooltipProvider>{children}</TooltipProvider>
      </ConvexClientProvider>
      <Toaster />
    </ClerkProvider>
  );
}
