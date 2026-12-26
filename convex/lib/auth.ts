import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { appError } from "./errors";

/*
 * The only way a Convex function learns who is calling. Every query and mutation that touches
 * user data starts with one of these; identity always comes from the verified token, never from
 * function arguments. See docs/architecture/authorization.md.
 */

export async function getCurrentUser(ctx: QueryCtx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
}

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user) {
    throw appError("UNAUTHENTICATED", "Sign in to continue.");
  }
  return user;
}

export async function requireAdmin(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw appError("FORBIDDEN", "This is only available to LendLoop admins.");
  }
  return user;
}

/**
 * The caller must own the tool. Admins get no bypass: they remove listings through
 * `tools.adminRemove`, which records why, and never edit someone else's (decision record 0003).
 * A removed tool reads as not found, so its existence isn't confirmed to anyone but admins.
 */
export async function requireToolOwner(
  ctx: QueryCtx,
  toolId: Id<"tools">,
): Promise<{ user: Doc<"users">; tool: Doc<"tools"> }> {
  const user = await requireUser(ctx);
  const tool = await ctx.db.get(toolId);
  if (!tool || tool.status === "removed") {
    throw appError("NOT_FOUND", "That tool isn't on the board anymore.");
  }
  if (tool.ownerId !== user._id) {
    throw appError("FORBIDDEN", "You can only change your own listings.");
  }
  return { user, tool };
}
