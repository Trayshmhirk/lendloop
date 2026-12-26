import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import { expectAppError, insertTool, setup, signUp, type TestBackend } from "./helpers";

const page = { numItems: 50, cursor: null };

/** An outbox row written directly, in whatever state the test needs. */
function insertRow(
  t: TestBackend,
  fields: Partial<{
    status: "pending" | "delivered" | "failed";
    attempts: number;
    lastError: string;
  }>,
) {
  return t.run((ctx) =>
    ctx.db.insert("outbox", {
      eventId: crypto.randomUUID(),
      eventType: "request.approved",
      payload: {
        toolName: "Cordless drill",
        startDate: 0,
        endDate: DAY,
        recipientFirstName: "Tunde",
        recipientEmail: "tunde@example.com",
      },
      status: fields.status ?? "pending",
      attempts: fields.attempts ?? 0,
      lastError: fields.lastError,
      nextAttemptAt: Date.now(),
    }),
  );
}

/** Ada lends her drill to Tunde; returns the loan. */
async function loan(t: TestBackend) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const toolId = await insertTool(t, ada.id);
  const startDate = startOfUtcDay(Date.now()) + DAY;
  const requestId = await tunde.as.mutation(api.requests.create, {
    toolId,
    startDate,
    endDate: startDate + DAY,
  });
  return await ada.as.mutation(api.requests.approve, { requestId });
}

function insertReminder(
  t: TestBackend,
  loanId: Id<"loans">,
  day: string,
  status: "sent" | "failed",
) {
  return t.run((ctx) =>
    ctx.db.insert("automationEvents", {
      idempotencyKey: `overdue:${loanId}:${day}`,
      kind: "overdue_reminder",
      status,
      channel: "email",
      loanId,
      occurredAt: Date.now(),
      detail: status === "failed" ? "smtp refused" : undefined,
    }),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("automations functions refuse everyone but admins", () => {
  it("refuses signed-out callers and neighbours", async () => {
    const t = setup();
    const neighbour = await signUp(t, "Kemi");
    const outboxId = await insertRow(t, { status: "failed", attempts: 5 });
    const list = { paginationOpts: page, failed: false };

    for (const caller of [t, neighbour.as]) {
      const code = caller === t ? "UNAUTHENTICATED" : "FORBIDDEN";
      await expectAppError(caller.query(api.automations.adminNotifications, list), code);
      await expectAppError(caller.query(api.automations.adminReminders, list), code);
      await expectAppError(caller.mutation(api.automations.retry, { outboxId }), code);
    }
  });
});

describe("automations.adminNotifications", () => {
  it("lists every notification newest first, with its state and no address", async () => {
    const t = setup();
    const admin = await signUp(t, "Bisi", { admin: true });
    await insertRow(t, { status: "delivered", attempts: 1 });
    vi.advanceTimersByTime(1000);
    await insertRow(t, { attempts: 2, lastError: "HTTP 530" });
    vi.advanceTimersByTime(1000);
    await insertRow(t, { status: "failed", attempts: 5, lastError: "network error" });

    const { page: rows } = await admin.as.query(api.automations.adminNotifications, {
      paginationOpts: page,
      failed: false,
    });
    expect(rows.map((row) => row.state)).toEqual(["failed", "retrying", "delivered"]);
    expect(rows[0]).toMatchObject({
      event: "Approval email",
      toolName: "Cordless drill",
      recipientFirstName: "Tunde",
      attempts: 5,
      lastError: "network error",
      nextAttemptAt: null,
    });
    expect(rows[1].nextAttemptAt).toBeTypeOf("number");
    expect(JSON.stringify(rows)).not.toContain("@");
  });

  it("shows only the failed ones when asked, newest queued first", async () => {
    const t = setup();
    const admin = await signUp(t, "Bisi", { admin: true });
    await insertRow(t, { status: "delivered", attempts: 1 });
    const older = await insertRow(t, { status: "failed", attempts: 5 });
    vi.advanceTimersByTime(1000);
    const newer = await insertRow(t, { status: "failed", attempts: 5 });
    // The older one tried last, which mustn't put it first.
    await t.run((ctx) => ctx.db.patch("outbox", older, { nextAttemptAt: Date.now() + DAY }));

    const { page: rows } = await admin.as.query(api.automations.adminNotifications, {
      paginationOpts: page,
      failed: true,
    });
    expect(rows.map((row) => row._id)).toEqual([newer, older]);
  });
});

describe("automations.adminReminders", () => {
  it("lists reminders newest first with the day, tool and borrower, or only failed ones", async () => {
    const t = setup();
    const admin = await signUp(t, "Bisi", { admin: true });
    const loanId = await loan(t);
    await insertReminder(t, loanId, "2026-12-24", "sent");
    vi.advanceTimersByTime(1000);
    await insertReminder(t, loanId, "2026-12-25", "failed");

    const all = await admin.as.query(api.automations.adminReminders, {
      paginationOpts: page,
      failed: false,
    });
    expect(all.page).toMatchObject([
      { day: "2026-12-25", status: "failed", detail: "smtp refused" },
      { day: "2026-12-24", status: "sent", toolName: "Cordless drill", borrowerFirstName: "Tunde" },
    ]);
    expect(JSON.stringify(all.page)).not.toContain("@");

    const failed = await admin.as.query(api.automations.adminReminders, {
      paginationOpts: page,
      failed: true,
    });
    expect(failed.page.map((row) => row.day)).toEqual(["2026-12-25"]);
  });
});

describe("automations.retry", () => {
  it("refuses a notification that hasn't failed", async () => {
    const t = setup();
    const admin = await signUp(t, "Bisi", { admin: true });
    const outboxId = await insertRow(t, { attempts: 2 });
    await expectAppError(admin.as.mutation(api.automations.retry, { outboxId }), "CONFLICT");
  });

  it("gives a failed notification a fresh start, and it's delivered once n8n answers", async () => {
    const t = setup();
    const admin = await signUp(t, "Bisi", { admin: true });
    const outboxId = await insertRow(t, { status: "failed", attempts: 5, lastError: "HTTP 500" });
    vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "https://n8n.test/webhook/lendloop-request");
    vi.stubEnv("CONVEX_TO_N8N_SECRET", "c".repeat(64));
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await admin.as.mutation(api.automations.retry, { outboxId });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const row = await t.run((ctx) => ctx.db.get("outbox", outboxId));
    // Only this row's calls: convex-test may still run a delivery an earlier test scheduled.
    const calls = fetch.mock.calls as unknown as [string, RequestInit][];
    expect(calls.filter(([, init]) => String(init.body).includes(row!.eventId))).toHaveLength(1);
    expect(row).toMatchObject({ status: "delivered", attempts: 1 });
    expect(row?.lastError).toBeUndefined();
  });
});
