"use client";

import Link from "next/link";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";
import { Check, SearchX, Wrench } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { ToolView } from "@/convex/tools";
import { EmptyState } from "@/components/empty-state";
import { ListErrorBoundary } from "@/components/list-error";
import { TagGridSkeleton } from "@/components/skeletons";
import { TagGrid } from "@/components/tag-grid";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupChip } from "@/components/ui/radio-group";
import { ListingFormDialog } from "@/components/tools/listing-form-dialog";
import { RequestDialog } from "@/components/tools/request-dialog";
import { ToolCard } from "@/components/tools/tool-card";
import { useLiveList } from "@/hooks/use-live-list";
import {
  BROWSE_PAGE_SIZE,
  browseArgs,
  browseSearch,
  parseBrowseFilter,
  type BrowseFilter,
} from "@/lib/browse-filter";
import { CATEGORIES, categoryBySlug } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * Browse (§8.2). The filter is read from the URL and written back with `replaceState`, so it
 * survives a refresh and can be shared, without a server round trip. The first page arrives
 * rendered from the server (`initial`); the live query takes over once it has loaded.
 */
export function BrowseBoard({ initial }: { initial: InitialPage }) {
  const filter = parseBrowseFilter(useSearchParams());

  function change(next: Partial<BrowseFilter>) {
    window.history.replaceState(null, "", `/tools${browseSearch({ ...filter, ...next })}`);
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <RadioGroup
          aria-label="Category"
          value={filter.category ?? "all"}
          onValueChange={(value) =>
            change({ category: value === "all" ? null : (value as BrowseFilter["category"]) })
          }
          className="-mx-4 flex-nowrap overflow-x-auto mask-[linear-gradient(to_right,black_calc(100%-2rem),transparent)] px-4 pb-1 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible lg:mask-none"
        >
          <RadioGroupChip value="all">All</RadioGroupChip>
          {CATEGORIES.map(({ slug, label }) => (
            <RadioGroupChip key={slug} value={slug}>
              {label}
            </RadioGroupChip>
          ))}
        </RadioGroup>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span id="show-label" className="text-sm font-bold text-ink-muted">
            Show
          </span>
          <RadioGroup
            aria-labelledby="show-label"
            value={filter.availableOnly ? "available" : "all"}
            onValueChange={(value) => change({ availableOnly: value === "available" })}
          >
            <RadioGroupChip value="available">Available only</RadioGroupChip>
            <RadioGroupChip value="all">Everything</RadioGroupChip>
          </RadioGroup>
        </div>
      </div>

      {/* The grid's heading, for the outline: page h1, this h2, each tag's h3. */}
      <h2 className="sr-only">Tools on the board</h2>
      <ListErrorBoundary what="the tools" loading={<TagGridSkeleton />}>
        <ToolGrid filter={filter} initial={initial} />
      </ListErrorBoundary>
    </div>
  );
}

type InitialPage = { args: ReturnType<typeof browseArgs>; page: ToolView[] } | null;

function ToolGrid({ filter, initial }: { filter: BrowseFilter; initial: InitialPage }) {
  const { isAuthenticated } = useConvexAuth();
  const { rows, stale, shownArgs, status, loadMore } = useLiveList(
    api.tools.listAll,
    browseArgs(filter),
    {
      initial,
      pageSize: BROWSE_PAGE_SIZE,
    },
  );
  const pendingToolIds = useQuery(api.requests.myPendingToolIds, isAuthenticated ? {} : "skip");

  if (rows === null) return <TagGridSkeleton />;
  if (rows.length === 0) {
    // While the next filter loads, the empty state on screen stays (faded), worded for the
    // filter it belongs to.
    const shown = {
      category: shownArgs.category ?? null,
      availableOnly: !!shownArgs.availableOnly,
    };
    return (
      <div
        aria-busy={stale || undefined}
        className={cn("transition-opacity duration-150", stale && "opacity-50")}
      >
        <NoTools filter={shown} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* While a new filter loads, the current tags stay, faded, instead of a blank gap. */}
      <TagGrid
        aria-busy={stale || undefined}
        className={cn("transition-opacity duration-150", stale && "opacity-50")}
      >
        {rows.map((tool) => (
          <ToolCard
            key={tool._id}
            tool={tool}
            action={<ToolAction tool={tool} requested={!!pendingToolIds?.includes(tool._id)} />}
          />
        ))}
      </TagGrid>
      {status === "CanLoadMore" || status === "LoadingMore" ? (
        <div className="flex justify-center">
          <Button variant="secondary" loading={status === "LoadingMore"} onClick={loadMore}>
            Show more tools
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The one action under a tag's perforation, and where to go next: your own listing links to
 * My listings, a tool you've asked for links to your sent requests.
 */
export function ToolAction({ tool, requested }: { tool: ToolView; requested: boolean }) {
  if (tool.isMine) {
    return (
      <Link href="/my/listings" className={footerLink}>
        Manage
      </Link>
    );
  }
  if (tool.status !== "available") return null;
  if (requested) {
    return (
      <Link href={"/requests?tab=sent" as Route} className={footerLink}>
        <Check size={16} strokeWidth={2.25} aria-hidden />
        Requested
      </Link>
    );
  }
  return <RequestDialog tool={tool} />;
}

const footerLink =
  "inline-flex min-h-11 items-center gap-1.5 font-bold text-shed underline decoration-shed/40 underline-offset-4 hover:decoration-shed";

function NoTools({ filter }: { filter: BrowseFilter }) {
  const reset = () => window.history.replaceState(null, "", "/tools");
  if (filter.category) {
    const label = categoryBySlug(filter.category).label;
    return (
      <EmptyState
        icon={SearchX}
        title={`Nothing in ${label} ${filter.availableOnly ? "is available " : ""}right now.`}
        description="Try another category or check back later."
        action={
          <Button variant="secondary" onClick={reset}>
            Show all tools
          </Button>
        }
      />
    );
  }
  if (filter.availableOnly) {
    return (
      <EmptyState
        icon={SearchX}
        title="Everything is out on loan right now."
        description="Show everything to see what's on the board, or check back later."
        action={
          <Button
            variant="secondary"
            onClick={() => window.history.replaceState(null, "", "/tools?show=all")}
          >
            Show everything
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      icon={Wrench}
      title="No tools here yet."
      description="When neighbours list tools, they'll hang here."
      action={<ListingFormDialog trigger={<Button>List a tool</Button>} />}
    />
  );
}
