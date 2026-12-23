import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { Logo } from "@/components/site/logo";
import { DesktopNav, MobileTabBar } from "@/components/site/app-nav";
import { ConnectionBanner } from "@/components/connection-banner";
import { AccountMenu } from "@/components/site/account-menu";
import { AppProviders } from "@/components/providers/app-providers";
import { UserSync } from "@/components/providers/user-sync";
import { LoadingFallback, Skeleton } from "@/components/skeletons";

// The signed-in shell (§5). The frame renders straight away; the session check streams in
// behind Suspense, which Cache Components requires for anything that reads the request.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Logo />
            <DesktopNav />
          </div>
          <AccountMenu />
        </div>
      </header>
      <ConnectionBanner />
      <main
        id="main"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-10 lg:pb-16"
      >
        <Suspense fallback={<PageFallback />}>
          <RequireSignIn>{children}</RequireSignIn>
        </Suspense>
      </main>
      <MobileTabBar />
      <UserSync />
    </AppProviders>
  );
}

async function RequireSignIn({ children }: { children: React.ReactNode }) {
  // Redirects to /sign-in, then back here, when there is no session.
  await auth.protect();
  return children;
}

function PageFallback() {
  return (
    <LoadingFallback label="Loading page">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
    </LoadingFallback>
  );
}
