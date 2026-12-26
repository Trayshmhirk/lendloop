"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { catchError, type ErrorInfo } from "next/error";
import { RotateCcw, SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { errorCode, errorMessage } from "@/lib/app-error";

type ListErrorProps = {
  /** What the list shows, as it reads in "Couldn't load the tools." */
  what: string;
  /** Shown while the session is being re-established (switching or signing out). */
  loading: ReactNode;
};

/*
 * The error state for a live list or panel, told apart by cause:
 * - not found: the not-found state, with a way back; retrying couldn't help;
 * - no session (an account signing out or switching drops the token for a moment, and every
 *   open query re-runs without one): the loading state, and the list comes back by itself
 *   once the session does;
 * - anything else (a dropped connection, a server fault): says what failed and offers to load
 *   that again. The raw error is never shown.
 */
function ListErrorFallback({ what, loading }: ListErrorProps, { error, retry }: ErrorInfo) {
  const code = errorCode(error);

  if (code === "NOT_FOUND") {
    return (
      <EmptyState
        icon={SearchX}
        title={errorMessage(error)}
        description="It may have been removed by its owner."
        action={
          <Link href="/tools" className={buttonVariants({ variant: "secondary" })}>
            Browse tools
          </Link>
        }
      />
    );
  }

  if (code === "UNAUTHENTICATED") {
    return (
      <>
        <RetryWhenSignedIn retry={retry} />
        {loading}
      </>
    );
  }

  return (
    <div role="alert" className="rounded-panel border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-h2">Couldn&apos;t load {what}.</h2>
      <p className="mt-1 max-w-[70ch] text-ink-muted">
        Your connection may have dropped, or LendLoop couldn&apos;t answer just now.
      </p>
      <Button
        variant="secondary"
        className="mt-5"
        icon={<RotateCcw aria-hidden />}
        onClick={() => retry()}
      >
        Load {what} again
      </Button>
    </div>
  );
}

/**
 * Retries once there is a session and an account row to go with it: after switching accounts,
 * or for a brand-new account whose row is still being created.
 */
function RetryWhenSignedIn({ retry }: { retry: () => void }) {
  const viewer = useViewer();
  useEffect(() => {
    if (viewer) retry();
  }, [viewer, retry]);
  return null;
}

export const ListErrorBoundary = catchError(ListErrorFallback);
