import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { expectAppError, insertTool, setup, signUp, type TestBackend } from "./helpers";

const page = { numItems: 50, cursor: null };

/** Ada lends, Tunde borrows, plus an admin. */
async function neighbourhood(t: TestBackend) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const admin = await signUp(t, "Admin", { admin: true });
  return { ada, tunde, admin };
}

describe("admin functions refuse everyone but admins", () => {
  it("refuses signed-out callers and neighbours", async () => {
    const t = setup();
    const { ada, tunde } = await neighbourhood(t);
    const calls = [
      (as: TestBackend | typeof ada.as) =>
        as.query(api.tools.adminList, { paginationOpts: page, show: "listed" }),
      (as: TestBackend | typeof ada.as) => as.query(api.users.list, { paginationOpts: page }),
      (as: TestBackend | typeof ada.as) =>
        as.mutation(api.users.setTrusted, { userId: tunde.id, trusted: true }),
    ];
    for (const call of calls) {
      await expectAppError(call(t), "UNAUTHENTICATED");
      await expectAppError(call(ada.as), "FORBIDDEN");
    }
    expect((await t.run((ctx) => ctx.db.get(tunde.id)))?.isTrustedLender).toBe(false);
  });
});

describe("tools.adminList", () => {
  it("shows listed tools, and removed ones with who removed them and why", async () => {
    const t = setup();
    const { ada, admin } = await neighbourhood(t);
    const keep = await insertTool(t, ada.id, { name: "Ladder" });
    const gone = await insertTool(t, ada.id, { name: "Old drill" });
    await admin.as.mutation(api.tools.adminRemove, { toolId: gone, reason: "Unsafe listing" });

    const listed = await admin.as.query(api.tools.adminList, {
      paginationOpts: page,
      show: "listed",
    });
    expect(listed.page.map((tool) => tool._id)).toEqual([keep]);
    expect(listed.page[0]).toMatchObject({ lender: { firstName: "Ada" }, removal: null });

    const removed = await admin.as.query(api.tools.adminList, {
      paginationOpts: page,
      show: "removed",
    });
    expect(removed.page.map((tool) => tool._id)).toEqual([gone]);
    expect(removed.page[0].removal).toMatchObject({
      reason: "Unsafe listing",
      byFirstName: "Admin",
    });
    expect(JSON.stringify([listed, removed])).not.toContain("@example.com");
  });
});

describe("admin All views", () => {
  it("lists every tool, listed and removed, newest first", async () => {
    const t = setup();
    const { ada, admin } = await neighbourhood(t);
    const older = await insertTool(t, ada.id, { name: "Ladder", createdAt: 1 });
    const removed = await insertTool(t, ada.id, { name: "Gone", status: "removed", createdAt: 2 });
    const { page: all } = await admin.as.query(api.tools.adminList, {
      paginationOpts: page,
      show: "all",
    });
    expect(all.map((tool) => tool._id)).toEqual([removed, older]);
  });

  it("lists every loan, open and returned", async () => {
    const t = setup();
    const { ada, tunde, admin } = await neighbourhood(t);
    const startDate = startOfUtcDay(Date.now()) + DAY;
    const loanFor = async (name: string) => {
      const toolId = await insertTool(t, ada.id, { name });
      const requestId = await tunde.as.mutation(api.requests.create, {
        toolId,
        startDate,
        endDate: startDate,
      });
      return await ada.as.mutation(api.requests.approve, { requestId });
    };
    const returned = await loanFor("Ladder");
    await ada.as.mutation(api.loans.markReturned, { loanId: returned });
    const open = await loanFor("Spade");

    const { page: all } = await admin.as.query(api.loans.listAll, {
      paginationOpts: page,
      filter: "all",
    });
    expect(all.map((loan) => loan._id)).toEqual([open, returned]);
  });
});

describe("users.list", () => {
  it("counts each neighbour's listed tools and completed loans, with no emails", async () => {
    const t = setup();
    const { ada, tunde, admin } = await neighbourhood(t);
    const toolId = await insertTool(t, ada.id, { name: "Ladder" });
    await insertTool(t, ada.id, { name: "Spade" });
    await insertTool(t, ada.id, { name: "Gone", status: "removed" });

    const startDate = startOfUtcDay(Date.now()) + DAY;
    const requestId = await tunde.as.mutation(api.requests.create, {
      toolId,
      startDate,
      endDate: startDate,
    });
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    await ada.as.mutation(api.loans.markReturned, { loanId });

    const { page: neighbours } = await admin.as.query(api.users.list, { paginationOpts: page });
    const row = (name: string) => neighbours.find((n) => n.firstName === name);
    expect(row("Ada")).toMatchObject({ toolsListed: 2, loansCompleted: 1, isAdmin: false });
    expect(row("Tunde")).toMatchObject({ toolsListed: 0, loansCompleted: 0 });
    expect(row("Admin")).toMatchObject({ isAdmin: true });
    expect(JSON.stringify(neighbours)).not.toContain("@example.com");
  });

  it("caps the counts so a page reads a bounded number of rows", async () => {
    const t = setup();
    const { ada, admin } = await neighbourhood(t);
    for (let i = 0; i < 105; i++) {
      await insertTool(t, ada.id, { name: `Tool ${i}` });
    }
    const { page: neighbours } = await admin.as.query(api.users.list, { paginationOpts: page });
    expect(neighbours.find((n) => n.firstName === "Ada")?.toolsListed).toBe(100);
  });
});

describe("users.setTrusted", () => {
  it("records who marked the lender, and shows the badge on their tools", async () => {
    const t = setup();
    const { ada, tunde, admin } = await neighbourhood(t);
    await insertTool(t, ada.id, { name: "Ladder" });

    await admin.as.mutation(api.users.setTrusted, { userId: ada.id, trusted: true });
    const stored = await t.run((ctx) => ctx.db.get(ada.id));
    expect(stored).toMatchObject({ isTrustedLender: true, trustedBy: admin.id });
    expect(stored?.trustedAt).toBeTypeOf("number");

    const { page: tools } = await tunde.as.query(api.tools.listAll, { paginationOpts: page });
    expect(tools[0].lender).toEqual({ firstName: "Ada", isTrusted: true });

    const { page: neighbours } = await admin.as.query(api.users.list, { paginationOpts: page });
    expect(neighbours.find((n) => n.firstName === "Ada")?.trust).toMatchObject({
      byFirstName: "Admin",
    });
  });

  it("changes nothing when the value is already set", async () => {
    const t = setup();
    const { ada, admin } = await neighbourhood(t);
    await admin.as.mutation(api.users.setTrusted, { userId: ada.id, trusted: false });
    const stored = await t.run((ctx) => ctx.db.get(ada.id));
    expect(stored?.trustedAt).toBeUndefined();
  });
});
