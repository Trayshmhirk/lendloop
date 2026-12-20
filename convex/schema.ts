import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// docs/architecture/data-model.md. Tools, requests, loans and the outbox arrive with the items
// that use them.
export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    email: v.string(),
    firstName: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    isTrustedLender: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),
});
