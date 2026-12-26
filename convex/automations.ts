import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/auth";
import { appError } from "./lib/errors";
import { EMAIL_LABELS, deliveryState, reminderDay } from "./lib/notifications";
import { boundedPage } from "./lib/paging";

/*
 * The admin Automations tab: every request notification Convex has queued for n8n, every overdue
 * reminder n8n reported back, and a way to retry a notification that gave up. Admin only, first
 * names only: no address or payload beyond what the table shows.
 */

/** Admin: request notifications newest first, or only those that gave up. */
export const adminNotifications = query({
  args: { paginationOpts: paginationOptsValidator, failed: v.boolean() },
  handler: async (ctx, { paginationOpts, failed }) => {
    await requireAdmin(ctx);
    const rows = ctx.db.query("outbox");
    const result = await (
      failed
        ? rows.withIndex("by_status", (q) => q.eq("status", "failed")).order("desc")
        : rows.order("desc")
    ).paginate(boundedPage(paginationOpts));

    return {
      ...result,
      page: (result.page as Doc<"outbox">[]).map((row) => ({
        _id: row._id,
        event: EMAIL_LABELS[row.eventType],
        toolName: row.payload.toolName,
        recipientFirstName: row.payload.recipientFirstName,
        state: deliveryState(row),
        attempts: row.attempts,
        lastError: row.lastError ?? null,
        createdAt: row._creationTime,
        deliveredAt: row.status === "delivered" ? (row.deliveredAt ?? null) : null,
        nextAttemptAt: row.status === "pending" ? row.nextAttemptAt : null,
      })),
    };
  },
});

/** Admin: overdue reminders newest first, or only those that failed to send. */
export const adminReminders = query({
  args: { paginationOpts: paginationOptsValidator, failed: v.boolean() },
  handler: async (ctx, { paginationOpts, failed }) => {
    await requireAdmin(ctx);
    const result = await ctx.db
      .query("automationEvents")
      .withIndex(failed ? "by_kind_status" : "by_kind", (q) =>
        failed
          ? q.eq("kind", "overdue_reminder").eq("status", "failed")
          : q.eq("kind", "overdue_reminder"),
      )
      .order("desc")
      .paginate(boundedPage(paginationOpts));

    const names = new Map<Id<"users">, string>();
    const firstName = async (id: Id<"users">) => {
      if (!names.has(id)) {
        names.set(id, (await ctx.db.get("users", id))?.firstName ?? "A neighbour");
      }
      return names.get(id)!;
    };
    const page = [];
    for (const event of result.page) {
      const loan = event.loanId ? await ctx.db.get("loans", event.loanId) : null;
      const tool = loan ? await ctx.db.get("tools", loan.toolId) : null;
      page.push({
        _id: event._id,
        toolName: tool?.name ?? "A removed tool",
        borrowerFirstName: loan ? await firstName(loan.borrowerId) : "A neighbour",
        day: reminderDay(event.idempotencyKey),
        status: event.status,
        detail: event.detail ?? null,
        occurredAt: event.occurredAt,
      });
    }
    return { ...result, page };
  },
});

/**
 * Admin: gives a notification that gave up a fresh start, after an outage that outlasted its five
 * attempts. It goes back to pending with no attempts counted, and a delivery starts now.
 */
export const retry = mutation({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    await requireAdmin(ctx);
    const row = await ctx.db.get("outbox", outboxId);
    if (!row) throw appError("NOT_FOUND", "That notification doesn't exist anymore.");
    if (row.status !== "failed") {
      throw appError("CONFLICT", "Only a notification that failed can be sent again.");
    }
    await ctx.db.patch("outbox", outboxId, {
      status: "pending",
      attempts: 0,
      lastError: undefined,
      nextAttemptAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId });
    console.info(`outbox retry requested ${row.eventId}`);
  },
});
