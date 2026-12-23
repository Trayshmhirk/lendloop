import { mutation, query, env } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";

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
