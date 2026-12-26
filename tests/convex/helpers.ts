import { convexTest } from "convex-test";
import rateLimiter from "@convex-dev/rate-limiter/test";
import { expect } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { ErrorCode } from "../../convex/lib/errors";
import schema from "../../convex/schema";

export const modules = import.meta.glob("../../convex/**/*.ts");

/** A fresh in-memory backend with the rate limiter component registered. */
export function setup() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}

export type TestBackend = ReturnType<typeof setup>;

export function identityFor(name: string) {
  return {
    tokenIdentifier: `https://clerk.test|user_${name.toLowerCase()}`,
    subject: `user_${name.toLowerCase()}`,
    issuer: "https://clerk.test",
    email: `${name.toLowerCase()}@example.com`,
    emailVerified: true,
    givenName: name,
  };
}

/** Signs a neighbour up the way the app does, then optionally makes them an admin. */
export async function signUp(t: TestBackend, name: string, { admin = false } = {}) {
  const as = t.withIdentity(identityFor(name));
  const id = (await as.mutation(api.users.store, {})) as Id<"users">;
  if (admin) {
    await t.run((ctx) => ctx.db.patch(id, { role: "admin" }));
  }
  return { id, as };
}

export const drill = {
  name: "Cordless drill",
  category: "power-tools",
  condition: "good",
  description: "18V with two batteries and a charger.",
} as const;

/** Inserts a tool directly, skipping the rate limit, for tests that need many. */
export async function insertTool(
  t: TestBackend,
  ownerId: Id<"users">,
  overrides: Partial<{
    name: string;
    category: (typeof drill)["category"] | "garden" | "camping";
    status: "available" | "on_loan" | "removed";
    createdAt: number;
  }> = {},
) {
  const now = overrides.createdAt ?? Date.now();
  return await t.run((ctx) =>
    ctx.db.insert("tools", {
      ownerId,
      name: overrides.name ?? drill.name,
      category: overrides.category ?? drill.category,
      condition: drill.condition,
      description: drill.description,
      status: overrides.status ?? "available",
      listed: (overrides.status ?? "available") !== "removed",
      createdAt: now,
      updatedAt: now,
    }),
  );
}

/** Asserts a call fails with one of our error codes. */
export async function expectAppError(promise: Promise<unknown>, code: ErrorCode) {
  await expect(promise).rejects.toMatchObject({ data: { code } });
}
