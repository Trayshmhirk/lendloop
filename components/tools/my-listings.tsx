"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { MoreHorizontal, Pencil, Tag, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { MyToolView } from "@/convex/tools";
import { EmptyState } from "@/components/empty-state";
import { ListErrorBoundary } from "@/components/list-error";
import { TagGridSkeleton } from "@/components/skeletons";
import { TagGrid } from "@/components/tag-grid";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupChip } from "@/components/ui/radio-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DeleteListingDialog } from "@/components/tools/delete-listing-dialog";
import { ListingFormDialog } from "@/components/tools/listing-form-dialog";
import { ToolCard } from "@/components/tools/tool-card";
import { useLiveList } from "@/hooks/use-live-list";
import { BROWSE_PAGE_SIZE } from "@/lib/browse-filter";
import { formatDay } from "@/lib/dates";
import { mineArgs, parseShow, type MyListingsShow } from "@/lib/listing-filter";
import { cn } from "@/lib/utils";

type Show = MyListingsShow;
type InitialPage = { args: ReturnType<typeof mineArgs>; page: MyToolView[] } | null;

const SHOW_OPTIONS: { value: Show; label: string }[] = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "on_loan", label: "On loan" },
];

/**
 * My listings (§8.3): your tools, who has each one on loan, and Edit or Delete. The filter
 * lives in the URL (`?show=on_loan`) like Browse's, changed without a reload.
 */
export function MyListings({ initial }: { initial: InitialPage }) {
  const show = parseShow(useSearchParams().get("show"));
  return (
    <div className="space-y-5">
      <RadioGroup
        aria-label="Show"
        value={show}
        onValueChange={(value) =>
          window.history.replaceState(
            null,
            "",
            value === "all" ? "/my/listings" : `/my/listings?show=${value}`,
          )
        }
      >
        {SHOW_OPTIONS.map(({ value, label }) => (
          <RadioGroupChip key={value} value={value}>
            {label}
          </RadioGroupChip>
        ))}
      </RadioGroup>
      <h2 className="sr-only">Your tools</h2>
      <ListErrorBoundary what="your listings" loading={<TagGridSkeleton count={4} />}>
        <MyToolGrid show={show} initial={initial} />
      </ListErrorBoundary>
    </div>
  );
}

function MyToolGrid({ show, initial }: { show: Show; initial: InitialPage }) {
  const { rows, stale, shownArgs, status, loadMore } = useLiveList(
    api.tools.listMine,
    mineArgs(show),
    {
      initial,
      pageSize: BROWSE_PAGE_SIZE,
    },
  );

  if (rows === null) return <TagGridSkeleton count={4} />;
  if (rows.length === 0) {
    // While the next filter loads, the empty state on screen stays (faded), worded for the
    // filter it belongs to.
    return (
      <div
        aria-busy={stale || undefined}
        className={cn("transition-opacity duration-150", stale && "opacity-50")}
      >
        <NoListings show={shownArgs.show ?? "all"} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <TagGrid
        aria-busy={stale || undefined}
        className={cn("transition-opacity duration-150", stale && "opacity-50")}
      >
        {rows.map((tool) => (
          <MyToolCard key={tool._id} tool={tool} />
        ))}
      </TagGrid>
      {status === "CanLoadMore" || status === "LoadingMore" ? (
        <div className="flex justify-center">
          <Button variant="secondary" loading={status === "LoadingMore"} onClick={loadMore}>
            Show more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const ON_LOAN_REASON = "You can edit this after it's returned.";

function MyToolCard({ tool }: { tool: MyToolView }) {
  const [deleting, setDeleting] = useState(false);
  const onLoan = tool.status === "on_loan";

  return (
    <>
      <ToolCard
        tool={tool}
        status={tool.loan?.overdue ? "overdue" : tool.status}
        details={
          tool.loan ? (
            <p className={tool.loan.overdue ? "font-bold text-status-overdue-fg" : undefined}>
              {tool.loan.overdue
                ? `With ${tool.loan.borrowerFirstName}, due back ${formatDay(tool.loan.dueDate)}`
                : `With ${tool.loan.borrowerFirstName} until ${formatDay(tool.loan.dueDate)}`}
            </p>
          ) : (
            <p>Ready to lend</p>
          )
        }
        action={
          <div className="flex items-center gap-1">
            {onLoan ? (
              <DisabledWithReason label="Edit" icon={<Pencil aria-hidden />} />
            ) : (
              <ListingFormDialog
                tool={tool}
                trigger={
                  <Button variant="secondary" size="dense" icon={<Pencil aria-hidden />}>
                    Edit
                  </Button>
                }
              />
            )}
            {onLoan ? (
              <DisabledWithReason
                label={`More actions for ${tool.name}`}
                icon={<MoreHorizontal aria-hidden />}
                iconOnly
              />
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon" className="size-10">
                    <MoreHorizontal aria-hidden />
                    <span className="sr-only">More actions for {tool.name}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem variant="danger" onSelect={() => setDeleting(true)}>
                    <Trash2 size={18} strokeWidth={1.75} aria-hidden />
                    Delete listing
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        }
      />
      <DeleteListingDialog tool={tool} open={deleting} onOpenChange={setDeleting} />
    </>
  );
}

/**
 * A disabled control that still explains itself (§8.3). Disabled buttons can't take focus, so
 * the tooltip hangs on a focusable wrapper and the reason is also in its accessible name.
 */
function DisabledWithReason({
  label,
  icon,
  iconOnly = false,
}: {
  label: string;
  icon: React.ReactNode;
  iconOnly?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={`${label}. ${ON_LOAN_REASON}`}
          className="inline-flex rounded-control"
        >
          <Button
            variant="secondary"
            size={iconOnly ? "icon" : "dense"}
            className={iconOnly ? "size-10" : undefined}
            icon={iconOnly ? undefined : icon}
            disabled
            aria-hidden
            tabIndex={-1}
          >
            {iconOnly ? icon : label}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{ON_LOAN_REASON}</TooltipContent>
    </Tooltip>
  );
}

function NoListings({ show }: { show: Show }) {
  if (show === "on_loan") {
    return (
      <EmptyState
        icon={Tag}
        title="Nothing of yours is on loan right now."
        description="When you approve a request, the tool shows up here until it's returned."
      />
    );
  }
  if (show === "available") {
    return (
      <EmptyState
        icon={Tag}
        title="Everything you've listed is out on loan."
        description="Tools come back here once you mark them as returned."
      />
    );
  }
  return (
    <EmptyState
      icon={Tag}
      title="You haven't listed anything yet."
      description="Lend a tool you don't use every day."
      action={<ListingFormDialog trigger={<Button>List a tool</Button>} />}
    />
  );
}
