import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { appError } from "./errors";
import { enqueueNotification } from "./outbox";

/*
 * State changes shared by more than one function. Each one patches documents and queues the
 * matching notification inside the caller's mutation, so it is all-or-nothing.
 */

export async function loadUser(ctx: MutationCtx, id: Id<"users">): Promise<Doc<"users">> {
  const user = await ctx.db.get(id);
  if (!user) {
    throw appError("NOT_FOUND", "That account doesn't exist anymore.");
  }
  return user;
}

/** Declines one pending request and tells its borrower. */
export async function declineRequest(
  ctx: MutationCtx,
  request: Doc<"requests">,
  tool: Doc<"tools">,
  now: number,
): Promise<void> {
  await ctx.db.patch(request._id, { status: "declined", open: false, decidedAt: now });
  const borrower = await loadUser(ctx, request.borrowerId);
  await enqueueNotification(ctx, "request.declined", request, tool, borrower);
}

/**
 * Declines the tool's pending requests, optionally only those matching `which`. Reads through
 * the tool's pending index, so it touches only requests that are actually waiting.
 */
export async function declinePendingRequests(
  ctx: MutationCtx,
  tool: Doc<"tools">,
  now: number,
  which: (request: Doc<"requests">) => boolean = () => true,
): Promise<number> {
  const pending = await ctx.db
    .query("requests")
    .withIndex("by_tool_status", (q) => q.eq("toolId", tool._id).eq("status", "pending"))
    .collect();
  let declined = 0;
  for (const request of pending) {
    if (which(request)) {
      await declineRequest(ctx, request, tool, now);
      declined++;
    }
  }
  return declined;
}
