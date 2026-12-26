import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import { DAY, startOfUtcDay } from "../../convex/lib/dates";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  signedString,
  verifyRequest,
} from "../../convex/lib/hmac";
import { insertTool, setup, signUp, type TestBackend } from "./helpers";

const secret = "c".repeat(64);
const webhook = "https://n8n.test/webhook/lendloop-request";

type Call = { url: string; headers: Headers; body: string; at: number };

/** Stands in for n8n's webhook, answering every call the same way, and records each call. */
function stubN8n(answer: number | "network error") {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({
        url,
        headers: new Headers(init.headers),
        body: String(init.body),
        at: Date.now(),
      });
      if (answer === "network error") throw new TypeError("fetch failed");
      return new Response(null, { status: answer });
    }),
  );
  return calls;
}

/** Tunde asks Ada for her drill, which queues a notification for Ada. */
async function requestTheDrill(t: TestBackend) {
  const ada = await signUp(t, "Ada");
  const tunde = await signUp(t, "Tunde");
  const toolId = await insertTool(t, ada.id);
  const startDate = startOfUtcDay(Date.now()) + DAY;
  await tunde.as.mutation(api.requests.create, { toolId, startDate, endDate: startDate + DAY });
}

/** An outbox row written directly, with no delivery scheduled. */
function insertRow(t: TestBackend, nextAttemptAt = Date.now()) {
  return t.run((ctx) =>
    ctx.db.insert("outbox", {
      eventId: crypto.randomUUID(),
      eventType: "request.created",
      payload: {
        toolName: "Cordless drill",
        startDate: 0,
        endDate: DAY,
        recipientFirstName: "Ada",
        recipientEmail: "ada@example.com",
      },
      status: "pending",
      attempts: 0,
      nextAttemptAt,
    }),
  );
}

const outbox = (t: TestBackend) => t.run((ctx) => ctx.db.query("outbox").collect());
const events = (t: TestBackend) => t.run((ctx) => ctx.db.query("automationEvents").collect());
const runEverything = (t: TestBackend) => t.finishAllScheduledFunctions(vi.runAllTimers);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", webhook);
  vi.stubEnv("CONVEX_TO_N8N_SECRET", secret);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("delivering a notification", () => {
  it("sends it as soon as the request is made, and records it once", async () => {
    const t = setup();
    const calls = stubN8n(200);
    await requestTheDrill(t);
    await runEverything(t);

    const [row] = await outbox(t);
    expect(row).toMatchObject({ status: "delivered", attempts: 1 });
    expect(calls).toHaveLength(1);
    expect(await events(t)).toMatchObject([
      { idempotencyKey: `notify:${row.eventId}`, kind: "request_notification", status: "sent" },
    ]);
  });

  it("sends exactly the seven agreed fields, signed with the Convex-to-n8n secret", async () => {
    const t = setup();
    const calls = stubN8n(200);
    await requestTheDrill(t);
    await runEverything(t);

    const [call] = calls;
    expect(call.url).toBe(webhook);
    expect(Object.keys(JSON.parse(call.body)).sort()).toEqual([
      "endDate",
      "eventId",
      "eventType",
      "recipientEmail",
      "recipientFirstName",
      "startDate",
      "toolName",
    ]);
    expect(JSON.parse(call.body)).toMatchObject({
      eventType: "request.created",
      recipientFirstName: "Ada",
    });
    expect(call.headers.get(TIMESTAMP_HEADER)).toMatch(/^\d+$/);
    expect(call.headers.get(SIGNATURE_HEADER)).toMatch(/^sha256=/);
    const valid = await verifyRequest(
      secret,
      call.headers,
      (ts) => signedString(ts, call.body),
      Date.now(),
    );
    expect(valid).toBe(true);
  });

  it("retries a refused delivery after 30 s, 2, 10 and 30 minutes, then marks it failed", async () => {
    const t = setup();
    const calls = stubN8n(500);
    await requestTheDrill(t);
    await runEverything(t);

    // In whole seconds: the test scheduler adds a millisecond per hop.
    const gaps = calls.slice(1).map((call, i) => Math.floor((call.at - calls[i].at) / 1000));
    expect(gaps).toEqual([30, 120, 600, 1800]);
    expect(await outbox(t)).toMatchObject([
      { status: "failed", attempts: 5, lastError: "HTTP 500" },
    ]);
    expect(await events(t)).toEqual([]);
  });

  it("counts an unreachable webhook as a failed attempt", async () => {
    const t = setup();
    stubN8n("network error");
    await requestTheDrill(t);
    await runEverything(t);
    expect(await outbox(t)).toMatchObject([{ status: "failed", lastError: "network error" }]);
  });

  it("leaves rows waiting, with no attempt counted, until n8n is configured", async () => {
    vi.stubEnv("N8N_REQUEST_WEBHOOK_URL", "");
    const t = setup();
    const calls = stubN8n(200);
    await requestTheDrill(t);
    await runEverything(t);
    await t.mutation(internal.outbox.sweep, {});
    await runEverything(t);

    expect(calls).toHaveLength(0);
    expect(await outbox(t)).toMatchObject([{ status: "pending", attempts: 0 }]);
  });
});

describe("claiming and sweeping", () => {
  it("lets only one delivery claim a row", async () => {
    const t = setup();
    const outboxId = await insertRow(t);
    expect(await t.mutation(internal.outbox.claim, { outboxId })).not.toBeNull();
    expect(await t.mutation(internal.outbox.claim, { outboxId })).toBeNull();
  });

  it("makes a claimed row due again a minute later, in case its delivery crashed", async () => {
    const t = setup();
    const outboxId = await insertRow(t);
    await t.mutation(internal.outbox.claim, { outboxId });
    vi.advanceTimersByTime(61_000);
    expect(await t.mutation(internal.outbox.claim, { outboxId })).not.toBeNull();
  });

  it("sweeps up a due row nobody is delivering, and leaves rows not yet due", async () => {
    const t = setup();
    const calls = stubN8n(200);
    const due = await insertRow(t);
    const later = await insertRow(t, Date.now() + 60 * 60_000);
    await t.mutation(internal.outbox.sweep, {});
    await t.finishInProgressScheduledFunctions();
    vi.runOnlyPendingTimers();
    await t.finishInProgressScheduledFunctions();

    expect(calls).toHaveLength(1);
    const rows = await outbox(t);
    expect(rows.find((row) => row._id === due)).toMatchObject({ status: "delivered" });
    expect(rows.find((row) => row._id === later)).toMatchObject({ status: "pending" });
  });

  it("records a delivery only once, even if told twice", async () => {
    const t = setup();
    const outboxId = await insertRow(t);
    await t.mutation(internal.outbox.recordDelivered, { outboxId });
    await t.mutation(internal.outbox.recordDelivered, { outboxId });
    expect(await events(t)).toHaveLength(1);
  });
});
