"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  optimisticallyUpdateValueInPaginatedQuery,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import { toast } from "sonner";
import type { OptimisticLocalStore } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { RequestView } from "@/convex/requests";
import { EmptyState } from "@/components/empty-state";
import { ListErrorBoundary } from "@/components/list-error";
import { LoadingFallback, Skeleton } from "@/components/skeletons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequestCard } from "@/components/requests/request-card";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { useLiveList } from "@/hooks/use-live-list";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import { errorMessage } from "@/lib/app-error";
import { parseTab, REQUESTS_PAGE_SIZE } from "@/lib/requests-tab";

/*
 * Requests: Incoming (requests on your tools) and My requests (the ones you've made), the tab
 * kept in the URL (`?tab=sent`). Approve, decline, cancel and return change the screen at once
 * through Convex optimistic updates; if the server refuses, Convex rolls the change back by
 * itself and a toast says why.
 */

export type Section = "waiting" | "on_loan" | "past";

const PAGE_SIZE = REQUESTS_PAGE_SIZE;

/** First pages the server rendered for the tab that was open, by list. */
export type InitialRequests = Partial<Record<Section | "sent", RequestView[]>>;

export function RequestsView({ initial }: { initial: InitialRequests }) {
  const tab = parseTab(useSearchParams().get("tab"));
  const { isAuthenticated } = useConvexAuth();
  const waiting = useQuery(api.requests.waitingCount, isAuthenticated ? {} : "skip");

  return (
    <Tabs
      value={tab}
      onValueChange={(value) =>
        window.history.replaceState(null, "", value === "sent" ? "/requests?tab=sent" : "/requests")
      }
    >
      <TabsList aria-label="Requests">
        <TabsTrigger value="incoming">
          Incoming
          {waiting ? <CountPill count={waiting} label="waiting for you" /> : null}
        </TabsTrigger>
        <TabsTrigger value="sent">My requests</TabsTrigger>
      </TabsList>

      {/* Both tabs stay mounted (the inactive one hidden), so their lists stay live and
          switching tabs is instant, with nothing to reload. */}
      <TabsContent value="incoming" forceMount className="space-y-10 data-[state=inactive]:hidden">
        <IncomingSection
          section="waiting"
          initial={initial.waiting}
          title="Waiting for you"
          empty="No requests waiting. We'll email you when a neighbour asks to borrow something."
        />
        <IncomingSection
          section="on_loan"
          initial={initial.on_loan}
          title="On loan"
          empty="Nothing of yours is on loan right now."
        />
        <IncomingSection
          section="past"
          initial={initial.past}
          title="Past"
          empty="Finished requests and loans show up here."
        />
      </TabsContent>

      <TabsContent value="sent" forceMount className="data-[state=inactive]:hidden">
        <h2 className="sr-only">Requests you&apos;ve sent</h2>
        <ListErrorBoundary what="your requests" loading={<RowsSkeleton />}>
          <SentList initial={initial.sent} />
        </ListErrorBoundary>
      </TabsContent>
    </Tabs>
  );
}

/** "2 waiting for you." beside the page's description, while any request needs an answer. */
export function WaitingNote() {
  const { isAuthenticated } = useConvexAuth();
  const waiting = useQuery(api.requests.waitingCount, isAuthenticated ? {} : "skip");
  if (!waiting) return null;
  return <strong className="text-shed">{waiting > 99 ? "99+" : waiting} waiting for you.</strong>;
}

export function CountPill({ count, label }: { count: number; label: string }) {
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-shed px-1.5 text-xs leading-none font-bold text-white tabular-nums">
      {count > 99 ? "99+" : count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// Incoming

function IncomingSection({
  section,
  title,
  empty,
  initial,
}: {
  section: Section;
  title: string;
  empty: string;
  initial?: RequestView[];
}) {
  const id = `section-${section}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-h2">
        {title}
      </h2>
      <ListErrorBoundary what={title.toLowerCase()} loading={<RowsSkeleton count={2} />}>
        <IncomingList section={section} empty={empty} initial={initial} />
      </ListErrorBoundary>
    </section>
  );
}

/** Rows still in this section once optimistic changes apply (they leave at once). */
function belongsIn(section: Section, request: RequestView) {
  if (section === "waiting") return request.status === "pending";
  if (section === "on_loan") return request.loan?.status === "active";
  return true;
}

function IncomingList({
  section,
  empty,
  initial,
}: {
  section: Section;
  empty: string;
  initial?: RequestView[];
}) {
  const list = useLiveList(
    api.requests.listIncoming,
    { section },
    { initial: initial && { args: { section }, page: initial }, pageSize: PAGE_SIZE },
  );
  const actions = useRequestActions();

  if (list.rows === null) return <RowsSkeleton count={2} />;
  const rows = list.rows.filter((request) => belongsIn(section, request));
  if (rows.length === 0 && list.status !== "CanLoadMore") {
    return (
      <p className="rounded-panel border border-dashed border-line-strong/60 p-4 text-ink-muted">
        {empty}
      </p>
    );
  }

  return (
    <RowList status={list.status} loadMore={list.loadMore}>
      {rows.map((request) => (
        <li key={request._id}>
          <RequestCard
            request={request}
            side="incoming"
            actions={
              section === "waiting" ? (
                <>
                  <ActionButton
                    variant="secondary"
                    label="Decline"
                    run={() => actions.decline(request)}
                  />
                  <ActionButton label="Approve" run={() => actions.approve(request)} />
                </>
              ) : section === "on_loan" && request.loan ? (
                <ActionButton
                  variant="secondary"
                  label="Mark as returned"
                  run={() => actions.markReturned(request, request.loan!._id)}
                />
              ) : null
            }
          />
        </li>
      ))}
    </RowList>
  );
}

// ---------------------------------------------------------------------------------------------
// My requests

function SentList({ initial }: { initial?: RequestView[] }) {
  const { rows, status, loadMore } = useLiveList(
    api.requests.listSent,
    {},
    { initial: initial && { args: {}, page: initial }, pageSize: PAGE_SIZE },
  );
  const actions = useRequestActions();

  if (rows === null) return <RowsSkeleton />;
  if (rows.length === 0) {
    return (
      <EmptyState
        title="You haven't borrowed anything yet."
        description="Find something on the board and ask its lender."
        action={
          <Link href="/tools" className={buttonVariants()}>
            Browse tools
          </Link>
        }
      />
    );
  }

  return (
    <RowList status={status} loadMore={loadMore}>
      {rows.map((request) => (
        <li key={request._id}>
          <RequestCard
            request={request}
            side="sent"
            actions={
              request.status === "pending" ? (
                <ActionButton
                  variant="secondary"
                  label="Cancel request"
                  run={() => actions.cancel(request)}
                />
              ) : null
            }
          />
        </li>
      ))}
    </RowList>
  );
}

// ---------------------------------------------------------------------------------------------
// Shared

function RowList({
  status,
  loadMore,
  children,
}: {
  status: "CanLoadMore" | "LoadingMore" | "Exhausted" | "LoadingFirstPage";
  loadMore: () => void;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <ul className="space-y-3">{children}</ul>
      {status === "CanLoadMore" || status === "LoadingMore" ? (
        <Button variant="secondary" loading={status === "LoadingMore"} onClick={loadMore}>
          Show more
        </Button>
      ) : null}
    </div>
  );
}

/** A button for one action: disabled while it runs, so a double click sends one call. */
function ActionButton({
  label,
  run,
  variant = "primary",
}: {
  label: string;
  run: () => Promise<void>;
  variant?: "primary" | "secondary";
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
        } finally {
          setBusy(false);
        }
      }}
    >
      {label}
    </Button>
  );
}

function RowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <LoadingFallback label="Loading requests">
      <div className="space-y-3">
        {Array.from({ length: count }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-panel" />
        ))}
      </div>
    </LoadingFallback>
  );
}

/**
 * The four answers, each with an optimistic update on the list it changes. A refusal rolls the
 * update back automatically; the toast then says why, in the server's words.
 */
function useRequestActions() {
  const offline = useOffline(1500);
  const authReady = useAuthReady();
  const setStatus =
    (status: RequestView["status"]) =>
    (store: OptimisticLocalStore, { requestId }: { requestId: Id<"requests"> }) =>
      optimisticallyUpdateValueInPaginatedQuery(
        store,
        api.requests.listIncoming,
        { section: "waiting" },
        (item) => (item._id === requestId ? { ...item, status } : item),
      );

  const approve = useMutation(api.requests.approve).withOptimisticUpdate(setStatus("approved"));
  const decline = useMutation(api.requests.decline).withOptimisticUpdate(setStatus("declined"));
  const cancel = useMutation(api.requests.cancel).withOptimisticUpdate((store, { requestId }) =>
    optimisticallyUpdateValueInPaginatedQuery(store, api.requests.listSent, {}, (item) =>
      item._id === requestId ? { ...item, status: "cancelled" as const } : item,
    ),
  );
  const markReturned = useMutation(api.loans.markReturned).withOptimisticUpdate(
    (store, { loanId }) =>
      optimisticallyUpdateValueInPaginatedQuery(
        store,
        api.requests.listIncoming,
        { section: "on_loan" },
        (item) =>
          item.loan?._id === loanId
            ? { ...item, loan: { ...item.loan, status: "returned" as const } }
            : item,
      ),
  );

  async function attempt(work: () => Promise<unknown>, success: string, action: string) {
    if (offline) {
      toast.error(OFFLINE_MESSAGE);
      return;
    }
    try {
      // A click right after the page appears waits the moment it takes the session to arrive.
      await authReady();
      await work();
      toast.success(success);
    } catch (error) {
      toast.error(errorMessage(error, action));
    }
  }

  return {
    approve: (r: RequestView) =>
      attempt(
        () => approve({ requestId: r._id }),
        `Request approved. ${r.borrower.firstName} will get an email.`,
        "approve the request",
      ),
    decline: (r: RequestView) =>
      attempt(() => decline({ requestId: r._id }), "Request declined", "decline the request"),
    cancel: (r: RequestView) =>
      attempt(() => cancel({ requestId: r._id }), "Request cancelled", "cancel your request"),
    markReturned: (_r: RequestView, loanId: Id<"loans">) =>
      attempt(() => markReturned({ loanId }), "Marked as returned", "mark it as returned"),
  };
}
