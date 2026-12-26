import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Id } from "../../convex/_generated/dataModel";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  sign,
  signedGetString,
  signedString,
} from "../../convex/lib/hmac";
import { reminderKey } from "../../convex/reminders";
import { insertTool, setup, signUp, type TestBackend } from "./helpers";

const secret = "d".repeat(64);
const OVERDUE = "/n8n/overdue-loans";
const REMINDER = "/n8n/reminder-status";
const today = () => startOfUtcDay(Date.now());

async function signedHeaders(
  signed: (ts: string) => string,
  { key = secret, at = Date.now() } = {},
) {
  const timestamp = String(at);
  return {
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: await sign(key, signed(timestamp)),
  };
}

async function getOverdue(t: TestBackend, options?: { key?: string; at?: number }) {
  const headers = await signedHeaders((ts) => signedGetString(ts, OVERDUE), options);
  return t.fetch(OVERDUE, { method: "GET", headers });
}

async function postReport(
  t: TestBackend,
  report: unknown,
  options?: { key?: string; at?: number },
) {
  const body = typeof report === "string" ? report : JSON.stringify(report);
  const headers = await signedHeaders((ts) => signedString(ts, body), options);
  return t.fetch(REMINDER, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
  });
}

let loanCount = 0;

/** Tunde has borrowed Ada's drill; the loan was due `daysAgo` days ago (negative: not yet). */
async function insertLoan(t: TestBackend, daysAgo: number) {
  // Fresh names each time, so one test can hold several loans.
  const n = ++loanCount;
  const ada = await signUp(t, `Ada${n}`);
  const tunde = await signUp(t, `Tunde${n}`);
  const toolId = await insertTool(t, ada.id, { status: "on_loan" });
  const dueDate = today() - daysAgo * DAY;
  return await t.run(async (ctx) => {
    const requestId = await ctx.db.insert("requests", {
      toolId,
      borrowerId: tunde.id,
      lenderId: ada.id,
      startDate: dueDate - 2 * DAY,
      endDate: dueDate,
      status: "approved",
      open: true,
      createdAt: Date.now(),
    });
    return await ctx.db.insert("loans", {
      requestId,
      toolId,
      borrowerId: tunde.id,
      lenderId: ada.id,
      startDate: dueDate - 2 * DAY,
      dueDate,
      status: "active",
    });
  });
}

const report = (loanId: Id<"loans">, status: "sent" | "failed" = "sent") => ({
  idempotencyKey: reminderKey(loanId, today()),
  loanId,
  status,
  channel: "email",
});

const events = (t: TestBackend) => t.run((ctx) => ctx.db.query("automationEvents").collect());

beforeEach(() => vi.stubEnv("N8N_TO_CONVEX_SECRET", secret));
afterEach(() => vi.unstubAllEnvs());

describe("refusing calls that aren't signed", () => {
  it("answers 401 with an empty body to unsigned, mis-signed and stale calls", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    const responses = [
      await t.fetch(OVERDUE, { method: "GET" }),
      await getOverdue(t, { key: "e".repeat(64) }),
      await getOverdue(t, { at: Date.now() - 6 * 60_000 }),
      await t.fetch(REMINDER, { method: "POST", body: JSON.stringify(report(loanId)) }),
      await postReport(t, report(loanId), { key: "e".repeat(64) }),
      await postReport(t, report(loanId), { at: Date.now() + 6 * 60_000 }),
    ];
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(await response.text()).toBe("");
    }
    expect(await events(t)).toEqual([]);
  });

  it("refuses everything while the secret isn't set", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    vi.stubEnv("N8N_TO_CONVEX_SECRET", "");
    expect((await getOverdue(t)).status).toBe(401);
    expect((await postReport(t, report(loanId))).status).toBe(401);
  });

  it("refuses a report signed for a different body", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    const headers = await signedHeaders((ts) => signedString(ts, JSON.stringify(report(loanId))));
    const response = await t.fetch(REMINDER, {
      method: "POST",
      headers,
      body: JSON.stringify(report(loanId, "failed")),
    });
    expect(response.status).toBe(401);
  });
});

describe("GET /n8n/overdue-loans", () => {
  it("lists overdue loans with only what the reminder email needs", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 3);
    await insertLoan(t, 0); // due today: not overdue yet
    await insertLoan(t, -2);

    const response = await getOverdue(t);
    expect(response.status).toBe(200);
    const loans = await response.json();
    expect(loans).toHaveLength(1);
    expect(Object.keys(loans[0]).sort()).toEqual([
      "borrowerEmail",
      "borrowerFirstName",
      "daysOverdue",
      "dueDate",
      "loanId",
      "reminderKey",
      "toolName",
    ]);
    expect(loans[0]).toMatchObject({
      loanId,
      toolName: "Cordless drill",
      daysOverdue: 3,
      reminderKey: reminderKey(loanId, today()),
    });
    expect(loans[0].reminderKey).toMatch(/^overdue:[0-9a-z]+:\d{4}-\d{2}-\d{2}$/);
  });

  it("skips a loan already reminded today, but not one whose reminder failed", async () => {
    const t = setup();
    const reminded = await insertLoan(t, 2);
    const failed = await insertLoan(t, 2);
    await postReport(t, report(reminded, "sent"));
    await postReport(t, report(failed, "failed"));

    const loans = await (await getOverdue(t)).json();
    expect(loans.map((loan: { loanId: string }) => loan.loanId)).toEqual([failed]);
  });

  it("returns at most 100 loans per call", async () => {
    const t = setup();
    await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        tokenIdentifier: "bulk",
        email: "bulk@example.com",
        firstName: "Bulk",
        role: "user",
        isTrustedLender: false,
        createdAt: 0,
      });
      for (let i = 0; i < 105; i++) {
        const toolId = await ctx.db.insert("tools", {
          ownerId: userId,
          name: `Tool ${i}`,
          category: "garden",
          condition: "good",
          description: "A tool.",
          status: "on_loan",
          listed: true,
          createdAt: 0,
          updatedAt: 0,
        });
        const dueDate = today() - DAY;
        const requestId = await ctx.db.insert("requests", {
          toolId,
          borrowerId: userId,
          lenderId: userId,
          startDate: dueDate,
          endDate: dueDate,
          status: "approved",
          open: true,
          createdAt: 0,
        });
        await ctx.db.insert("loans", {
          requestId,
          toolId,
          borrowerId: userId,
          lenderId: userId,
          startDate: dueDate,
          dueDate,
          status: "active",
        });
      }
    });
    expect(await (await getOverdue(t)).json()).toHaveLength(100);
  });
});

describe("POST /n8n/reminder-status", () => {
  it("records a reminder once; the same key again is a duplicate", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);

    const first = await postReport(t, report(loanId));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ok: true });
    const again = await postReport(t, report(loanId));
    expect(await again.json()).toEqual({ duplicate: true });

    expect(await events(t)).toMatchObject([
      { idempotencyKey: reminderKey(loanId, today()), kind: "overdue_reminder", status: "sent" },
    ]);
  });

  it("upgrades a failed reminder when the retry is sent, keeping one row", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    await postReport(t, report(loanId, "failed"));
    expect(await (await postReport(t, report(loanId, "failed"))).json()).toEqual({
      duplicate: true,
    });
    expect(await (await postReport(t, report(loanId, "sent"))).json()).toEqual({ ok: true });
    expect(await (await postReport(t, report(loanId, "failed"))).json()).toEqual({
      duplicate: true,
    });
    expect(await events(t)).toMatchObject([{ status: "sent" }]);
  });

  it("answers 400 to a signed but malformed report", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    const otherLoan = await insertLoan(t, 2);
    const bad = [
      "not json",
      "null",
      { ...report(loanId), status: "delivered" },
      { ...report(loanId), idempotencyKey: "notify:whatever" },
      { ...report(loanId), channel: "" },
      { ...report(loanId), detail: "x".repeat(201) },
      { ...report(loanId), loanId: otherLoan },
      { ...report(loanId), loanId: "not-a-loan" },
    ];
    for (const body of bad) {
      const response = await postReport(t, body);
      expect(response.status).toBe(400);
      expect(await response.text()).toBe("");
    }
    expect(await events(t)).toEqual([]);
  });

  it("answers 413 to a body over 16 KB, before checking anything else", async () => {
    const t = setup();
    const loanId = await insertLoan(t, 2);
    const response = await postReport(t, { ...report(loanId), padding: "x".repeat(17 * 1024) });
    expect(response.status).toBe(413);
  });
});
