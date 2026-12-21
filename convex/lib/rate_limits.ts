import { HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { appError } from "./errors";

/*
 * Per-user limits on writes someone could abuse. Token buckets allow a short burst, then refill
 * steadily: listing tools allows 3 in a row and 10 an hour.
 */
const rateLimiter = new RateLimiter(components.rateLimiter, {
  createTool: { kind: "token bucket", rate: 10, period: HOUR, capacity: 3 },
});

type LimitName = "createTool";

const MESSAGES: Record<LimitName, string> = {
  createTool: "You've listed a lot of tools in a short time. Try again in a few minutes.",
};

export async function enforceRateLimit(
  ctx: MutationCtx,
  name: LimitName,
  userId: Id<"users">,
): Promise<void> {
  const { ok } = await rateLimiter.limit(ctx, name, { key: userId });
  if (!ok) {
    throw appError("RATE_LIMITED", MESSAGES[name]);
  }
}
