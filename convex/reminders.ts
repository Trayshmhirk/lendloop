import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { DAY, startOfUtcDay } from "./lib/dates";

/*
 * The data behind n8n's overdue reminders. Both functions are internal: only the signed endpoints
 * in http.ts call them, after checking the signature.
 */

export const MAX_OVERDUE_PER_CALL = 100;

/** The reminder key for a loan on a given day: `overdue:{loanId}:{YYYY-MM-DD}`, UTC. */
export function reminderKey(loanId: string, day: number): string {
  return `overdue:${loanId}:${new Date(day).toISOString().slice(0, 10)}`;
}

/**
 * Active loans due before today (UTC) with no reminder sent today, oldest due first, up to 100;
 * only what the reminder email needs. A failed reminder doesn't count, so n8n tries it again.
 */
export const overdue = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const today = startOfUtcDay(now);
    const loans = ctx.db
      .query("loans")
      .withIndex("by_status_due", (q) => q.eq("status", "active").lt("dueDate", today));
    const due = [];
    for await (const loan of loans) {
      const key = reminderKey(loan._id, today);
      const reminder = await ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) => q.eq("idempotencyKey", key))
        .first();
      if (reminder?.status === "sent") continue;
      const [tool, borrower] = await Promise.all([
        ctx.db.get("tools", loan.toolId),
        ctx.db.get("users", loan.borrowerId),
      ]);
      if (!tool || !borrower) continue;
      due.push({
        loanId: loan._id,
        toolName: tool.name,
        dueDate: loan.dueDate,
        daysOverdue: Math.round((today - loan.dueDate) / DAY),
        borrowerFirstName: borrower.firstName,
        borrowerEmail: borrower.email,
        reminderKey: key,
      });
      if (due.length === MAX_OVERDUE_PER_CALL) break;
    }
    return due;
  },
});

/**
 * Records how a reminder went, once per key. The same key again changes nothing, except that
 * `sent` after `failed` updates the row: the retry worked. The key must be for the loan given.
 */
export const record = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
    channel: v.string(),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, { idempotencyKey, loanId, status, channel, detail }) => {
    const id = ctx.db.normalizeId("loans", loanId);
    const loan = id ? await ctx.db.get("loans", id) : null;
    if (!loan || !idempotencyKey.startsWith(`overdue:${loan._id}:`)) return "invalid" as const;

    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
      .first();
    const now = Date.now();
    if (!existing) {
      await ctx.db.insert("automationEvents", {
        idempotencyKey,
        kind: "overdue_reminder",
        status,
        channel,
        loanId: loan._id,
        occurredAt: now,
        detail,
      });
      return "recorded" as const;
    }
    if (existing.status === "failed" && status === "sent") {
      await ctx.db.patch("automationEvents", existing._id, {
        status,
        channel,
        detail,
        occurredAt: now,
      });
      return "recorded" as const;
    }
    return "duplicate" as const;
  },
});
