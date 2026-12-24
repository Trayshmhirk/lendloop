import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireAdmin, requireToolOwner, requireUser } from "./lib/auth";
import { appError } from "./lib/errors";
import { isOverdue } from "./lib/dates";
import { declinePendingRequests } from "./lib/lifecycle";
import { boundedPage } from "./lib/paging";
import { enforceRateLimit } from "./lib/rate_limits";
import {
  LIMITS,
  categoryValidator,
  cleanText,
  conditionValidator,
  type CategorySlug,
  type Condition,
} from "./lib/validators";

/*
 * Tool listings. Rules per function are in docs/architecture/authorization.md; the short form:
 * anyone may read the public list, signed-in users read everything that isn't removed, owners
 * change their own tools, and admins may only remove (with a reason).
 */

// The landing page shows one or two rows; anything more would only make more of the board public.
const PUBLIC_LIMIT = 8;

/** A tool as a signed-in neighbour sees it: no emails, the lender by first name only. */
export type ToolView = {
  _id: Id<"tools">;
  name: string;
  category: CategorySlug;
  condition: Condition;
  description: string;
  status: Doc<"tools">["status"];
  createdAt: number;
  lender: { firstName: string; isTrusted: boolean };
  isMine: boolean;
};

async function toViews(
  ctx: QueryCtx,
  tools: Doc<"tools">[],
  viewerId: Id<"users">,
): Promise<ToolView[]> {
  // One read per distinct owner on the page, not one per tool.
  const owners = new Map<Id<"users">, Doc<"users"> | null>();
  for (const ownerId of new Set(tools.map((t) => t.ownerId))) {
    owners.set(ownerId, await ctx.db.get(ownerId));
  }
  return tools.map((tool) => {
    const owner = owners.get(tool.ownerId);
    return {
      _id: tool._id,
      name: tool.name,
      category: tool.category,
      condition: tool.condition,
      description: tool.description,
      status: tool.status,
      createdAt: tool.createdAt,
      lender: { firstName: owner?.firstName ?? "A neighbour", isTrusted: !!owner?.isTrustedLender },
      isMine: tool.ownerId === viewerId,
    };
  });
}

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function cleanToolFields(args: { name: string; description: string }) {
  return {
    name: cleanText(args.name, "The name", LIMITS.toolName),
    description: cleanText(args.description, "The description", LIMITS.toolDescription, {
      multiline: true,
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Reads

/** The landing page's board: newest available tools, name and category only. No sign-in. */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_status", (q) => q.eq("status", "available"))
      .order("desc")
      .take(PUBLIC_LIMIT);
    return tools.map(({ _id, name, category }) => ({ _id, name, category }));
  },
});

/** Browse: every listed tool, newest first, a page at a time, optionally one category. */
export const listAll = query({
  args: {
    paginationOpts: paginationOptsValidator,
    category: v.optional(categoryValidator),
    availableOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, { paginationOpts, category, availableOnly }) => {
    const user = await requireUser(ctx);
    const tools = ctx.db.query("tools");

    const query = category
      ? availableOnly
        ? tools.withIndex("by_category_status", (q) =>
            q.eq("category", category).eq("status", "available"),
          )
        : tools.withIndex("by_category_listed", (q) =>
            q.eq("category", category).eq("listed", true),
          )
      : availableOnly
        ? tools.withIndex("by_status", (q) => q.eq("status", "available"))
        : tools.withIndex("by_listed", (q) => q.eq("listed", true));

    const result = await query.order("desc").paginate(boundedPage(paginationOpts));
    return { ...result, page: await toViews(ctx, result.page, user._id) };
  },
});

/** One of the caller's own tools, with who has it while it's on loan. */
export type MyToolView = ToolView & {
  loan: { borrowerFirstName: string; dueDate: number; overdue: boolean } | null;
};

/**
 * My listings: the caller's tools that aren't removed, a page at a time, optionally only those
 * available or only those on loan. Each choice reads its own index.
 */
export const listMine = query({
  args: {
    paginationOpts: paginationOptsValidator,
    show: v.optional(v.union(v.literal("available"), v.literal("on_loan"))),
  },
  handler: async (ctx, { paginationOpts, show }) => {
    const user = await requireUser(ctx);
    const tools = ctx.db.query("tools");
    const result = await (
      show
        ? tools.withIndex("by_owner_status", (q) => q.eq("ownerId", user._id).eq("status", show))
        : tools.withIndex("by_owner_listed", (q) => q.eq("ownerId", user._id).eq("listed", true))
    )
      .order("desc")
      .paginate(boundedPage(paginationOpts));

    const now = Date.now();
    const views = await toViews(ctx, result.page, user._id);
    const page: MyToolView[] = [];
    for (const view of views) {
      // One index read per tool that is actually on loan.
      const loan =
        view.status === "on_loan"
          ? await ctx.db
              .query("loans")
              .withIndex("by_tool_status", (q) => q.eq("toolId", view._id).eq("status", "active"))
              .first()
          : null;
      const borrower = loan ? await ctx.db.get(loan.borrowerId) : null;
      page.push({
        ...view,
        loan: loan
          ? {
              borrowerFirstName: borrower?.firstName ?? "A neighbour",
              dueDate: loan.dueDate,
              overdue: isOverdue(loan, now),
            }
          : null,
      });
    }
    return { ...result, page };
  },
});

/**
 * One tool. Removed tools are not found, except for admins. The id comes from a URL, so it is
 * taken as text and checked here: a mistyped link is "not found", not a validation error.
 */
export const get = query({
  args: { toolId: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const toolId = ctx.db.normalizeId("tools", args.toolId);
    const tool = toolId ? await ctx.db.get(toolId) : null;
    if (!tool || (tool.status === "removed" && user.role !== "admin")) {
      throw appError("NOT_FOUND", "That tool isn't on the board anymore.");
    }
    const [view] = await toViews(ctx, [tool], user._id);
    return view;
  },
});

// ---------------------------------------------------------------------------------------------
// Writes

/** List a tool. The owner is always the caller; there is no owner or status argument to send. */
export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { name, description } = cleanToolFields(args);
    await enforceRateLimit(ctx, "createTool", user._id);

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name,
      category: args.category,
      condition: args.condition,
      description,
      status: "available",
      listed: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

/** Edit your own listing, while it isn't on loan. */
export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...args }) => {
    const { tool } = await requireToolOwner(ctx, toolId);
    if (tool.status === "on_loan") {
      throw appError("CONFLICT", "You can edit this after it's returned.");
    }
    const { name, description } = cleanToolFields(args);
    await ctx.db.patch(toolId, {
      name,
      category: args.category,
      condition: args.condition,
      description,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delete your own listing, while it isn't on loan. Soft: history keeps pointing at it. Pending
 * requests on it are declined and their borrowers told.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const { user, tool } = await requireToolOwner(ctx, toolId);
    if (tool.status === "on_loan") {
      throw appError("CONFLICT", "You can delete this after it's returned.");
    }
    const now = Date.now();
    await ctx.db.patch(toolId, {
      status: "removed",
      listed: false,
      removedAt: now,
      removedBy: user._id,
      removedReason: "Deleted by its owner",
      updatedAt: now,
    });
    await declinePendingRequests(ctx, tool, now);
  },
});

/**
 * An admin takes any listing off the board, with a reason that is kept. Its pending requests
 * are declined and their borrowers told.
 */
export const adminRemove = mutation({
  args: { toolId: v.id("tools"), reason: v.string() },
  handler: async (ctx, { toolId, reason }) => {
    const admin = await requireAdmin(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) {
      throw appError("NOT_FOUND", "That tool isn't on the board anymore.");
    }
    if (tool.status === "removed") {
      throw appError("CONFLICT", "This listing has already been removed.");
    }
    const now = Date.now();
    await ctx.db.patch(toolId, {
      status: "removed",
      listed: false,
      removedAt: now,
      removedBy: admin._id,
      removedReason: cleanText(reason, "The reason", LIMITS.removalReason),
      updatedAt: now,
    });
    // An active loan stays active, so the tool can still be marked returned.
    await declinePendingRequests(ctx, tool, now);
  },
});

/** A tool as an admin sees it: every listing, including removed ones and why. No emails. */
export type AdminToolView = {
  _id: Id<"tools">;
  name: string;
  category: CategorySlug;
  status: Doc<"tools">["status"];
  createdAt: number;
  lender: { firstName: string; isTrusted: boolean };
  removal: { at: number; reason: string; byFirstName: string } | null;
};

/** Admin: every tool, or only the listed or the removed ones, newest first, a page at a time. */
export const adminList = query({
  args: {
    paginationOpts: paginationOptsValidator,
    show: v.union(v.literal("all"), v.literal("listed"), v.literal("removed")),
  },
  handler: async (ctx, { paginationOpts, show }) => {
    await requireAdmin(ctx);
    const tools = ctx.db.query("tools");
    const result = await (
      show === "removed"
        ? tools.withIndex("by_status", (q) => q.eq("status", "removed"))
        : show === "listed"
          ? tools.withIndex("by_listed", (q) => q.eq("listed", true))
          : tools
    )
      .order("desc")
      .paginate(boundedPage(paginationOpts));

    // One read per distinct person on the page, owners and removers alike.
    const people = new Map<Id<"users">, Doc<"users"> | null>();
    const person = async (id: Id<"users">) => {
      if (!people.has(id)) people.set(id, await ctx.db.get(id));
      return people.get(id);
    };
    const page: AdminToolView[] = [];
    for (const tool of result.page) {
      const owner = await person(tool.ownerId);
      const remover = tool.removedBy ? await person(tool.removedBy) : null;
      page.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        status: tool.status,
        createdAt: tool.createdAt,
        lender: {
          firstName: owner?.firstName ?? "A neighbour",
          isTrusted: !!owner?.isTrustedLender,
        },
        removal:
          tool.status === "removed" && tool.removedAt
            ? {
                at: tool.removedAt,
                reason: tool.removedReason ?? "",
                byFirstName: remover?.firstName ?? "Its owner",
              }
            : null,
      });
    }
    return { ...result, page };
  },
});
