import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { expectAppError, insertTool, setup, signUp, type TestBackend } from "./helpers";

const page = { numItems: 50, cursor: null };

/** Ada lends her drill to Tunde: an approved request and an active loan. */
async function activeLoan(t: TestBackend, { startInDays = 1, days = 3 } = {}) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const toolId = await insertTool(t, ada.id);
  const startDate = startOfUtcDay(Date.now()) + startInDays * DAY;
  const requestId = await tunde.as.mutation(api.requests.create, {
    toolId,
    startDate,
    endDate: startDate + (days - 1) * DAY,
  });
  const loanId = await ada.as.mutation(api.requests.approve, { requestId });
  return { ada, tunde, toolId, requestId, loanId };
}

describe("loans.markReturned", () => {
  it("lets the lender close the loan, recording who, and frees the tool", async () => {
    const t = setup();
    const { ada, toolId, requestId, loanId } = await activeLoan(t);

    await ada.as.mutation(api.loans.markReturned, { loanId });
    const state = await t.run(async (ctx) => ({
      loan: await ctx.db.get(loanId),
      tool: await ctx.db.get(toolId),
      request: await ctx.db.get(requestId),
    }));
    expect(state.loan).toMatchObject({ status: "returned", returnedBy: ada.id });
    expect(state.loan?.returnedAt).toBeTypeOf("number");
    expect(state.tool?.status).toBe("available");
    expect(state.request?.open).toBe(false);

    await expectAppError(ada.as.mutation(api.loans.markReturned, { loanId }), "CONFLICT");
  });

  it("lets an admin close a loan for a lender, recording the admin", async () => {
    const t = setup();
    const { loanId } = await activeLoan(t);
    const admin = await signUp(t, "Admin", { admin: true });

    await admin.as.mutation(api.loans.markReturned, { loanId });
    expect(await t.run((ctx) => ctx.db.get(loanId))).toMatchObject({
      status: "returned",
      returnedBy: admin.id,
    });
  });

  it("is refused to the borrower and to strangers, changing nothing", async () => {
    const t = setup();
    const { tunde, loanId } = await activeLoan(t);
    const bisi = await signUp(t, "Bisi");
    const before = await t.run((ctx) => ctx.db.get(loanId));

    await expectAppError(tunde.as.mutation(api.loans.markReturned, { loanId }), "FORBIDDEN");
    await expectAppError(bisi.as.mutation(api.loans.markReturned, { loanId }), "NOT_FOUND");
    expect(await t.run((ctx) => ctx.db.get(loanId))).toEqual(before);
  });

  it("keeps a removed tool removed when its loan is returned", async () => {
    const t = setup();
    const { ada, toolId, loanId } = await activeLoan(t);
    const admin = await signUp(t, "Admin", { admin: true });

    await admin.as.mutation(api.tools.adminRemove, { toolId, reason: "Unsafe listing" });
    await ada.as.mutation(api.loans.markReturned, { loanId });
    expect((await t.run((ctx) => ctx.db.get(toolId)))?.status).toBe("removed");
  });
});

describe("loans.listAll", () => {
  it("is for admins only", async () => {
    const t = setup();
    const { ada, tunde } = await activeLoan(t);
    for (const caller of [ada.as, tunde.as]) {
      await expectAppError(
        caller.query(api.loans.listAll, { paginationOpts: page, filter: "active" }),
        "FORBIDDEN",
      );
    }
  });

  it("flags a loan due yesterday as overdue, and one due today as not", async () => {
    const t = setup();
    const { loanId } = await activeLoan(t, { startInDays: -1, days: 1 }); // due yesterday
    const admin = await signUp(t, "Admin", { admin: true });
    const list = (filter: "active" | "overdue" | "returned") =>
      admin.as.query(api.loans.listAll, { paginationOpts: page, filter });

    const overdue = await list("overdue");
    expect(overdue.page.map((loan) => loan._id)).toEqual([loanId]);
    expect(overdue.page[0]).toMatchObject({
      overdue: true,
      borrower: { firstName: "Tunde" },
      lender: { firstName: "Ada" },
    });
    expect(JSON.stringify(overdue)).not.toContain("@example.com");

    await t.run((ctx) => ctx.db.patch(loanId, { dueDate: startOfUtcDay(Date.now()) }));
    expect((await list("overdue")).page).toEqual([]);
    expect((await list("active")).page[0].overdue).toBe(false);
  });
});
