import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { expectAppError, insertTool, setup, signUp, type TestBackend } from "./helpers";

const page = { numItems: 50, cursor: null };
const today = () => startOfUtcDay(Date.now());

/** Days from today (UTC) to a request's start, and how many days it lasts. */
function dates(startInDays: number, days = 3) {
  const startDate = today() + startInDays * DAY;
  return { startDate, endDate: startDate + (days - 1) * DAY };
}

/** Ada lends a drill; Tunde and Bisi are neighbours; plus an admin. */
async function neighbourhood(t: TestBackend) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const bisi = await signUp(t, "Bisi");
  const admin = await signUp(t, "Admin", { admin: true });
  const toolId = await insertTool(t, ada.id);
  return { ada, tunde, bisi, admin, toolId };
}

const snapshot = (t: TestBackend) =>
  t.run(async (ctx) => ({
    requests: await ctx.db.query("requests").collect(),
    loans: await ctx.db.query("loans").collect(),
    tools: await ctx.db.query("tools").collect(),
    outbox: await ctx.db.query("outbox").collect(),
  }));

describe("signed out", () => {
  it("can't use any request function", async () => {
    const t = setup();
    const { ada, tunde, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    void ada;

    await expectAppError(
      t.mutation(api.requests.create, { toolId, ...dates(1) }),
      "UNAUTHENTICATED",
    );
    await expectAppError(t.mutation(api.requests.cancel, { requestId }), "UNAUTHENTICATED");
    await expectAppError(t.mutation(api.requests.approve, { requestId }), "UNAUTHENTICATED");
    await expectAppError(t.mutation(api.requests.decline, { requestId }), "UNAUTHENTICATED");
    await expectAppError(
      t.query(api.requests.listSent, { paginationOpts: page }),
      "UNAUTHENTICATED",
    );
    await expectAppError(
      t.query(api.requests.listIncoming, { paginationOpts: page, section: "waiting" }),
      "UNAUTHENTICATED",
    );
    await expectAppError(t.query(api.requests.myPendingToolIds, {}), "UNAUTHENTICATED");
  });
});

describe("requests.create", () => {
  it("records a pending request with the lender taken from the tool, and tells the lender", async () => {
    const t = setup();
    const { ada, tunde, toolId } = await neighbourhood(t);

    const requestId = await tunde.as.mutation(api.requests.create, {
      toolId,
      ...dates(1),
      note: "  Putting up   shelves. ",
    });

    const { requests, outbox } = await snapshot(t);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      _id: requestId,
      borrowerId: tunde.id,
      lenderId: ada.id,
      status: "pending",
      open: true,
      note: "Putting up shelves.",
    });

    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({
      eventType: "request.created",
      status: "pending",
      attempts: 0,
    });
    expect(Object.keys(outbox[0].payload).sort()).toEqual([
      "endDate",
      "recipientEmail",
      "recipientFirstName",
      "startDate",
      "toolName",
    ]);
    expect(outbox[0].payload).toMatchObject({
      recipientFirstName: "Ada",
      recipientEmail: "ada@example.com",
      toolName: "Cordless drill",
    });
    expect(JSON.stringify(outbox[0])).not.toContain("shelves");
  });

  it("accepts no lender or status from the client", async () => {
    const t = setup();
    const { tunde, bisi, toolId } = await neighbourhood(t);
    await expect(
      tunde.as.mutation(api.requests.create, {
        toolId,
        ...dates(1),
        lenderId: bisi.id,
      } as never),
    ).rejects.toThrow();
  });

  it("refuses your own tool, and tools that are on loan or removed", async () => {
    const t = setup();
    const { ada, tunde } = await neighbourhood(t);
    const own = await insertTool(t, ada.id, { name: "Ladder" });
    const onLoan = await insertTool(t, ada.id, { status: "on_loan" });
    const removed = await insertTool(t, ada.id, { status: "removed" });

    await expectAppError(
      ada.as.mutation(api.requests.create, { toolId: own, ...dates(1) }),
      "FORBIDDEN",
    );
    await expectAppError(
      tunde.as.mutation(api.requests.create, { toolId: onLoan, ...dates(1) }),
      "CONFLICT",
    );
    await expectAppError(
      tunde.as.mutation(api.requests.create, { toolId: removed, ...dates(1) }),
      "NOT_FOUND",
    );
    expect((await snapshot(t)).requests).toHaveLength(0);
  });

  it("enforces the date rules", async () => {
    const t = setup();
    const { tunde, toolId } = await neighbourhood(t);
    const create = (d: { startDate: number; endDate: number }) =>
      tunde.as.mutation(api.requests.create, { toolId, ...d });

    await expectAppError(create(dates(-2)), "INVALID"); // starts before yesterday
    await expectAppError(create({ startDate: today() + DAY, endDate: today() }), "INVALID");
    await expectAppError(create(dates(1, 31)), "INVALID"); // 31 days
    await expectAppError(
      create({ startDate: today() + 3_600_000, endDate: today() + DAY }),
      "INVALID",
    );
    await expectAppError(create(dates(400)), "INVALID"); // more than a year ahead

    // Yesterday in UTC is allowed (someone west of UTC), and so is exactly 30 days.
    const id = await create(dates(-1, 30));
    expect(id).toBeTruthy();
  });

  it("refuses a second pending request for the same tool, and a long note", async () => {
    const t = setup();
    const { tunde, toolId } = await neighbourhood(t);
    await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });

    await expectAppError(
      tunde.as.mutation(api.requests.create, { toolId, ...dates(10) }),
      "CONFLICT",
    );

    const t2 = setup();
    const n2 = await neighbourhood(t2);
    await expectAppError(
      n2.tunde.as.mutation(api.requests.create, {
        toolId: n2.toolId,
        ...dates(1),
        note: "n".repeat(201),
      }),
      "INVALID",
    );
  });

  it("allows five requests in a row, then rate-limits the sixth", async () => {
    const t = setup();
    const { ada, tunde } = await neighbourhood(t);
    const tools: Id<"tools">[] = [];
    for (let i = 0; i < 6; i++) tools.push(await insertTool(t, ada.id, { name: `Tool ${i}` }));

    for (const toolId of tools.slice(0, 5)) {
      await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    }
    await expectAppError(
      tunde.as.mutation(api.requests.create, { toolId: tools[5], ...dates(1) }),
      "RATE_LIMITED",
    );
  });
});

describe("requests.cancel", () => {
  it("lets the borrower withdraw a pending request and tells the lender", async () => {
    const t = setup();
    const { tunde, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });

    await tunde.as.mutation(api.requests.cancel, { requestId });
    const { requests, outbox } = await snapshot(t);
    expect(requests[0]).toMatchObject({ status: "cancelled", open: false });
    expect(outbox.map((row) => row.eventType)).toEqual(["request.created", "request.cancelled"]);

    await expectAppError(tunde.as.mutation(api.requests.cancel, { requestId }), "CONFLICT");
  });

  it("is refused to the lender and to strangers, changing nothing", async () => {
    const t = setup();
    const { ada, tunde, bisi, admin, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    const before = await snapshot(t);

    await expectAppError(ada.as.mutation(api.requests.cancel, { requestId }), "FORBIDDEN");
    await expectAppError(bisi.as.mutation(api.requests.cancel, { requestId }), "NOT_FOUND");
    await expectAppError(admin.as.mutation(api.requests.cancel, { requestId }), "NOT_FOUND");
    expect(await snapshot(t)).toEqual(before);
  });
});

describe("requests.approve", () => {
  it("approves, starts the loan, puts the tool on loan and declines overlapping requests", async () => {
    const t = setup();
    const { ada, tunde, bisi, toolId } = await neighbourhood(t);
    const carol = await signUp(t, "Carol");
    const mine = await tunde.as.mutation(api.requests.create, { toolId, ...dates(2, 3) });
    const overlapping = await bisi.as.mutation(api.requests.create, { toolId, ...dates(4, 3) });
    const later = await carol.as.mutation(api.requests.create, { toolId, ...dates(10, 2) });

    const loanId = await ada.as.mutation(api.requests.approve, { requestId: mine });

    const { requests, loans, tools, outbox } = await snapshot(t);
    const status = (id: Id<"requests">) => requests.find((r) => r._id === id)?.status;
    expect(status(mine)).toBe("approved");
    expect(status(overlapping)).toBe("declined");
    expect(status(later)).toBe("pending");
    expect(loans).toEqual([
      expect.objectContaining({
        _id: loanId,
        requestId: mine,
        status: "active",
        dueDate: dates(2, 3).endDate,
      }),
    ]);
    expect(tools[0].status).toBe("on_loan");

    const sent = outbox.slice(3).map((row) => [row.eventType, row.payload.recipientFirstName]);
    expect(sent).toEqual([
      ["request.approved", "Tunde"],
      ["request.declined", "Bisi"],
    ]);
  });

  it("is refused to the borrower, strangers and admins, changing nothing", async () => {
    const t = setup();
    const { tunde, bisi, admin, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    const before = await snapshot(t);

    await expectAppError(tunde.as.mutation(api.requests.approve, { requestId }), "FORBIDDEN");
    await expectAppError(bisi.as.mutation(api.requests.approve, { requestId }), "NOT_FOUND");
    await expectAppError(admin.as.mutation(api.requests.approve, { requestId }), "NOT_FOUND");
    await expectAppError(tunde.as.mutation(api.requests.decline, { requestId }), "FORBIDDEN");
    await expectAppError(admin.as.mutation(api.requests.decline, { requestId }), "NOT_FOUND");
    expect(await snapshot(t)).toEqual(before);
  });

  it("refuses stale requests: twice, after a decline, or while the tool is on loan", async () => {
    const t = setup();
    const { ada, tunde, bisi, toolId } = await neighbourhood(t);
    const first = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1, 2) });
    const second = await bisi.as.mutation(api.requests.create, { toolId, ...dates(20, 2) });
    const declined = await (async () => {
      const carol = await signUp(t, "Carol");
      return carol.as.mutation(api.requests.create, { toolId, ...dates(25, 2) });
    })();
    await ada.as.mutation(api.requests.decline, { requestId: declined });

    await ada.as.mutation(api.requests.approve, { requestId: first });
    const before = await snapshot(t);

    await expectAppError(ada.as.mutation(api.requests.approve, { requestId: first }), "CONFLICT");
    await expectAppError(
      ada.as.mutation(api.requests.approve, { requestId: declined }),
      "CONFLICT",
    );
    await expectAppError(ada.as.mutation(api.requests.approve, { requestId: second }), "CONFLICT");
    expect(await snapshot(t)).toEqual(before);
  });
});

describe("requests.decline", () => {
  it("declines a pending request and tells the borrower", async () => {
    const t = setup();
    const { ada, tunde, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });

    await ada.as.mutation(api.requests.decline, { requestId });
    const { requests, outbox, tools } = await snapshot(t);
    expect(requests[0]).toMatchObject({ status: "declined", open: false });
    expect(outbox.at(-1)).toMatchObject({
      eventType: "request.declined",
      payload: { recipientFirstName: "Tunde" },
    });
    expect(tools[0].status).toBe("available");

    await expectAppError(ada.as.mutation(api.requests.decline, { requestId }), "CONFLICT");
  });
});

describe("removing a tool", () => {
  it("declines its pending requests, whether the owner deletes it or an admin removes it", async () => {
    const t = setup();
    const { ada, tunde, bisi, admin, toolId } = await neighbourhood(t);
    const other = await insertTool(t, ada.id, { name: "Ladder" });
    await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    await bisi.as.mutation(api.requests.create, { toolId: other, ...dates(1) });

    await ada.as.mutation(api.tools.remove, { toolId });
    await admin.as.mutation(api.tools.adminRemove, { toolId: other, reason: "Unsafe listing" });

    const { requests, outbox } = await snapshot(t);
    expect(requests.map((r) => r.status)).toEqual(["declined", "declined"]);
    expect(outbox.filter((row) => row.eventType === "request.declined")).toHaveLength(2);
  });
});

describe("reading requests", () => {
  it("shows each person their own requests with first names only", async () => {
    const t = setup();
    const { ada, tunde, bisi, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, {
      toolId,
      ...dates(1),
      note: "This weekend",
    });

    const sent = await tunde.as.query(api.requests.listSent, { paginationOpts: page });
    expect(sent.page).toHaveLength(1);
    expect(sent.page[0]).toMatchObject({
      _id: requestId,
      lender: { firstName: "Ada" },
      borrower: { firstName: "Tunde" },
      tool: { name: "Cordless drill" },
      note: "This weekend",
      loan: null,
    });
    expect(JSON.stringify(sent)).not.toContain("@example.com");

    const waiting = await ada.as.query(api.requests.listIncoming, {
      paginationOpts: page,
      section: "waiting",
    });
    expect(waiting.page.map((r) => r._id)).toEqual([requestId]);

    // Someone else sees none of it.
    expect((await bisi.as.query(api.requests.listSent, { paginationOpts: page })).page).toEqual([]);
    expect(
      (await bisi.as.query(api.requests.listIncoming, { paginationOpts: page, section: "waiting" }))
        .page,
    ).toEqual([]);
  });

  it("moves a request through the lender's waiting, on-loan and past sections", async () => {
    const t = setup();
    const { ada, tunde, toolId } = await neighbourhood(t);
    const requestId = await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    const section = async (name: "waiting" | "on_loan" | "past") =>
      (
        await ada.as.query(api.requests.listIncoming, { paginationOpts: page, section: name })
      ).page.map((r) => r._id);

    expect([await section("waiting"), await section("on_loan"), await section("past")]).toEqual([
      [requestId],
      [],
      [],
    ]);

    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    expect([await section("waiting"), await section("on_loan"), await section("past")]).toEqual([
      [],
      [requestId],
      [],
    ]);

    await ada.as.mutation(api.loans.markReturned, { loanId });
    expect([await section("waiting"), await section("on_loan"), await section("past")]).toEqual([
      [],
      [],
      [requestId],
    ]);
  });

  it("lists the tools the caller is waiting to hear about", async () => {
    const t = setup();
    const { ada, tunde, toolId } = await neighbourhood(t);
    const other = await insertTool(t, ada.id, { name: "Ladder" });
    await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    const cancelled = await tunde.as.mutation(api.requests.create, { toolId: other, ...dates(1) });
    await tunde.as.mutation(api.requests.cancel, { requestId: cancelled });

    expect(await tunde.as.query(api.requests.myPendingToolIds, {})).toEqual([toolId]);
  });
});

describe("requests.waitingCount", () => {
  it("counts only pending requests on the caller's own tools", async () => {
    const t = setup();
    const { ada, tunde, bisi, toolId } = await neighbourhood(t);
    await expectAppError(t.query(api.requests.waitingCount, {}), "UNAUTHENTICATED");

    await tunde.as.mutation(api.requests.create, { toolId, ...dates(1) });
    const second = await bisi.as.mutation(api.requests.create, { toolId, ...dates(10) });
    expect(await ada.as.query(api.requests.waitingCount, {})).toBe(2);
    expect(await tunde.as.query(api.requests.waitingCount, {})).toBe(0);

    await ada.as.mutation(api.requests.decline, { requestId: second });
    expect(await ada.as.query(api.requests.waitingCount, {})).toBe(1);
  });
});
