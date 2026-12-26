"use client";

import { useId, useState } from "react";
import { useQuery } from "convex/react";
import { catchError, type ErrorInfo } from "next/error";
import { ChevronDown, RotateCcw } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { formatWhen } from "@/lib/dates";
import { cn } from "@/lib/utils";

/*
 * A request's activity timeline (design system, "Activity timeline"), behind an Activity button
 * on its card. It's read only once opened, so the Requests lists cost no more than before, and
 * it stays live while open: a new email or reminder appears by itself.
 */
export function RequestActivity({ requestId }: { requestId: Id<"requests"> }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="mt-3">
      <Button
        variant="ghost"
        size="inline"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Activity
        <ChevronDown
          aria-hidden
          className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")}
        />
      </Button>
      <div id={panelId} hidden={!open}>
        {open ? (
          <ActivityErrorBoundary>
            <Timeline requestId={requestId} />
          </ActivityErrorBoundary>
        ) : null}
      </div>
    </div>
  );
}

function Timeline({ requestId }: { requestId: Id<"requests"> }) {
  const entries = useQuery(api.activity.forRequest, { requestId });

  if (entries === undefined) {
    return (
      <LoadingFallback label="Loading the activity">
        <div className="mt-2 space-y-3 border-l-2 border-line pl-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 max-w-80" />
          ))}
        </div>
      </LoadingFallback>
    );
  }

  return (
    <ol className="mt-2 space-y-3 border-l-2 border-line pl-5">
      {entries.map((entry) => (
        <li key={entry.key} className="relative">
          <span
            aria-hidden
            className={cn(
              "absolute top-1.5 -left-6.75 size-3 rounded-full border-2 border-surface",
              entry.failed ? "bg-status-overdue-fg" : "bg-line-strong",
            )}
          />
          <p className={cn(entry.failed && "font-bold text-status-overdue-fg")}>{entry.text}</p>
          <time dateTime={new Date(entry.at).toISOString()} className="text-sm text-ink-muted">
            {formatWhen(entry.at)}
          </time>
        </li>
      ))}
    </ol>
  );
}

function ActivityError(_: object, { retry }: ErrorInfo) {
  return (
    <div role="alert" className="mt-2">
      <p className="font-semibold text-ink-muted">Couldn&apos;t load the activity.</p>
      <Button
        variant="secondary"
        size="dense"
        className="mt-2"
        icon={<RotateCcw aria-hidden />}
        onClick={() => retry()}
      >
        Try again
      </Button>
    </div>
  );
}

const ActivityErrorBoundary = catchError(ActivityError);
