import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

/*
 * Queues a notification for n8n in the same transaction as the change that caused it, so the
 * two happen together or not at all (decision record 0002), and schedules its delivery: a
 * scheduled function only runs if the mutation commits. The payload is the schema's fixed five
 * fields: never the note, the description or anyone's id.
 */

export type NotificationType =
  "request.created" | "request.approved" | "request.declined" | "request.cancelled";

export async function enqueueNotification(
  ctx: MutationCtx,
  eventType: NotificationType,
  request: Doc<"requests">,
  tool: Doc<"tools">,
  recipient: Doc<"users">,
): Promise<void> {
  const now = Date.now();
  const outboxId = await ctx.db.insert("outbox", {
    eventId: crypto.randomUUID(),
    eventType,
    payload: {
      toolName: tool.name,
      startDate: request.startDate,
      endDate: request.endDate,
      recipientFirstName: recipient.firstName,
      recipientEmail: recipient.email,
    },
    status: "pending",
    attempts: 0,
    nextAttemptAt: now,
    requestId: request._id,
  });
  await ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId });
}
