import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { appError } from "./lib/errors";
import { EMAIL_LABELS, deliveryState } from "./lib/notifications";

/*
 * A request's activity timeline (docs/design/design-system.md, "Activity timeline"): what happened
 * to it and every email and reminder it caused, newest first. Built from what's already stored
 * (the request, its loan, its outbox rows and its reminder records), so there's no second copy to
 * keep in step. First names only; no address ever leaves the server.
 */

const MAX_ENTRIES = 20;

export type ActivityEntry = {
  key: string;
  at: number;
  text: string;
  /** Overdue colours: an email or reminder that hasn't gone through. */
  failed: boolean;
};

/** The request's timeline, for its borrower, its lender or an admin. */
export const forRequest = query({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }): Promise<ActivityEntry[]> => {
    const user = await requireUser(ctx);
    const request = await ctx.db.get("requests", requestId);
    const isParty = request && (request.borrowerId === user._id || request.lenderId === user._id);
    // A stranger learns nothing, not even that the request exists.
    if (!request || (!isParty && user.role !== "admin")) {
      throw appError("NOT_FOUND", "That request doesn't exist anymore.");
    }

    const names = new Map<Id<"users">, string>();
    const firstName = async (id: Id<"users">) => {
      if (!names.has(id)) {
        names.set(id, (await ctx.db.get("users", id))?.firstName ?? "A neighbour");
      }
      return names.get(id)!;
    };
    const borrower = await firstName(request.borrowerId);
    const lender = await firstName(request.lenderId);

    const entries: ActivityEntry[] = [
      {
        key: "sent",
        at: request.createdAt,
        text: `Borrow request sent by ${borrower}`,
        failed: false,
      },
    ];
    if (request.decidedAt) {
      const decided: Partial<Record<Doc<"requests">["status"], string>> = {
        approved: `Request approved by ${lender}`,
        // A decline can come from the lender, or from the app when the tool goes or the dates
        // are taken, so it names nobody.
        declined: "Request declined",
        cancelled: `Request cancelled by ${borrower}`,
      };
      const text = decided[request.status];
      if (text) entries.push({ key: "decided", at: request.decidedAt, text, failed: false });
    }

    const loan =
      request.status === "approved"
        ? await ctx.db
            .query("loans")
            .withIndex("by_request", (q) => q.eq("requestId", request._id))
            .unique()
        : null;
    if (loan?.returnedAt) {
      const by = !loan.returnedBy || loan.returnedBy === loan.lenderId ? lender : "an admin";
      entries.push({
        key: "returned",
        at: loan.returnedAt,
        text: `Marked as returned by ${by}`,
        failed: false,
      });
    }

    const emails = await ctx.db
      .query("outbox")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .order("desc")
      .take(MAX_ENTRIES);
    for (const row of emails) entries.push(emailEntry(row));

    if (loan) {
      const reminders = await ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
        .order("desc")
        .take(MAX_ENTRIES);
      for (const reminder of reminders) {
        if (reminder.kind !== "overdue_reminder") continue;
        entries.push({
          key: reminder._id,
          at: reminder.occurredAt,
          text:
            reminder.status === "sent"
              ? `Reminder email sent to ${borrower}`
              : "Reminder failed to send. It will retry automatically.",
          failed: reminder.status === "failed",
        });
      }
    }

    return entries.sort((a, b) => b.at - a.at).slice(0, MAX_ENTRIES);
  },
});

function emailEntry(row: Doc<"outbox">): ActivityEntry {
  const label = EMAIL_LABELS[row.eventType];
  const to = row.payload.recipientFirstName;
  const state = deliveryState(row);
  const text = {
    delivered: `${label} sent to ${to}`,
    waiting: `${label} to ${to} is on its way`,
    retrying: `${label} to ${to} didn't go through yet. It will retry automatically.`,
    failed: `${label} to ${to} couldn't be sent.`,
  }[state];
  return {
    key: row._id,
    at: state === "delivered" ? (row.deliveredAt ?? row._creationTime) : row._creationTime,
    text,
    failed: state === "retrying" || state === "failed",
  };
}
