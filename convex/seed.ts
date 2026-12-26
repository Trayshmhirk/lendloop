import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { env, internalMutation, type MutationCtx } from "./_generated/server";
import { DAY, startOfUtcDay } from "./lib/dates";

/*
 * Demo data for reviewers (`npm run seed`, scripts/seed.mjs): three disposable neighbours and a
 * board that already has a pending request, a loan on the go, an overdue loan and a returned
 * one, so every screen and the reminder workflow have something to show. Internal only: run
 * through `npx convex run`, never callable from a browser.
 *
 * The neighbours are real Clerk users (created by the script, with `+clerk_test` addresses), so
 * reviewers can sign in as them. Their rows here carry the same token identifier a sign-in
 * produces, and their role is left to sign-in, which applies ADMIN_EMAILS as it does for anyone.
 */

const demoUser = v.object({ clerkUserId: v.string(), email: v.string(), firstName: v.string() });

type Tool = Pick<Doc<"tools">, "name" | "category" | "condition" | "description">;

const LENDER_TOOLS: Tool[] = [
  {
    name: "Cordless drill",
    category: "power-tools",
    condition: "good",
    description: "18V with two batteries, a charger and a set of wood and masonry bits.",
  },
  {
    name: "Extension ladder",
    category: "hand-tools",
    condition: "good",
    description: "Reaches about 6 metres. Heavy, so bring a second pair of hands.",
  },
  {
    name: "Hedge trimmer",
    category: "garden",
    condition: "fair",
    description: "Electric, 50 cm blade, with a 15 metre cable.",
  },
  {
    name: "Pressure washer",
    category: "cleaning",
    condition: "good",
    description: "Patio and car nozzles included. Needs an outside tap.",
  },
  {
    name: "Socket set",
    category: "hand-tools",
    condition: "worn",
    description: "Metric and imperial, in a metal case. A couple of sizes are missing.",
  },
  {
    name: "Four-person tent",
    category: "camping",
    condition: "good",
    description: "Pitches in about ten minutes. Pegs, poles and a footprint in the bag.",
  },
  {
    name: "Stand mixer",
    category: "kitchen",
    condition: "new",
    description: "Comes with the whisk, the paddle and the dough hook.",
  },
];

const BORROWER_TOOLS: Tool[] = [
  {
    name: "Wheelbarrow",
    category: "garden",
    condition: "fair",
    description: "Steel tray, pneumatic tyre. Rinse it before you bring it back, please.",
  },
  {
    name: "Circular saw",
    category: "power-tools",
    condition: "good",
    description: "185 mm blade with a guide rail. Goggles included.",
  },
  {
    name: "Folding table",
    category: "other",
    condition: "good",
    description: "Seats six. Handy for parties and car-boot sales.",
  },
];

/** The demo neighbour's row, created or refreshed, keyed by the token a sign-in would carry. */
async function upsertUser(ctx: MutationCtx, user: typeof demoUser.type, now: number) {
  const tokenIdentifier = `${env.CLERK_JWT_ISSUER_DOMAIN}|${user.clerkUserId}`;
  const existing = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier))
    .unique();
  if (existing) return existing._id;
  return await ctx.db.insert("users", {
    tokenIdentifier,
    email: user.email.toLowerCase(),
    firstName: user.firstName,
    role: "user",
    isTrustedLender: false,
    createdAt: now,
  });
}

/**
 * Creates the demo neighbours and their board. Safe to run again: the neighbours are found by
 * their token, and the board is only created while the lender has no listings yet.
 */
export const demo = internalMutation({
  args: { lender: demoUser, borrower: demoUser, admin: demoUser },
  handler: async (ctx, { lender, borrower, admin }) => {
    const now = Date.now();
    const today = startOfUtcDay(now);
    const lenderId = await upsertUser(ctx, lender, now);
    const borrowerId = await upsertUser(ctx, borrower, now);
    await upsertUser(ctx, admin, now);

    const alreadySeeded = await ctx.db
      .query("tools")
      .withIndex("by_owner_listed", (q) => q.eq("ownerId", lenderId))
      .first();
    if (alreadySeeded) return "already seeded" as const;

    await ctx.db.patch("users", lenderId, { isTrustedLender: true });

    const addTool = (ownerId: Id<"users">, tool: Tool, ageInDays: number) =>
      ctx.db.insert("tools", {
        ownerId,
        ...tool,
        status: "available",
        listed: true,
        createdAt: now - ageInDays * DAY,
        updatedAt: now - ageInDays * DAY,
      });
    const tools: Id<"tools">[] = [];
    for (const [i, tool] of LENDER_TOOLS.entries())
      tools.push(await addTool(lenderId, tool, 20 - i));
    for (const [i, tool] of BORROWER_TOOLS.entries()) await addTool(borrowerId, tool, 10 - i);
    const [, ladder, hedgeTrimmer, pressureWasher, socketSet] = tools;

    /** A request from the borrower to the lender, over whole days relative to today. */
    const request = (
      toolId: Id<"tools">,
      startInDays: number,
      endInDays: number,
      status: Doc<"requests">["status"],
      note?: string,
    ) =>
      ctx.db.insert("requests", {
        toolId,
        borrowerId,
        lenderId,
        startDate: today + startInDays * DAY,
        endDate: today + endInDays * DAY,
        note,
        status,
        open: status === "pending",
        createdAt: now - (2 - startInDays) * DAY,
        decidedAt: status === "pending" ? undefined : now - (1 - startInDays) * DAY,
      });

    /** An approved request and its loan; the tool is on loan until the loan is returned. */
    const loan = async (
      toolId: Id<"tools">,
      startInDays: number,
      dueInDays: number,
      returned: boolean,
    ) => {
      const requestId = await request(toolId, startInDays, dueInDays, "approved");
      if (!returned) {
        await ctx.db.patch("requests", requestId, { open: true });
        await ctx.db.patch("tools", toolId, { status: "on_loan" });
      }
      await ctx.db.insert("loans", {
        requestId,
        toolId,
        borrowerId,
        lenderId,
        startDate: today + startInDays * DAY,
        dueDate: today + dueInDays * DAY,
        status: returned ? "returned" : "active",
        returnedAt: returned ? now + dueInDays * DAY : undefined,
        returnedBy: returned ? lenderId : undefined,
      });
    };

    await request(hedgeTrimmer, 1, 3, "pending", "The hedge out front has gone wild.");
    await loan(ladder, -2, 3, false);
    await loan(pressureWasher, -7, -3, false);
    await loan(socketSet, -10, -6, true);
    return "seeded" as const;
  },
});

/**
 * Removes the demo neighbours and everything that involves them: their listings, the requests
 * and loans on either side, and the notifications and reminder records those caused. Nothing
 * that doesn't touch a demo neighbour is read or changed.
 */
export const reset = internalMutation({
  args: { emails: v.array(v.string()) },
  handler: async (ctx, { emails }) => {
    let removed = 0;
    for (const email of emails) {
      const users = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", email.toLowerCase()))
        .take(10);
      for (const user of users) {
        const requests = [
          ...(await ctx.db
            .query("requests")
            .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
            .take(500)),
          ...(await ctx.db
            .query("requests")
            .withIndex("by_lender_open", (q) => q.eq("lenderId", user._id))
            .take(500)),
        ];
        for (const request of requests) {
          const loan = await ctx.db
            .query("loans")
            .withIndex("by_request", (q) => q.eq("requestId", request._id))
            .unique();
          if (loan) {
            const reminders = await ctx.db
              .query("automationEvents")
              .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
              .take(100);
            for (const reminder of reminders) await ctx.db.delete("automationEvents", reminder._id);
            await ctx.db.delete("loans", loan._id);
          }
          const notifications = await ctx.db
            .query("outbox")
            .withIndex("by_request", (q) => q.eq("requestId", request._id))
            .take(100);
          for (const row of notifications) await ctx.db.delete("outbox", row._id);
          const events = await ctx.db
            .query("automationEvents")
            .withIndex("by_request", (q) => q.eq("requestId", request._id))
            .take(100);
          for (const event of events) await ctx.db.delete("automationEvents", event._id);
          // The same request can come up twice (borrower and lender are both demo neighbours).
          if (await ctx.db.get("requests", request._id)) {
            await ctx.db.delete("requests", request._id);
          }
        }
        const tools = await ctx.db
          .query("tools")
          .withIndex("by_owner_listed", (q) => q.eq("ownerId", user._id))
          .take(500);
        for (const tool of tools) await ctx.db.delete("tools", tool._id);
        await ctx.db.delete("users", user._id);
        removed++;
      }
    }
    return { removed };
  },
});
