import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");

const ada = {
  tokenIdentifier: "https://clerk.test|user_ada",
  subject: "user_ada",
  issuer: "https://clerk.test",
  email: "Ada@Example.com",
  emailVerified: true,
  givenName: "Ada",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("users.store", () => {
  it("refuses a caller with no identity", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.users.store, {})).rejects.toThrow();
  });

  it("creates the row from the verified identity, as a regular user", async () => {
    const t = convexTest(schema, modules);
    await t.withIdentity(ada).mutation(api.users.store, {});

    const rows = await t.run((ctx) => ctx.db.query("users").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      email: "ada@example.com",
      firstName: "Ada",
      role: "user",
      isTrustedLender: false,
    });
  });

  it("is idempotent: signing in again does not add a second row", async () => {
    const t = convexTest(schema, modules);
    const asAda = t.withIdentity(ada);
    const first = await asAda.mutation(api.users.store, {});
    const second = await asAda.mutation(api.users.store, {});

    expect(second).toEqual(first);
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(1);
  });

  it("keeps a stored first name when a token arrives without one", async () => {
    const t = convexTest(schema, modules);
    await t.withIdentity(ada).mutation(api.users.store, {});
    await t.withIdentity({ ...ada, givenName: undefined }).mutation(api.users.store, {});
    expect((await t.run((ctx) => ctx.db.query("users").first()))?.firstName).toBe("Ada");

    // A brand-new account with no name at all gets the placeholder.
    const eve = { ...ada, tokenIdentifier: "https://clerk.test|user_eve", givenName: undefined };
    await t.withIdentity(eve).mutation(api.users.store, {});
    const names = (await t.run((ctx) => ctx.db.query("users").collect())).map((u) => u.firstName);
    expect(names).toEqual(["Ada", "Neighbour"]);
  });

  it("grants admin only to a verified email listed in ADMIN_EMAILS", async () => {
    vi.stubEnv("ADMIN_EMAILS", "someone@else.com, ada@example.com");
    const t = convexTest(schema, modules);

    await t.withIdentity(ada).mutation(api.users.store, {});
    await t
      .withIdentity({
        ...ada,
        tokenIdentifier: "https://clerk.test|user_eve",
        emailVerified: false,
      })
      .mutation(api.users.store, {});

    const roles = (await t.run((ctx) => ctx.db.query("users").collect())).map((u) => u.role);
    expect(roles).toEqual(["admin", "user"]);
  });
});

describe("users.store with an incomplete token", () => {
  it("fails closed when the token carries no email or verification claim", async () => {
    vi.stubEnv("ADMIN_EMAILS", "ada@example.com");
    const t = convexTest(schema, modules);
    const bare = { tokenIdentifier: ada.tokenIdentifier, subject: ada.subject, issuer: ada.issuer };

    await t.withIdentity(bare).mutation(api.users.store, {});
    await t
      .withIdentity({
        ...ada,
        tokenIdentifier: "https://clerk.test|user_ada2",
        emailVerified: undefined,
      })
      .mutation(api.users.store, {});

    const roles = (await t.run((ctx) => ctx.db.query("users").collect())).map((u) => u.role);
    expect(roles).toEqual(["user", "user"]);
  });
});

describe("users.me", () => {
  it("returns null when signed out", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(api.users.me, {})).toBeNull();
  });

  it("never returns the email or token identifier", async () => {
    const t = convexTest(schema, modules);
    const asAda = t.withIdentity(ada);
    await asAda.mutation(api.users.store, {});

    const me = await asAda.query(api.users.me, {});
    expect(me).toMatchObject({ firstName: "Ada", role: "user" });
    expect(me).not.toHaveProperty("email");
    expect(me).not.toHaveProperty("tokenIdentifier");
  });
});
