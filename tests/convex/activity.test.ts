import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { expectAppError, insertTool, setup, signUp, type TestBackend } from "./helpers";

const MINUTE = 60 * 1000;
const page = { numItems: 50, cursor: null };

/** n8n answering every delivery with `status`. */
function stubN8n(status: number) {
  vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "https://n8n.test/webhook/lendloop-request");
  vi.stubEnv("CONVEX_TO_N8N_SECRET", "c".repeat(64));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status })),
  );
}

const runEverything = (t: TestBackend) => t.finishAllScheduledFunctions(vi.runAllTimers);

/** Tunde asks Ada for her drill. */
async function request(t: TestBackend) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const toolId = await insertTool(t, ada.id);
  const startDate = startOfUtcDay(Date.now()) + DAY;
  const requestId = await tunde.as.mutation(api.requests.create, {
    toolId,
    startDate,
    endDate: startDate + DAY,
  });
  return { ada, tunde, toolId, requestId };
}

/** Moves the loan's due date back so it's `days` overdue. */
function makeOverdue(t: TestBackend, loanId: Id<"loans">, days = 3) {
  return t.run((ctx) =>
    ctx.db.patch("loans", loanId, { dueDate: startOfUtcDay(Date.now()) - days * DAY }),
  );
}

function insertReminder(t: TestBackend, loanId: Id<"loans">, status: "sent" | "failed") {
  return t.run((ctx) =>
    ctx.db.insert("automationEvents", {
      idempotencyKey: `overdue:${loanId}:${new Date().toISOString().slice(0, 10)}`,
      kind: "overdue_reminder",
      status,
      channel: "email",
      loanId,
      occurredAt: Date.now(),
    }),
  );
}

const texts = (entries: { text: string }[]) => entries.map((entry) => entry.text);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("activity.forRequest", () => {
  it("shows the borrower and the lender the same timeline, newest first", async () => {
    const t = setup();
    stubN8n(200);
    const { ada, tunde, requestId } = await request(t);
    await runEverything(t);
    vi.advanceTimersByTime(MINUTE);
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    await runEverything(t);
    vi.advanceTimersByTime(MINUTE);
    await ada.as.mutation(api.loans.markReturned, { loanId });

    const expected = [
      "Marked as returned by Ada",
      "Approval email sent to Tunde",
      "Request approved by Ada",
      "Request email sent to Ada",
      "Borrow request sent by Tunde",
    ];
    for (const viewer of [tunde, ada]) {
      const entries = await viewer.as.query(api.activity.forRequest, { requestId });
      expect(texts(entries)).toEqual(expected);
      expect(entries.every((entry) => !entry.failed)).toBe(true);
      // First names only: nothing that looks like an address.
      expect(JSON.stringify(entries)).not.toContain("@");
    }
  });

  it("records when each email was delivered", async () => {
    const t = setup();
    stubN8n(200);
    const { requestId } = await request(t);
    await runEverything(t);
    const [row] = await t.run((ctx) =>
      ctx.db
        .query("outbox")
        .withIndex("by_request", (q) => q.eq("requestId", requestId))
        .collect(),
    );
    expect(row.deliveredAt).toBeTypeOf("number");
  });

  it("says how an email that hasn't gone through is doing, in overdue colours", async () => {
    const t = setup();
    const { tunde, requestId } = await request(t);
    const outbox = () =>
      t.run(
        async (ctx) =>
          (
            await ctx.db
              .query("outbox")
              .withIndex("by_request", (q) => q.eq("requestId", requestId))
              .collect()
          )[0],
      );
    const emailEntry = async () =>
      (await tunde.as.query(api.activity.forRequest, { requestId }))[0];

    // n8n isn't configured, so the row waits without an attempt.
    expect(await emailEntry()).toMatchObject({
      text: "Request email to Ada is on its way",
      failed: false,
    });

    const row = await outbox();
    await t.run((ctx) => ctx.db.patch("outbox", row._id, { attempts: 2, lastError: "HTTP 530" }));
    expect(await emailEntry()).toMatchObject({
      text: "Request email to Ada didn't go through yet. It will retry automatically.",
      failed: true,
    });

    await t.run((ctx) => ctx.db.patch("outbox", row._id, { status: "failed", attempts: 5 }));
    expect(await emailEntry()).toMatchObject({
      text: "Request email to Ada couldn't be sent.",
      failed: true,
    });
  });

  it("lists the loan's reminders, a failed one in overdue colours", async () => {
    const t = setup();
    const { ada, tunde, requestId } = await request(t);
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    await makeOverdue(t, loanId);
    vi.advanceTimersByTime(MINUTE);
    await insertReminder(t, loanId, "failed");
    vi.advanceTimersByTime(MINUTE);
    await t.run((ctx) =>
      ctx.db.insert("automationEvents", {
        idempotencyKey: `overdue:${loanId}:2026-12-26`,
        kind: "overdue_reminder",
        status: "sent",
        channel: "email",
        loanId,
        occurredAt: Date.now(),
      }),
    );

    const entries = await tunde.as.query(api.activity.forRequest, { requestId });
    expect(entries.slice(0, 2)).toMatchObject([
      { text: "Reminder email sent to Tunde", failed: false },
      { text: "Reminder failed to send. It will retry automatically.", failed: true },
    ]);
  });

  it("names nobody for a decline, since the app can decline too", async () => {
    const t = setup();
    const { ada, tunde, requestId } = await request(t);
    await ada.as.mutation(api.requests.decline, { requestId });
    const entries = await tunde.as.query(api.activity.forRequest, { requestId });
    expect(texts(entries)).toContain("Request declined");
  });

  it("names an admin who closed the loan as an admin, not by name", async () => {
    const t = setup();
    const { ada, tunde, requestId } = await request(t);
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    const admin = await signUp(t, "Bisi", { admin: true });
    vi.advanceTimersByTime(MINUTE);
    await admin.as.mutation(api.loans.markReturned, { loanId });
    const [latest] = await tunde.as.query(api.activity.forRequest, { requestId });
    expect(latest.text).toBe("Marked as returned by an admin");
  });

  it("is refused to signed-out callers, and hides the request from strangers", async () => {
    const t = setup();
    const { requestId } = await request(t);
    const stranger = await signUp(t, "Kemi");
    const admin = await signUp(t, "Bisi", { admin: true });

    await expectAppError(t.query(api.activity.forRequest, { requestId }), "UNAUTHENTICATED");
    await expectAppError(stranger.as.query(api.activity.forRequest, { requestId }), "NOT_FOUND");
    expect(await admin.as.query(api.activity.forRequest, { requestId })).not.toHaveLength(0);
  });
});

describe("the latest reminder on request lists", () => {
  it("appears on an overdue loan, for the borrower and the lender", async () => {
    const t = setup();
    const { ada, tunde, requestId } = await request(t);
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    await makeOverdue(t, loanId);
    await insertReminder(t, loanId, "sent");

    const [sent] = (await tunde.as.query(api.requests.listSent, { paginationOpts: page })).page;
    expect(sent.loan?.lastReminder).toMatchObject({ status: "sent" });
    const [incoming] = (
      await ada.as.query(api.requests.listIncoming, { paginationOpts: page, section: "on_loan" })
    ).page;
    expect(incoming.loan?.lastReminder).toMatchObject({ status: "sent" });
  });

  it("isn't read for a loan that isn't overdue", async () => {
    const t = setup();
    const { ada, tunde, requestId } = await request(t);
    const loanId = await ada.as.mutation(api.requests.approve, { requestId });
    await insertReminder(t, loanId, "sent");

    const [sent] = (await tunde.as.query(api.requests.listSent, { paginationOpts: page })).page;
    expect(sent.loan?.overdue).toBe(false);
    expect(sent.loan?.lastReminder).toBeNull();
  });
});
