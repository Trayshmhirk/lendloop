"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import { optimisticallyUpdateValueInPaginatedQuery, useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { AlertTriangle, Check, Hourglass, RotateCcw, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { AdminToolView } from "@/convex/tools";
import type { NeighbourView } from "@/convex/users";
import { AdminDataTable, adminColumns } from "@/components/admin/data-table";
import {
  AdminReturnDialog,
  RemoveListingDialog,
  RetryNotificationDialog,
} from "@/components/admin/admin-dialogs";
import { DateBadge } from "@/components/date-badge";
import { EmptyState } from "@/components/empty-state";
import { ListErrorBoundary } from "@/components/list-error";
import { StatusBadge } from "@/components/status-badge";
import { TrustedBadge } from "@/components/trusted-badge";
import { RadioGroup, RadioGroupChip } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthReady } from "@/hooks/use-auth-ready";
import { useLiveList } from "@/hooks/use-live-list";
import { OFFLINE_MESSAGE, useOffline } from "@/hooks/use-connection";
import {
  ADMIN_PAGE_SIZE,
  adminHref,
  parseAdminTab,
  parseAutomationsShow,
  parseFailedOnly,
  parseListingsShow,
  parseLoansShow,
  type AdminTab,
  type ListingsShow,
  type LoansShow,
} from "@/lib/admin-tabs";
import { errorMessage } from "@/lib/app-error";
import { categoryBySlug } from "@/lib/categories";
import { formatDay, formatExact, formatMoment, formatWhen } from "@/lib/dates";
import { cn } from "@/lib/utils";

/*
 * The admin page: Listings, Loans, Lenders and Automations tabs, each with its own filter, all in
 * the URL.
 * Every tab stays mounted, so switching is instant and its rows stay live. Convex checks the
 * admin role on every call; this page only lays the answers out.
 */

export type AdminLoanView = FunctionReturnType<typeof api.loans.listAll>["page"][number];

export type AdminNotificationView = FunctionReturnType<
  typeof api.automations.adminNotifications
>["page"][number];
export type AdminReminderView = FunctionReturnType<
  typeof api.automations.adminReminders
>["page"][number];

export type InitialAdmin = {
  listings?: AdminToolView[];
  loans?: AdminLoanView[];
  lenders?: NeighbourView[];
  notifications?: AdminNotificationView[];
  reminders?: AdminReminderView[];
};

function replaceUrl(href: string) {
  window.history.replaceState(null, "", href);
}

export function AdminView({ initial }: { initial: InitialAdmin }) {
  const params = useSearchParams();
  const tab = parseAdminTab(params.get("tab"));
  const show = params.get("show");
  const failed = params.get("failed");

  return (
    <Tabs value={tab} onValueChange={(value) => replaceUrl(adminHref(value as AdminTab))}>
      <TabsList aria-label="Admin">
        <TabsTrigger value="listings">Listings</TabsTrigger>
        <TabsTrigger value="loans">Loans</TabsTrigger>
        <TabsTrigger value="lenders">Lenders</TabsTrigger>
        <TabsTrigger value="automations">Automations</TabsTrigger>
      </TabsList>

      <TabsContent value="listings" forceMount className="data-[state=inactive]:hidden">
        <ListingsPanel show={tab === "listings" ? show : null} initial={initial.listings} />
      </TabsContent>
      <TabsContent value="loans" forceMount className="data-[state=inactive]:hidden">
        <LoansPanel show={tab === "loans" ? show : null} initial={initial.loans} />
      </TabsContent>
      <TabsContent value="lenders" forceMount className="data-[state=inactive]:hidden">
        <ListErrorBoundary what="the neighbours" loading={null}>
          <LendersPanel initial={initial.lenders} />
        </ListErrorBoundary>
      </TabsContent>
      <TabsContent value="automations" forceMount className="data-[state=inactive]:hidden">
        <AutomationsPanel
          show={tab === "automations" ? show : null}
          failed={tab === "automations" ? failed : null}
          initial={initial}
        />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------------------------------------
// Listings

const tool = adminColumns<AdminToolView>();

const listedColumns = [
  tool.accessor("name", {
    header: "Tool",
    meta: { primary: true },
    cell: ({ row }) => (
      <Link
        href={`/tools/${row.original._id}` as Route}
        className="font-bold underline decoration-line-strong/50 underline-offset-4 hover:text-shed hover:decoration-shed"
      >
        {row.original.name}
      </Link>
    ),
  }),
  tool.accessor("category", {
    header: "Category",
    meta: { label: "Category" },
    cell: ({ getValue }) => categoryBySlug(getValue()).label,
  }),
  tool.accessor((row) => row.lender.firstName, {
    id: "lender",
    header: "Lender",
    meta: { label: "Lender" },
    cell: ({ row }) => (
      <span className="inline-flex flex-wrap items-center gap-2">
        {row.original.lender.firstName}
        {row.original.lender.isTrusted ? <TrustedBadge /> : null}
      </span>
    ),
  }),
  tool.accessor("status", {
    header: "Status",
    meta: { label: "Status" },
    cell: ({ getValue }) => <StatusBadge status={getValue()} />,
  }),
  tool.accessor("createdAt", {
    header: "Listed",
    meta: { label: "Listed" },
    cell: ({ getValue }) => formatMoment(getValue()),
  }),
  tool.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { align: "end" },
    cell: ({ row }) =>
      row.original.removal ? (
        <span className="text-sm text-ink-muted">
          Removed by {row.original.removal.byFirstName}, {formatMoment(row.original.removal.at)}
        </span>
      ) : (
        <RemoveListingDialog tool={row.original} />
      ),
  }),
];

const removedColumns = [
  tool.accessor("name", { header: "Tool", meta: { primary: true } }),
  tool.accessor((row) => row.lender.firstName, {
    id: "lender",
    header: "Lender",
    meta: { label: "Lender" },
  }),
  tool.accessor((row) => row.removal?.at ?? 0, {
    id: "removed",
    header: "Removed",
    meta: { label: "Removed" },
    cell: ({ row }) =>
      row.original.removal
        ? `By ${row.original.removal.byFirstName}, ${formatMoment(row.original.removal.at)}`
        : null,
  }),
  tool.accessor((row) => row.removal?.reason ?? "", {
    id: "reason",
    header: "Reason",
    meta: { label: "Reason" },
    cell: ({ getValue }) => <span className="text-ink-muted">{getValue()}</span>,
  }),
];

function ListingsPanel({
  show: rawShow,
  initial,
}: {
  show: string | null;
  initial?: AdminToolView[];
}) {
  const show = parseListingsShow(rawShow);
  return (
    <div className="space-y-4 pt-6">
      <FilterChips
        label="Show"
        value={show}
        options={[
          ["all", "All"],
          ["listed", "Listed"],
          ["removed", "Removed"],
        ]}
        onChange={(value) => replaceUrl(adminHref("listings", value))}
      />
      <ListErrorBoundary what="the listings" loading={null}>
        <ListingsTable show={show} initial={initial} />
      </ListErrorBoundary>
    </div>
  );
}

function ListingsTable({ show, initial }: { show: ListingsShow; initial?: AdminToolView[] }) {
  const list = useLiveList(
    api.tools.adminList,
    { show },
    { initial: initial && { args: { show }, page: initial }, pageSize: ADMIN_PAGE_SIZE },
  );
  return (
    <AdminDataTable
      caption={
        show === "removed"
          ? "Removed listings"
          : show === "listed"
            ? "Listed tools"
            : "All listings"
      }
      resetKey={show}
      columns={show === "removed" ? removedColumns : listedColumns}
      rows={list.rows}
      stale={list.stale}
      canLoadMore={list.status === "CanLoadMore"}
      loadingMore={list.status === "LoadingMore"}
      loadMore={list.loadMore}
      empty={
        <EmptyState
          title={show === "removed" ? "No listings have been removed." : "Nothing is listed yet."}
          description={
            show === "removed"
              ? "Listings you or their owners remove show up here, with the reason."
              : "Tools appear here as soon as neighbours list them."
          }
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Loans

const loan = adminColumns<AdminLoanView>();

const loanColumns = [
  loan.accessor((row) => row.tool.name, { id: "tool", header: "Tool", meta: { primary: true } }),
  loan.accessor((row) => row.borrower.firstName, {
    id: "borrower",
    header: "Borrower",
    meta: { label: "Borrower" },
  }),
  loan.accessor((row) => row.lender.firstName, {
    id: "lender",
    header: "Lender",
    meta: { label: "Lender" },
  }),
  loan.accessor("startDate", {
    header: "Dates",
    meta: { label: "Dates" },
    cell: ({ row }) => (
      <DateBadge startDate={row.original.startDate} endDate={row.original.dueDate} />
    ),
  }),
  loan.accessor("status", {
    header: "Status",
    meta: { label: "Status" },
    cell: ({ row }) => (
      <StatusBadge
        status={
          row.original.status === "returned"
            ? "returned"
            : row.original.overdue
              ? "overdue"
              : "on_loan"
        }
      />
    ),
  }),
  loan.accessor("dueDate", {
    header: "Due back",
    meta: { label: "Due back" },
    cell: ({ row }) =>
      row.original.returnedAt ? (
        `Returned ${formatMoment(row.original.returnedAt)}`
      ) : (
        <span className={row.original.overdue ? "font-bold text-status-overdue-fg" : undefined}>
          {formatDay(row.original.dueDate)}
        </span>
      ),
  }),
  loan.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { align: "end" },
    cell: ({ row }) =>
      row.original.status === "active" ? <AdminReturnDialog loan={row.original} /> : null,
  }),
];

const LOAN_EMPTY = {
  all: ["No loans yet.", "Loans show up here once a lender approves a request."],
  active: [
    "No tools are on loan right now.",
    "Loans show up here once a lender approves a request.",
  ],
  overdue: ["No loans are overdue.", "A loan shows up here the day after it was due back."],
  returned: ["No loans have been returned yet.", "Finished loans show up here."],
} as const;

function LoansPanel({
  show: rawShow,
  initial,
}: {
  show: string | null;
  initial?: AdminLoanView[];
}) {
  const show = parseLoansShow(rawShow);
  return (
    <div className="space-y-4 pt-6">
      <FilterChips
        label="Show"
        value={show}
        options={[
          ["all", "All"],
          ["active", "Active"],
          ["overdue", "Overdue"],
          ["returned", "Returned"],
        ]}
        onChange={(value) => replaceUrl(adminHref("loans", value))}
      />
      <ListErrorBoundary what="the loans" loading={null}>
        <LoansTable show={show} initial={initial} />
      </ListErrorBoundary>
    </div>
  );
}

function LoansTable({ show, initial }: { show: LoansShow; initial?: AdminLoanView[] }) {
  const list = useLiveList(
    api.loans.listAll,
    { filter: show },
    { initial: initial && { args: { filter: show }, page: initial }, pageSize: ADMIN_PAGE_SIZE },
  );
  const [title, description] = LOAN_EMPTY[show];
  return (
    <AdminDataTable
      caption={show === "all" ? "All loans" : `${show[0].toUpperCase()}${show.slice(1)} loans`}
      columns={loanColumns}
      resetKey={show}
      rows={list.rows}
      stale={list.stale}
      canLoadMore={list.status === "CanLoadMore"}
      loadingMore={list.status === "LoadingMore"}
      loadMore={list.loadMore}
      empty={<EmptyState title={title} description={description} />}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Lenders

const neighbour = adminColumns<NeighbourView>();
const count = (n: number) => (n > 99 ? "99+" : String(n));

const lenderColumns = [
  neighbour.accessor("firstName", {
    header: "Name",
    meta: { primary: true },
    cell: ({ row }) => (
      <span className="inline-flex flex-wrap items-center gap-2 font-bold">
        {row.original.firstName}
        {row.original.isAdmin ? (
          <span className="inline-flex h-6 items-center rounded-full bg-status-pending-bg px-2.5 text-sm text-status-pending-fg">
            Admin
          </span>
        ) : null}
      </span>
    ),
  }),
  neighbour.accessor("toolsListed", {
    header: "Tools listed",
    meta: { label: "Tools listed", align: "end" },
    cell: ({ getValue }) => count(getValue()),
  }),
  neighbour.accessor("loansCompleted", {
    header: "Loans completed",
    meta: { label: "Loans completed", align: "end" },
    cell: ({ getValue }) => count(getValue()),
  }),
  neighbour.accessor("joinedAt", {
    header: "Joined",
    meta: { label: "Joined" },
    cell: ({ getValue }) => formatMoment(getValue()),
  }),
  neighbour.display({
    id: "trusted",
    header: "Trusted lender",
    meta: { label: "Trusted lender" },
    cell: ({ row }) => <TrustedSwitch neighbour={row.original} />,
  }),
];

function LendersPanel({ initial }: { initial?: NeighbourView[] }) {
  const list = useLiveList(
    api.users.list,
    {},
    { initial: initial && { args: {}, page: initial }, pageSize: ADMIN_PAGE_SIZE },
  );
  return (
    <div className="pt-6">
      <AdminDataTable
        caption="Neighbours"
        columns={lenderColumns}
        rows={list.rows}
        stale={list.stale}
        canLoadMore={list.status === "CanLoadMore"}
        loadingMore={list.status === "LoadingMore"}
        loadMore={list.loadMore}
        empty={
          <EmptyState
            title="No neighbours have joined yet."
            description="People appear here after their first sign-in."
          />
        }
      />
    </div>
  );
}

/**
 * The trusted lender switch: it changes at once, and Convex rolls it back if the change is
 * refused. Who last changed it, and when, shows underneath.
 */
function TrustedSwitch({ neighbour }: { neighbour: NeighbourView }) {
  const offline = useOffline(1500);
  const authReady = useAuthReady();
  const [busy, setBusy] = useState(false);
  const setTrusted = useMutation(api.users.setTrusted).withOptimisticUpdate(
    (store, { userId, trusted }) =>
      optimisticallyUpdateValueInPaginatedQuery(store, api.users.list, {}, (item) =>
        item._id === userId ? { ...item, isTrustedLender: trusted } : item,
      ),
  );
  const id = `trusted-${neighbour._id}`;

  async function onChange(trusted: boolean) {
    if (offline) {
      toast.error(OFFLINE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      await authReady();
      await setTrusted({ userId: neighbour._id, trusted });
      toast.success(
        trusted
          ? `${neighbour.firstName} is now a trusted lender`
          : `${neighbour.firstName} is no longer a trusted lender`,
      );
    } catch (error) {
      toast.error(errorMessage(error, "change their trusted badge"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2.5">
        <Switch
          id={id}
          checked={neighbour.isTrustedLender}
          disabled={busy}
          onCheckedChange={onChange}
          aria-describedby={neighbour.trust ? `${id}-by` : undefined}
        />
        <label htmlFor={id} className="text-sm font-bold">
          {neighbour.isTrustedLender ? "Trusted" : "Not trusted"}
          <span className="sr-only"> lender: {neighbour.firstName}</span>
        </label>
      </div>
      {neighbour.trust ? (
        <p id={`${id}-by`} className="text-xs text-ink-muted">
          Changed by {neighbour.trust.byFirstName}, {formatMoment(neighbour.trust.at)}
        </p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Automations: the outbox and the reminders n8n reported back. This tab alone may say "outbox"
// and "attempt": it's where an admin checks the reliability work.

type Delivery = AdminNotificationView["state"] | AdminReminderView["status"];

// Every state has a colour, an icon and a word, like the status badges.
const DELIVERY: Record<Delivery, { label: string; icon: LucideIcon; className: string }> = {
  delivered: {
    label: "Delivered",
    icon: Check,
    className: "bg-status-available-bg text-status-available-fg",
  },
  sent: {
    label: "Sent",
    icon: Check,
    className: "bg-status-available-bg text-status-available-fg",
  },
  waiting: {
    label: "Waiting",
    icon: Hourglass,
    className: "bg-status-neutral-bg text-status-neutral-fg",
  },
  retrying: {
    label: "Retrying",
    icon: RotateCcw,
    className: "bg-status-pending-bg text-status-pending-fg",
  },
  failed: {
    label: "Failed",
    icon: AlertTriangle,
    className: "bg-status-overdue-bg text-status-overdue-fg",
  },
};

function DeliveryBadge({ state }: { state: Delivery }) {
  const { label, icon: Icon, className } = DELIVERY[state];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-sm leading-none font-bold",
        className,
      )}
    >
      <Icon size={14} strokeWidth={2} aria-hidden />
      {label}
    </span>
  );
}

function Moment({ at }: { at: number }) {
  return <time dateTime={new Date(at).toISOString()}>{formatWhen(at)}</time>;
}

const MAX_ATTEMPTS = 5;
const notification = adminColumns<AdminNotificationView>();

const notificationColumns = [
  notification.accessor("event", { header: "Event", meta: { primary: true } }),
  notification.accessor("toolName", { header: "Tool", meta: { label: "Tool" } }),
  notification.accessor("recipientFirstName", { header: "To", meta: { label: "To" } }),
  notification.accessor("state", {
    header: "Status",
    meta: { label: "Status" },
    cell: ({ getValue }) => <DeliveryBadge state={getValue()} />,
  }),
  notification.accessor("attempts", {
    header: "Attempts",
    meta: { label: "Attempts", align: "end" },
    cell: ({ getValue }) => `${getValue()} of ${MAX_ATTEMPTS}`,
  }),
  notification.accessor("lastError", {
    header: "Last error",
    meta: { label: "Last error" },
    cell: ({ getValue }) => <span className="text-ink-muted">{getValue() ?? "None"}</span>,
  }),
  notification.accessor("createdAt", {
    header: "Queued",
    meta: { label: "Queued" },
    cell: ({ getValue }) => <Moment at={getValue()} />,
  }),
  notification.display({
    id: "outcome",
    header: "Delivered or next try",
    meta: { label: "Delivered or next try" },
    cell: ({ row }) => {
      const { deliveredAt, nextAttemptAt, state } = row.original;
      if (deliveredAt) return <Moment at={deliveredAt} />;
      if (state === "retrying" && nextAttemptAt) return `Next try ${formatExact(nextAttemptAt)}`;
      if (state === "waiting") return "Waiting for n8n";
      return state === "failed" ? "Gave up" : "Delivered";
    },
  }),
  notification.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { align: "end" },
    cell: ({ row }) =>
      row.original.state === "failed" ? (
        <RetryNotificationDialog notification={row.original} />
      ) : null,
  }),
];

const reminder = adminColumns<AdminReminderView>();

const reminderColumns = [
  reminder.accessor("toolName", { header: "Tool", meta: { primary: true } }),
  reminder.accessor("borrowerFirstName", { header: "Borrower", meta: { label: "Borrower" } }),
  reminder.accessor("day", {
    header: "Day",
    meta: { label: "Day" },
    cell: ({ getValue }) => formatDay(Date.parse(`${getValue()}T00:00:00Z`)),
  }),
  reminder.accessor("status", {
    header: "Status",
    meta: { label: "Status" },
    cell: ({ getValue }) => <DeliveryBadge state={getValue()} />,
  }),
  reminder.accessor("detail", {
    header: "Detail",
    meta: { label: "Detail" },
    cell: ({ getValue }) => <span className="text-ink-muted">{getValue() ?? "None"}</span>,
  }),
  reminder.accessor("occurredAt", {
    header: "When",
    meta: { label: "When" },
    cell: ({ getValue }) => <Moment at={getValue()} />,
  }),
];

function AutomationsPanel({
  show: rawShow,
  failed: rawFailed,
  initial,
}: {
  show: string | null;
  failed: string | null;
  initial: InitialAdmin;
}) {
  const show = parseAutomationsShow(rawShow);
  const failed = parseFailedOnly(rawFailed);
  return (
    <div className="space-y-4 pt-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <FilterChips
          label="Show"
          value={show}
          options={[
            ["notifications", "Notifications"],
            ["reminders", "Reminders"],
          ]}
          onChange={(value) => replaceUrl(adminHref("automations", value, { failed }))}
        />
        <div className="flex items-center gap-2.5">
          <Switch
            id="automations-failed"
            checked={failed}
            onCheckedChange={(next) => replaceUrl(adminHref("automations", show, { failed: next }))}
          />
          <label htmlFor="automations-failed" className="text-sm font-bold">
            Only failed
          </label>
        </div>
      </div>
      {show === "notifications" ? (
        <ListErrorBoundary what="the notifications" loading={null}>
          <NotificationsTable failed={failed} initial={initial.notifications} />
        </ListErrorBoundary>
      ) : (
        <ListErrorBoundary what="the reminders" loading={null}>
          <RemindersTable failed={failed} initial={initial.reminders} />
        </ListErrorBoundary>
      )}
    </div>
  );
}

function NotificationsTable({
  failed,
  initial,
}: {
  failed: boolean;
  initial?: AdminNotificationView[];
}) {
  const list = useLiveList(
    api.automations.adminNotifications,
    { failed },
    { initial: initial && { args: { failed }, page: initial }, pageSize: ADMIN_PAGE_SIZE },
  );
  return (
    <AdminDataTable
      caption={failed ? "Failed notifications" : "Notifications"}
      resetKey={String(failed)}
      columns={notificationColumns}
      rows={list.rows}
      stale={list.stale}
      canLoadMore={list.status === "CanLoadMore"}
      loadingMore={list.status === "LoadingMore"}
      loadMore={list.loadMore}
      empty={
        <EmptyState
          title={failed ? "No failed notifications." : "No notifications yet."}
          description={
            failed
              ? "A notification shows up here if n8n couldn't take it after five attempts."
              : "Each request, approval, decline and cancellation queues an email here."
          }
        />
      }
    />
  );
}

function RemindersTable({ failed, initial }: { failed: boolean; initial?: AdminReminderView[] }) {
  const list = useLiveList(
    api.automations.adminReminders,
    { failed },
    { initial: initial && { args: { failed }, page: initial }, pageSize: ADMIN_PAGE_SIZE },
  );
  return (
    <AdminDataTable
      caption={failed ? "Failed reminders" : "Overdue reminders"}
      resetKey={String(failed)}
      columns={reminderColumns}
      rows={list.rows}
      stale={list.stale}
      canLoadMore={list.status === "CanLoadMore"}
      loadingMore={list.status === "LoadingMore"}
      loadMore={list.loadMore}
      empty={
        <EmptyState
          title={failed ? "No failed reminders." : "No reminders yet."}
          description={
            failed
              ? "A reminder shows up here if its email couldn't be sent. The next morning's run tries again."
              : "n8n reports each overdue reminder here after its morning run."
          }
        />
      }
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Shared

function FilterChips<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: [V, string][];
  onChange: (value: V) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-sm font-bold text-ink-muted">{label}</span>
      <RadioGroup aria-label={label} value={value} onValueChange={(next) => onChange(next as V)}>
        {options.map(([option, text]) => (
          <RadioGroupChip key={option} value={option}>
            {text}
          </RadioGroupChip>
        ))}
      </RadioGroup>
    </div>
  );
}
