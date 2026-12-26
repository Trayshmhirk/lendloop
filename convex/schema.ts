import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryValidator, conditionValidator, toolStatusValidator } from "./lib/validators";

// docs/architecture/data-model.md. Every list reads through one of these indexes; none scans
// a table.
export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    email: v.string(),
    firstName: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    isTrustedLender: v.boolean(),
    // Who last marked or unmarked this neighbour as a trusted lender, and when.
    trustedAt: v.optional(v.number()),
    trustedBy: v.optional(v.id("users")),
    createdAt: v.number(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    status: toolStatusValidator,
    // True until the tool is removed. Lists of "everything" read this through an index, so they
    // come back newest first without touching removed tools.
    listed: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
    // Listings are never hard-deleted (decision record 0003): who removed it, when and why.
    removedAt: v.optional(v.number()),
    removedBy: v.optional(v.id("users")),
    removedReason: v.optional(v.string()),
  })
    .index("by_status", ["status"])
    .index("by_category_status", ["category", "status"])
    .index("by_listed", ["listed"])
    .index("by_category_listed", ["category", "listed"])
    .index("by_owner_listed", ["ownerId", "listed"])
    .index("by_owner_status", ["ownerId", "status"]),

  requests: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    // Denormalised from the tool so "Incoming requests" and the lender check need no join.
    lenderId: v.id("users"),
    // Whole days: epoch milliseconds at the start of the day, UTC.
    startDate: v.number(),
    endDate: v.number(),
    // Shown to the lender in the app only; never sent to n8n.
    note: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("cancelled"),
    ),
    // True while the request still needs attention: pending, or approved with its loan active.
    // The lender's "Past" list reads `open: false` through an index, newest first.
    open: v.boolean(),
    createdAt: v.number(),
    decidedAt: v.optional(v.number()),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_borrower_status", ["borrowerId", "status"])
    .index("by_lender_status", ["lenderId", "status"])
    .index("by_lender_open", ["lenderId", "open"])
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower_tool_status", ["borrowerId", "toolId", "status"]),

  loans: defineTable({
    requestId: v.id("requests"),
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    startDate: v.number(),
    dueDate: v.number(),
    status: v.union(v.literal("active"), v.literal("returned")),
    returnedAt: v.optional(v.number()),
    // The lender, or an admin closing a loan for a lender who has gone quiet.
    returnedBy: v.optional(v.id("users")),
  })
    .index("by_request", ["requestId"])
    .index("by_status_due", ["status", "dueDate"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender_status", ["lenderId", "status"])
    .index("by_tool_status", ["toolId", "status"]),

  // Notifications waiting for n8n. The payload's shape is fixed here, so nothing beyond what
  // the email needs can be queued (docs/integrations/n8n-automation.md).
  outbox: defineTable({
    eventId: v.string(),
    eventType: v.union(
      v.literal("request.created"),
      v.literal("request.approved"),
      v.literal("request.declined"),
      v.literal("request.cancelled"),
    ),
    payload: v.object({
      toolName: v.string(),
      startDate: v.number(),
      endDate: v.number(),
      recipientFirstName: v.string(),
      recipientEmail: v.string(),
    }),
    status: v.union(v.literal("pending"), v.literal("delivered"), v.literal("failed")),
    attempts: v.number(),
    lastError: v.optional(v.string()),
    nextAttemptAt: v.number(),
    requestId: v.optional(v.id("requests")),
    loanId: v.optional(v.id("loans")),
    // Set when n8n acknowledged it; rows delivered before this field existed fall back to
    // their creation time in the activity timeline.
    deliveredAt: v.optional(v.number()),
  })
    .index("by_eventId", ["eventId"])
    // The sweep reads pending rows whose next attempt is due.
    .index("by_status_next", ["status", "nextAttemptAt"])
    // The admin view's failed notifications, newest queued first.
    .index("by_status", ["status"])
    // A request's emails, for its activity timeline.
    .index("by_request", ["requestId"]),

  automationEvents: defineTable({
    idempotencyKey: v.string(),
    kind: v.union(v.literal("request_notification"), v.literal("overdue_reminder")),
    status: v.union(v.literal("sent"), v.literal("failed")),
    channel: v.string(),
    loanId: v.optional(v.id("loans")),
    requestId: v.optional(v.id("requests")),
    occurredAt: v.number(),
    detail: v.optional(v.string()),
  })
    .index("by_key", ["idempotencyKey"])
    .index("by_loan", ["loanId"])
    .index("by_request", ["requestId"])
    // The admin Automations tab: reminders newest first, all or only the failed ones.
    .index("by_kind", ["kind"])
    .index("by_kind_status", ["kind", "status"]),
});
