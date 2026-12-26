import type { Doc } from "../_generated/dataModel";

/*
 * How the app names a request notification and its delivery state, shared by a request's
 * activity timeline and the admin Automations tab.
 */

export const EMAIL_LABELS: Record<Doc<"outbox">["eventType"], string> = {
  "request.created": "Request email",
  "request.approved": "Approval email",
  "request.declined": "Decline email",
  "request.cancelled": "Cancellation email",
};

export type DeliveryState = "delivered" | "waiting" | "retrying" | "failed";

/** A pending row with no attempt yet is waiting; one that has failed at least once is retrying. */
export function deliveryState(row: Doc<"outbox">): DeliveryState {
  if (row.status === "pending") return row.attempts > 0 ? "retrying" : "waiting";
  return row.status;
}

/** The day a reminder was for, from its key: `overdue:{loanId}:{YYYY-MM-DD}` → "2026-12-25". */
export function reminderDay(idempotencyKey: string): string {
  return idempotencyKey.slice(idempotencyKey.lastIndexOf(":") + 1);
}
