import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, env } from "./_generated/server";
import { getCurrentUser, requireAdmin } from "./lib/auth";
import { appError } from "./lib/errors";
import { boundedPage } from "./lib/paging";

function adminEmails(): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Creates or refreshes the caller's user row after sign-in. Takes no arguments on purpose:
 * the email, first name and role all come from the verified Clerk identity and ADMIN_EMAILS.
 * The admin role needs an email the token marks as verified; a missing claim counts as
 * unverified, so a misconfigured token fails closed. The claims (email, email_verified,
 * given_name) are added to the Clerk session token; see docs/architecture/authorization.md.
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("store called without a signed-in user");
    }

    const email = (identity.email ?? "").toLowerCase();
    // First names only, by design: the token carries no last or full name.
    const givenName = identity.givenName?.trim();
    const role =
      email && identity.emailVerified === true && adminEmails().has(email) ? "admin" : "user";

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    // A token without a first name keeps the stored one: one odd sign-in mustn't erase it.
    const firstName = givenName || existing?.firstName || "Neighbour";

    if (existing) {
      if (existing.email !== email || existing.firstName !== firstName || existing.role !== role) {
        await ctx.db.patch(existing._id, { email, firstName, role });
      }
      return existing._id;
    }

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      email,
      firstName,
      role,
      isTrustedLender: false,
      createdAt: Date.now(),
    });
  },
});

/** The caller's own profile, without the email or token: the UI needs nothing more. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      firstName: user.firstName,
      role: user.role,
      isTrustedLender: user.isTrustedLender,
    };
  },
});

/** A neighbour as an admin sees them: first name, standing and lending record. No email. */
export type NeighbourView = {
  _id: Id<"users">;
  firstName: string;
  isAdmin: boolean;
  isTrustedLender: boolean;
  trust: { at: number; byFirstName: string } | null;
  joinedAt: number;
  toolsListed: number;
  loansCompleted: number;
};

/** Counts above this are shown as "99+"; each count reads at most this many index entries. */
const COUNT_CAP = 99;

/**
 * Admin: every neighbour, newest first, with how many tools they list and loans they have
 * completed. Counted when shown, through indexes, capped, so a page costs a bounded number of
 * reads and there are no counters to keep in sync.
 */
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const result = await ctx.db.query("users").order("desc").paginate(boundedPage(paginationOpts));

    const page: NeighbourView[] = [];
    for (const user of result.page) {
      const [tools, loans] = await Promise.all([
        ctx.db
          .query("tools")
          .withIndex("by_owner_listed", (q) => q.eq("ownerId", user._id).eq("listed", true))
          .take(COUNT_CAP + 1),
        ctx.db
          .query("loans")
          .withIndex("by_lender_status", (q) => q.eq("lenderId", user._id).eq("status", "returned"))
          .take(COUNT_CAP + 1),
      ]);
      const truster = user.trustedBy ? await ctx.db.get(user.trustedBy) : null;
      page.push({
        _id: user._id,
        firstName: user.firstName,
        isAdmin: user.role === "admin",
        isTrustedLender: user.isTrustedLender,
        trust: user.trustedAt
          ? { at: user.trustedAt, byFirstName: truster?.firstName ?? "An admin" }
          : null,
        joinedAt: user.createdAt,
        toolsListed: tools.length,
        loansCompleted: loans.length,
      });
    }
    return { ...result, page };
  },
});

/** Admin: mark or unmark a neighbour as a trusted lender, recording who and when. */
export const setTrusted = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    const admin = await requireAdmin(ctx);
    const user = await ctx.db.get(userId);
    if (!user) {
      throw appError("NOT_FOUND", "That neighbour's account doesn't exist anymore.");
    }
    if (user.isTrustedLender === trusted) return;
    await ctx.db.patch(userId, {
      isTrustedLender: trusted,
      trustedAt: Date.now(),
      trustedBy: admin._id,
    });
  },
});
