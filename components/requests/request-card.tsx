import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import type { RequestView } from "@/convex/requests";
import { DateBadge } from "@/components/date-badge";
import { StatusBadge, type Status } from "@/components/status-badge";
import { TrustedBadge } from "@/components/trusted-badge";
import { RequestActivity } from "@/components/requests/request-activity";
import { daysAgoPhrase, daysOverdue, formatDay, formatMoment } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** What a request's badge says: its loan's state once it has one, else its own status. */
export function requestStatus(request: RequestView): Status {
  if (!request.loan) return request.status;
  if (request.loan.status === "returned") return "returned";
  return request.loan.overdue ? "overdue" : "on_loan";
}

/**
 * One request as a row card: a flat panel, not a tag (manila is only for tools). The tool, who
 * and when on the left, with the note as a quote and the state below; the status badge top right
 * and the actions bottom right (stacked under everything on phones). The lender sees who asked;
 * the borrower sees whom they asked. First names only.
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

  return (
    <article className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 rounded-panel border border-line bg-surface p-4 sm:p-5">
      <h3 className="text-h3">
        <Link
          href={`/tools/${request.tool._id}` as Route}
          className="underline decoration-line-strong/50 underline-offset-4 hover:text-shed hover:decoration-shed"
        >
          {request.tool.name}
        </Link>
      </h3>
      <StatusBadge
        status={status}
        className="col-start-2 row-start-1 self-start justify-self-end transition-colors duration-200"
      />

      <div className="col-span-2 sm:col-span-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          {side === "incoming" ? (
            <span>
              <strong>{request.borrower.firstName}</strong> {incomingVerb(request)}
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
              You asked <strong>{request.lender.firstName}</strong>
              {request.lender.isTrusted ? <TrustedBadge /> : null}
            </span>
          )}
          <DateBadge startDate={request.startDate} endDate={request.endDate} />
        </p>

        {request.note ? (
          <figure className="mt-3">
            {/* On a sent request the note is the borrower's own, so it's labelled above the quote. */}
            {side === "sent" ? (
              <figcaption className="mb-1.5 text-sm font-bold text-ink-muted">Your note</figcaption>
            ) : null}
            <blockquote className="w-fit max-w-[60ch] rounded-r-control border-l-[3px] border-line-strong bg-paper-deep px-3.5 py-2.5">
              &ldquo;{request.note}&rdquo;
            </blockquote>
          </figure>
        ) : null}

        <StatusLine request={request} side={side} />
        <RequestActivity requestId={request._id} />
      </div>

      {actions ? (
        <div className="col-span-2 flex flex-col-reverse gap-2 sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:flex-row sm:self-end sm:justify-self-end">
          {actions}
        </div>
      ) : null}
    </article>
  );
}

/** What the borrower did, in the lender's words for where the request stands. */
function incomingVerb(request: RequestView) {
  if (request.loan?.status === "active") return "has it";
  if (request.loan?.status === "returned") return "borrowed it";
  return request.status === "pending" ? "wants it" : "asked for it";
}

function StatusLine({ request, side }: { request: RequestView; side: "incoming" | "sent" }) {
  const { loan } = request;
  const line = (text: string, tone?: "overdue") => (
    <p
      className={cn(
        "mt-3 text-[15px]",
        tone === "overdue" ? "font-bold text-status-overdue-fg" : "font-semibold text-ink-muted",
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
    const reminder = loan.lastReminder
      ? loan.lastReminder.status === "sent"
        ? ` A reminder was sent ${daysAgoPhrase(loan.lastReminder.at)}.`
        : " The reminder didn't go through yet. It will retry automatically."
      : "";
    return line(
      side === "sent"
        ? `${ago}${reminder} Please return it to ${request.lender.firstName}.`
        : `${ago}${reminder}`,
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
