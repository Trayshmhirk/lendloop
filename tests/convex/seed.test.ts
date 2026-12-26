import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import { startOfUtcDay } from "../../convex/lib/dates";
import { insertTool, setup, signUp, type TestBackend } from "./helpers";

const issuer = "https://clerk.test";
const users = {
  lender: { clerkUserId: "user_demo_ada", email: "ada+clerk_test@example.com", firstName: "Ada" },
  borrower: {
    clerkUserId: "user_demo_tunde",
    email: "tunde+clerk_test@example.com",
    firstName: "Tunde",
  },
  admin: { clerkUserId: "user_demo_kemi", email: "kemi+clerk_test@example.com", firstName: "Kemi" },
};
const emails = Object.values(users).map((user) => user.email);
const page = { numItems: 50, cursor: null };

const count = (t: TestBackend) =>
  t.run(async (ctx) => ({
    users: (await ctx.db.query("users").collect()).length,
    tools: (await ctx.db.query("tools").collect()).length,
    requests: (await ctx.db.query("requests").collect()).length,
    loans: (await ctx.db.query("loans").collect()).length,
  }));

beforeEach(() => {
  vi.stubEnv("CLERK_JWT_ISSUER_DOMAIN", issuer);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("seed.demo", () => {
  it("creates the three neighbours and a board with every kind of request and loan", async () => {
    const t = setup();
    expect(await t.mutation(internal.seed.demo, users)).toBe("seeded");

    expect(await count(t)).toEqual({ users: 3, tools: 10, requests: 4, loans: 3 });
    const state = await t.run(async (ctx) => ({
      requests: await ctx.db.query("requests").collect(),
      loans: await ctx.db.query("loans").collect(),
    }));
    expect(state.requests.map((request) => request.status).sort()).toEqual([
      "approved",
      "approved",
      "approved",
      "pending",
    ]);
    const today = startOfUtcDay(Date.now());
    const active = state.loans.filter((loan) => loan.status === "active");
    expect(active).toHaveLength(2);
    // One of the loans on the go is already overdue, so the reminder workflow has work to do.
    expect(active.filter((loan) => loan.dueDate < today)).toHaveLength(1);
  });

  it("signs a demo neighbour in as the row it made, keeping the seeded board", async () => {
    const t = setup();
    await t.mutation(internal.seed.demo, users);
    const tunde = t.withIdentity({
      tokenIdentifier: `${issuer}|user_demo_tunde`,
      subject: "user_demo_tunde",
      issuer,
      email: users.borrower.email,
      emailVerified: true,
      givenName: "Tunde",
    });
    await tunde.mutation(api.users.store, {});

    expect((await count(t)).users).toBe(3);
    const sent = await tunde.query(api.requests.listSent, { paginationOpts: page });
    expect(sent.page).toHaveLength(4);
  });

  it("changes nothing when run again", async () => {
    const t = setup();
    await t.mutation(internal.seed.demo, users);
    const before = await count(t);
    expect(await t.mutation(internal.seed.demo, users)).toBe("already seeded");
    expect(await count(t)).toEqual(before);
  });
});

describe("seed.reset", () => {
  it("removes the demo neighbours and what involves them, and nothing else", async () => {
    const t = setup();
    const bisi = await signUp(t, "Bisi");
    await insertTool(t, bisi.id, { name: "Bisi's own drill" });
    await t.mutation(internal.seed.demo, users);

    expect(await t.mutation(internal.seed.reset, { emails })).toEqual({ removed: 3 });
    expect(await count(t)).toEqual({ users: 1, tools: 1, requests: 0, loans: 0 });
    const [tool] = await t.run((ctx) => ctx.db.query("tools").collect());
    expect(tool.name).toBe("Bisi's own drill");
  });
});
