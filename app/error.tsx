"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

// Design system §8.6: say what failed and offer a retry; never a blank screen. The error itself
// is not shown, since it can contain internal detail.
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
      <div role="alert" className="rounded-panel border border-line bg-surface p-6 sm:p-8">
        <h1 className="text-h2">This page couldn&apos;t load.</h1>
        <p className="mt-1 max-w-[70ch] text-ink-muted">
          Something went wrong on our side or with your connection. Try again in a moment.
        </p>
        <Button
          variant="secondary"
          className="mt-5"
          icon={<RotateCcw aria-hidden />}
          onClick={reset}
        >
          Try again
        </Button>
      </div>
    </main>
  );
}
