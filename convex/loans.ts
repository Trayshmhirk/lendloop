import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { requireAdmin, requireUser } from "./lib/auth";
import { isOverdue, startOfUtcDay } from "./lib/dates";
import { appError } from "./lib/errors";
import { boundedPage } from "./lib/paging";

/*
 * Loans. The lender marks a loan returned; an admin may too, for a lender who has gone quiet
 *, and the record keeps who did it.
 */

/** The tool came back: the loan closes and the tool is available again, unless it was removed. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(loanId);
    const isParty = loan && (loan.lenderId === user._id || loan.borrowerId === user._id);
    if (!loan || (!isParty && user.role !== "admin")) {
      throw appError("NOT_FOUND", "That loan doesn't exist anymore.");
    }
    if (loan.lenderId !== user._id && user.role !== "admin") {
      throw appError("FORBIDDEN", "Only the tool's owner can mark it as returned.");
    }
    if (loan.status !== "active") {
      throw appError("CONFLICT", "This loan has already been marked as returned.");
    }

    const now = Date.now();
    await ctx.db.patch(loanId, { status: "returned", returnedAt: now, returnedBy: user._id });
    await ctx.db.patch(loan.requestId, { open: false });
    const tool = await ctx.db.get(loan.toolId);
    if (tool && tool.status === "on_loan") {
      await ctx.db.patch(tool._id, { status: "available", updatedAt: now });
    }
  },
});

/** Admin: every loan, or one of three views of them, with first names only. */
export const listAll = query({
  args: {
    paginationOpts: paginationOptsValidator,
    filter: v.union(
      v.literal("all"),
      v.literal("active"),
      v.literal("overdue"),
      v.literal("returned"),
    ),
  },
  handler: async (ctx, { paginationOpts, filter }) => {
    await requireAdmin(ctx);
    const now = Date.now();
    const today = startOfUtcDay(now);

    const loans = ctx.db.query("loans");
    const result = await (
      filter === "all"
        ? loans.order("desc")
        : filter === "returned"
          ? loans.withIndex("by_status_due", (q) => q.eq("status", "returned")).order("desc")
          : filter === "overdue"
            ? loans
                .withIndex("by_status_due", (q) => q.eq("status", "active").lt("dueDate", today))
                .order("asc")
            : loans.withIndex("by_status_due", (q) => q.eq("status", "active")).order("asc")
    ).paginate(boundedPage(paginationOpts));

    const names = new Map<Id<"users">, string>();
    const firstName = async (id: Id<"users">) => {
      if (!names.has(id)) names.set(id, (await ctx.db.get(id))?.firstName ?? "A neighbour");
      return names.get(id)!;
    };
    const page = [];
    for (const loan of result.page as Doc<"loans">[]) {
      const tool = await ctx.db.get(loan.toolId);
      page.push({
        _id: loan._id,
        status: loan.status,
        startDate: loan.startDate,
        dueDate: loan.dueDate,
        returnedAt: loan.returnedAt ?? null,
        overdue: isOverdue(loan, now),
        tool: { name: tool?.name ?? "A removed tool", category: tool?.category ?? "other" },
        borrower: { firstName: await firstName(loan.borrowerId) },
        lender: { firstName: await firstName(loan.lenderId) },
      });
    }
    return { ...result, page };
  },
});
