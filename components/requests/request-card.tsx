import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import type { RequestView } from "@/convex/requests";
import { StatusBadge, type Status } from "@/components/status-badge";
import { TrustedBadge } from "@/components/trusted-badge";
import { daysOverdue, formatDay, formatMoment, formatRange } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** What a request's badge says: its loan's state once it has one, else its own status. */
export function requestStatus(request: RequestView): Status {
  if (!request.loan) return request.status;
  if (request.loan.status === "returned") return "returned";
  return request.loan.overdue ? "overdue" : "on_loan";
}

/**
 * One request as a row card (§8.4): a flat panel, not a tag (manila is only for tools). The
 * lender sees who asked and their note; the borrower sees whom they asked. First names only.
 */
export function RequestCard({
  request,
  side,
  actions,
}: {
  request: RequestView;
  side: "incoming" | "sent";
  actions?: ReactNode;
}) {
  const status = requestStatus(request);
  const range = formatRange(request.startDate, request.endDate);

  return (
    <article className="rounded-panel border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="text-h3">
          <Link
            href={`/tools/${request.tool._id}` as Route}
            className="underline decoration-line-strong/50 underline-offset-4 hover:text-shed hover:decoration-shed"
          >
            {request.tool.name}
          </Link>
        </h3>
        <StatusBadge status={status} className="transition-colors duration-200" />
      </div>

      <p className="mt-1.5">
        {side === "incoming" ? (
          <>
            <strong>{request.borrower.firstName}</strong> wants it {range}
          </>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
            You asked <strong>{request.lender.firstName}</strong>
            {request.lender.isTrusted ? <TrustedBadge /> : null} for {range}
          </span>
        )}
      </p>

      {request.note ? (
        <p className="mt-2 border-l-2 border-line pl-3 text-ink-muted">
          {side === "sent" ? "Your note: " : null}&ldquo;{request.note}&rdquo;
        </p>
      ) : null}

      <StatusLine request={request} side={side} />

      {actions ? (
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{actions}</div>
      ) : null}
    </article>
  );
}

function StatusLine({ request, side }: { request: RequestView; side: "incoming" | "sent" }) {
  const { loan } = request;
  const line = (text: string, tone?: "overdue") => (
    <p
      className={cn(
        "mt-3 text-sm",
        tone === "overdue" ? "font-bold text-status-overdue-fg" : "text-ink-muted",
      )}
    >
      {text}
    </p>
  );

  if (loan?.status === "returned" && loan.returnedAt) {
    return line(`Returned ${formatMoment(loan.returnedAt)}.`);
  }
  if (loan?.overdue) {
    const days = daysOverdue(loan.dueDate);
    const ago = `Due back ${days} ${days === 1 ? "day" : "days"} ago.`;
    return line(
      side === "sent" ? `${ago} Please return it to ${request.lender.firstName}.` : ago,
      "overdue",
    );
  }
  if (loan) return line(`Due back ${formatDay(loan.dueDate)}.`);

  switch (request.status) {
    case "pending":
      return side === "sent"
        ? line(`Waiting for ${request.lender.firstName} to answer. You'll get an email.`)
        : null;
    case "declined":
      return request.decidedAt ? line(`Declined ${formatMoment(request.decidedAt)}.`) : null;
    case "cancelled":
      return request.decidedAt ? line(`Cancelled ${formatMoment(request.decidedAt)}.`) : null;
    default:
      return null;
  }
}
