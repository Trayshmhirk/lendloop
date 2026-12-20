import type { ReactNode } from "react";
import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { Toaster } from "@/components/ui/toaster";

/*
 * Clerk's and Convex's browser code, loaded only by the signed-in and sign-in areas. The public
 * landing page stays out of it: it checks the session on the server, so a first visit downloads
 * none of this.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        theme: shadcn,
        // Clerk fills inputs with shadcn's --input, which our tokens use as the input border
        // colour; keep fields white with a visible border instead, as in the design system.
        variables: {
          colorInput: "var(--color-surface)",
          colorInputForeground: "var(--color-ink)",
          colorBorder: "var(--color-line-strong)",
        },
      }}
    >
      <ConvexClientProvider>{children}</ConvexClientProvider>
      <Toaster />
    </ClerkProvider>
  );
}
