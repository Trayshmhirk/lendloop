import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { checkLoanDates, isOverdue, rangesOverlap } from "./lib/dates";
import { appError } from "./lib/errors";
import { declinePendingRequests, declineRequest, loadUser } from "./lib/lifecycle";
import { enqueueNotification } from "./lib/outbox";
import { boundedPage } from "./lib/paging";
import { enforceRateLimit } from "./lib/rate_limits";
import { cleanText } from "./lib/validators";

/*
 * Borrow requests. The borrower asks and may cancel while it's pending; only the lender
 * approves or declines. Every change re-reads the current status inside the
 * mutation, so a double click or a stale screen is refused instead of acting twice, and every
 * change queues its notification in the same transaction.
 */

const NOTE_MAX = 200;

/** A request as one of its two people sees it: first names only, never an email. */
export type RequestView = {
  _id: Id<"requests">;
  status: Doc<"requests">["status"];
  startDate: number;
  endDate: number;
  note: string | null;
  createdAt: number;
  decidedAt: number | null;
  tool: { _id: Id<"tools">; name: string; category: Doc<"tools">["category"] };
  borrower: { firstName: string };
  lender: { firstName: string; isTrusted: boolean };
  loan: {
    _id: Id<"loans">;
    status: Doc<"loans">["status"];
    dueDate: number;
    returnedAt: number | null;
    overdue: boolean;
    /** The latest overdue reminder, read only while the loan is overdue. */
    lastReminder: { status: Doc<"automationEvents">["status"]; at: number } | null;
  } | null;
};

async function toViews(ctx: QueryCtx, requests: Doc<"requests">[]): Promise<RequestView[]> {
  const now = Date.now();
  const users = new Map<Id<"users">, Doc<"users"> | null>();
  const tools = new Map<Id<"tools">, Doc<"tools"> | null>();
  const user = async (id: Id<"users">) => {
    if (!users.has(id)) users.set(id, await ctx.db.get(id));
    return users.get(id);
  };
  const toolOf = async (id: Id<"tools">) => {
    if (!tools.has(id)) tools.set(id, await ctx.db.get(id));
    return tools.get(id);
  };

  const views: RequestView[] = [];
  for (const request of requests) {
    const [tool, borrower, lender] = [
      await toolOf(request.toolId),
      await user(request.borrowerId),
      await user(request.lenderId),
    ];
    const loan =
      request.status === "approved"
        ? await ctx.db
            .query("loans")
            .withIndex("by_request", (q) => q.eq("requestId", request._id))
            .unique()
        : null;
    const overdue = loan ? isOverdue(loan, now) : false;
    const reminder =
      loan && overdue
        ? await ctx.db
            .query("automationEvents")
            .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
            .order("desc")
            .first()
        : null;
    views.push({
      _id: request._id,
      status: request.status,
      startDate: request.startDate,
      endDate: request.endDate,
      note: request.note ?? null,
      createdAt: request.createdAt,
      decidedAt: request.decidedAt ?? null,
      tool: {
        _id: request.toolId,
        name: tool?.name ?? "A removed tool",
        category: tool?.category ?? "other",
      },
      borrower: { firstName: borrower?.firstName ?? "A neighbour" },
      lender: {
        firstName: lender?.firstName ?? "A neighbour",
        isTrusted: !!lender?.isTrustedLender,
      },
      loan: loan
        ? {
            _id: loan._id,
            status: loan.status,
            dueDate: loan.dueDate,
            returnedAt: loan.returnedAt ?? null,
            overdue,
            lastReminder: reminder ? { status: reminder.status, at: reminder.occurredAt } : null,
          }
        : null,
    });
  }
  return views;
}

/** Loads a request for a lender's decision: it must exist and belong to the caller's tool. */
async function requestForLender(ctx: MutationCtx, requestId: Id<"requests">) {
  const user = await requireUser(ctx);
  const request = await ctx.db.get(requestId);
  // Anyone who isn't one of the request's two people gets "not found": no confirmation it exists.
  if (!request || (request.lenderId !== user._id && request.borrowerId !== user._id)) {
    throw appError("NOT_FOUND", "That request doesn't exist anymore.");
  }
  if (request.lenderId !== user._id) {
    throw appError("FORBIDDEN", "Only the tool's owner can answer this request.");
  }
  return { user, request };
}

function requirePending(request: Doc<"requests">) {
  if (request.status !== "pending") {
    throw appError("CONFLICT", `This request has already been ${request.status}.`);
  }
}

async function loadTool(ctx: MutationCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get(toolId);
  if (!tool) {
    throw appError("NOT_FOUND", "That tool isn't on the board anymore.");
  }
  return tool;
}

// ---------------------------------------------------------------------------------------------
// Writes

/** Ask to borrow a tool. The lender comes from the tool, never from the client. */
export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.number(),
    endDate: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { toolId, startDate, endDate, note }) => {
    const borrower = await requireUser(ctx);
    const now = Date.now();

    const tool = await ctx.db.get(toolId);
    if (!tool || !tool.listed) {
      throw appError("NOT_FOUND", "That tool isn't on the board anymore.");
    }
    if (tool.ownerId === borrower._id) {
      throw appError("FORBIDDEN", "You can't borrow your own tool.");
    }
    if (tool.status !== "available") {
      throw appError(
        "CONFLICT",
        "This tool was just borrowed by someone else. Pick another tool or check back later.",
      );
    }
    checkLoanDates(startDate, endDate, now);
    const cleanNote =
      note === undefined || note.trim() === ""
        ? undefined
        : cleanText(note, "The note", { min: 1, max: NOTE_MAX });

    const existing = await ctx.db
      .query("requests")
      .withIndex("by_borrower_tool_status", (q) =>
        q.eq("borrowerId", borrower._id).eq("toolId", toolId).eq("status", "pending"),
      )
      .first();
    if (existing) {
      throw appError("CONFLICT", "You've already asked to borrow this tool.");
    }
    await enforceRateLimit(ctx, "createRequest", borrower._id);

    const requestId = await ctx.db.insert("requests", {
      toolId,
      borrowerId: borrower._id,
      lenderId: tool.ownerId,
      startDate,
      endDate,
      note: cleanNote,
      status: "pending",
      open: true,
      createdAt: now,
    });
    const request = (await ctx.db.get(requestId))!;
    const lender = await loadUser(ctx, tool.ownerId);
    await enqueueNotification(ctx, "request.created", request, tool, lender);
    return requestId;
  },
});

/** The borrower withdraws a request that hasn't been answered. */
export const cancel = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const user = await requireUser(ctx);
    const request = await ctx.db.get(requestId);
    if (!request || (request.borrowerId !== user._id && request.lenderId !== user._id)) {
      throw appError("NOT_FOUND", "That request doesn't exist anymore.");
    }
    if (request.borrowerId !== user._id) {
      throw appError("FORBIDDEN", "Only the person who asked can cancel this request.");
    }
    requirePending(request);

    await ctx.db.patch(requestId, { status: "cancelled", open: false, decidedAt: Date.now() });
    const tool = await loadTool(ctx, request.toolId);
    const lender = await loadUser(ctx, request.lenderId);
    await enqueueNotification(ctx, "request.cancelled", request, tool, lender);
  },
});

/**
 * The lender says yes. In one transaction: the request is approved, a loan starts, the tool
 * goes on loan, and every other pending request whose dates overlap is declined.
 */
export const approve = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const { request } = await requestForLender(ctx, requestId);
    requirePending(request);
    const tool = await loadTool(ctx, request.toolId);
    if (tool.status !== "available") {
      throw appError(
        "CONFLICT",
        tool.status === "on_loan"
          ? "This tool is already on loan. You can approve this after it's returned."
          : "This tool has been removed from the board.",
      );
    }

    const now = Date.now();
    await ctx.db.patch(requestId, { status: "approved", decidedAt: now });
    const loanId = await ctx.db.insert("loans", {
      requestId,
      toolId: tool._id,
      borrowerId: request.borrowerId,
      lenderId: request.lenderId,
      startDate: request.startDate,
      dueDate: request.endDate,
      status: "active",
    });
    await ctx.db.patch(tool._id, { status: "on_loan", updatedAt: now });

    const borrower = await loadUser(ctx, request.borrowerId);
    await enqueueNotification(ctx, "request.approved", request, tool, borrower);
    await declinePendingRequests(
      ctx,
      tool,
      now,
      (other) => other._id !== requestId && rangesOverlap(other, request),
    );
    return loanId;
  },
});

/** The lender says no. */
export const decline = mutation({
  args: { requestId: v.id("requests") },
  handler: async (ctx, { requestId }) => {
    const { request } = await requestForLender(ctx, requestId);
    requirePending(request);
    const tool = await loadTool(ctx, request.toolId);
    await declineRequest(ctx, request, tool, Date.now());
  },
});

// ---------------------------------------------------------------------------------------------
// Reads

/** Requests the caller has sent, newest first. */
export const listSent = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const user = await requireUser(ctx);
    const result = await ctx.db
      .query("requests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .paginate(boundedPage(paginationOpts));
    return { ...result, page: await toViews(ctx, result.page) };
  },
});

/**
 * Requests on the caller's tools, in the three sections of the Requests page: waiting for an
 * answer, currently on loan, and everything finished.
 */
export const listIncoming = query({
  args: {
    paginationOpts: paginationOptsValidator,
    section: v.union(v.literal("waiting"), v.literal("on_loan"), v.literal("past")),
  },
  handler: async (ctx, { paginationOpts, section }) => {
    const user = await requireUser(ctx);
    const page = boundedPage(paginationOpts);

    if (section === "on_loan") {
      const loans = await ctx.db
        .query("loans")
        .withIndex("by_lender_status", (q) => q.eq("lenderId", user._id).eq("status", "active"))
        .order("desc")
        .paginate(page);
      const requests = (
        await Promise.all(loans.page.map((loan) => ctx.db.get(loan.requestId)))
      ).filter((request) => request !== null);
      return { ...loans, page: await toViews(ctx, requests) };
    }

    const result = await (
      section === "waiting"
        ? ctx.db
            .query("requests")
            .withIndex("by_lender_status", (q) =>
              q.eq("lenderId", user._id).eq("status", "pending"),
            )
        : ctx.db
            .query("requests")
            .withIndex("by_lender_open", (q) => q.eq("lenderId", user._id).eq("open", false))
    )
      .order("desc")
      .paginate(page);
    return { ...result, page: await toViews(ctx, result.page) };
  },
});

/** Tools the caller is waiting to hear about, so Browse can mark them "Requested". */
export const myPendingToolIds = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const pending = await ctx.db
      .query("requests")
      .withIndex("by_borrower_status", (q) => q.eq("borrowerId", user._id).eq("status", "pending"))
      .take(200);
    return [...new Set(pending.map((request) => request.toolId))];
  },
});

const WAITING_COUNT_CAP = 99;

/**
 * How many requests on the caller's tools are waiting for an answer, for the count beside
 * Requests in the nav. Reads at most 100 rows through the index; the nav shows "99+" above that.
 */
export const waitingCount = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const waiting = await ctx.db
      .query("requests")
      .withIndex("by_lender_status", (q) => q.eq("lenderId", user._id).eq("status", "pending"))
      .take(WAITING_COUNT_CAP + 1);
    return waiting.length;
  },
});
