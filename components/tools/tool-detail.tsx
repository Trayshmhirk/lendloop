"use client";

import Link from "next/link";
import type { Route } from "next";
import { useConvexAuth, useQuery } from "convex/react";
import { ChevronLeft } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { ToolView } from "@/convex/tools";
import { ListErrorBoundary } from "@/components/list-error";
import { PageHeader } from "@/components/site/page-header";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import { TrustedBadge } from "@/components/trusted-badge";
import { RequestDialog } from "@/components/tools/request-dialog";
import { ToolCard } from "@/components/tools/tool-card";
import { categoryBySlug } from "@/lib/categories";
import { conditionLabel } from "@/lib/conditions";

/**
 * A tool's own page (D16): the tag, plus the description that doesn't fit on it. Rendered from
 * the server's read first, then live, so a status change (borrowed, removed) shows at once.
 */
export function ToolDetail({ toolId, initial }: { toolId: string; initial: ToolView | null }) {
  return (
    <>
      <Link
        href="/tools"
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-control px-1 font-bold text-shed underline-offset-4 hover:underline"
      >
        <ChevronLeft size={18} strokeWidth={2} aria-hidden />
        All tools
      </Link>
      <ListErrorBoundary what="this tool" loading={<DetailSkeleton />}>
        <LiveDetail toolId={toolId} initial={initial} />
      </ListErrorBoundary>
    </>
  );
}

function LiveDetail({ toolId, initial }: { toolId: string; initial: ToolView | null }) {
  const { isAuthenticated } = useConvexAuth();
  const live = useQuery(api.tools.get, isAuthenticated ? { toolId } : "skip");
  const pendingToolIds = useQuery(api.requests.myPendingToolIds, isAuthenticated ? {} : "skip");
  const tool = live ?? initial;

  if (!tool) return <DetailSkeleton />;
  const requested = !!pendingToolIds?.includes(tool._id);

  return (
    <div className="mt-4">
      <PageHeader title={tool.name} description={categoryBySlug(tool.category).label} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <div className="pegboard rounded-panel p-4 sm:p-5">
          {/* The action lives beside it, as this page's one primary button. */}
          <ToolCard tool={tool} linkName={false} headingLevel={2} />
        </div>

        <section
          aria-labelledby="about-title"
          className="rounded-panel border border-line bg-surface p-5 sm:p-6"
        >
          <h2 id="about-title" className="text-h2">
            About this tool
          </h2>
          <p className="mt-2 max-w-[65ch] whitespace-pre-line">{tool.description}</p>

          <dl className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
            <dt className="text-sm font-bold text-ink-muted">Condition</dt>
            <dd>{conditionLabel(tool.condition)}</dd>
            <dt className="text-sm font-bold text-ink-muted">Lender</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {tool.isMine ? "You" : tool.lender.firstName}
              {tool.lender.isTrusted ? <TrustedBadge /> : null}
            </dd>
          </dl>

          <div className="mt-6 border-t border-line pt-5">
            <NextStep tool={tool} requested={requested} />
          </div>
        </section>
      </div>
    </div>
  );
}

function NextStep({ tool, requested }: { tool: ToolView; requested: boolean }) {
  if (tool.isMine) {
    return (
      <p className="text-ink-muted">
        This is your listing. Edit or delete it from{" "}
        <Link href="/my/listings" className="font-bold text-shed underline underline-offset-4">
          My listings
        </Link>
        .
      </p>
    );
  }
  if (tool.status === "removed") {
    return <p className="text-ink-muted">This listing has been removed from the board.</p>;
  }
  if (tool.status === "on_loan") {
    return (
      <p className="text-ink-muted">
        It&apos;s on loan right now. Check back once it&apos;s returned.
      </p>
    );
  }
  if (requested) {
    return (
      <p className="text-ink-muted">
        You&apos;ve asked to borrow this. You&apos;ll get an email when {tool.lender.firstName}{" "}
        decides; see it on{" "}
        <Link
          href={"/requests?tab=sent" as Route}
          className="font-bold text-shed underline underline-offset-4"
        >
          Requests
        </Link>
        .
      </p>
    );
  }
  return <RequestDialog tool={tool} primary />;
}

export function DetailSkeleton() {
  return (
    <LoadingFallback label="Loading tool">
      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <Skeleton className="h-64 rounded-tag" />
        <div className="space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      </div>
    </LoadingFallback>
  );
}
