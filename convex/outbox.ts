import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction, internalMutation } from "./_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, sign, signedString } from "./lib/hmac";

/*
 * Delivers the outbox's request notifications to n8n (docs/integrations/n8n-automation.md).
 * Every function here is internal: nothing in the browser can send, retry or mark a row.
 *
 * A row is claimed before it's sent, so two deliveries never send it at once; a failure retries
 * with backoff and gives up after five attempts; a sweep every five minutes picks up any due row
 * a crash or a deploy left behind. Until n8n is configured, rows simply wait as `pending`.
 */

const LEASE_MS = 60 * 1000;
/** Well under the lease, so an attempt never outlives its claim. */
const TIMEOUT_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;
/** Wait before attempts 2 to 5. */
const BACKOFF_MS = [30 * 1000, 2 * 60 * 1000, 10 * 60 * 1000, 30 * 60 * 1000];
const SWEEP_BATCH = 50;

function deliveryConfig() {
  const url = env.N8N_REQUEST_WEBHOOK_URL;
  const secret = env.CONVEX_TO_N8N_SECRET;
  return url && secret ? { url, secret } : null;
}

/**
 * Takes a pending, due row for one delivery attempt and returns what to send, or null if it isn't
 * there to take. The next attempt moves a minute ahead while this one runs, so a second delivery
 * (the sweep, a retry) finds it taken; if this one crashes, the row is due again a minute later.
 */
export const claim = internalMutation({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    const now = Date.now();
    const row = await ctx.db.get("outbox", outboxId);
    if (!row || row.status !== "pending" || row.nextAttemptAt > now) return null;
    await ctx.db.patch("outbox", outboxId, { nextAttemptAt: now + LEASE_MS });
    return { eventId: row.eventId, eventType: row.eventType, payload: row.payload };
  },
});

/** Signs one notification and posts it to n8n's webhook, then records how it went. */
export const deliver = internalAction({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    const config = deliveryConfig();
    if (!config) return;
    const row = await ctx.runMutation(internal.outbox.claim, { outboxId });
    if (!row) return;

    const body = JSON.stringify({ eventId: row.eventId, eventType: row.eventType, ...row.payload });
    const timestamp = String(Date.now());
    const signature = await sign(config.secret, signedString(timestamp, body));
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    let failure: string | null = null;
    try {
      const response = await fetch(config.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: signature,
        },
        body,
        signal: abort.signal,
      });
      if (!response.ok) failure = `HTTP ${response.status}`;
    } catch {
      failure = abort.signal.aborted ? "timed out" : "network error";
    } finally {
      clearTimeout(timer);
    }

    if (failure) {
      await ctx.runMutation(internal.outbox.recordFailure, { outboxId, reason: failure });
    } else {
      await ctx.runMutation(internal.outbox.recordDelivered, { outboxId });
    }
  },
});

/** Marks a row delivered and records the notification once, under `notify:{eventId}`. */
export const recordDelivered = internalMutation({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, { outboxId }) => {
    const row = await ctx.db.get("outbox", outboxId);
    if (!row || row.status !== "pending") return;
    const now = Date.now();
    await ctx.db.patch("outbox", outboxId, {
      status: "delivered",
      attempts: row.attempts + 1,
      lastError: undefined,
      deliveredAt: now,
    });
    const idempotencyKey = `notify:${row.eventId}`;
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("idempotencyKey", idempotencyKey))
      .first();
    if (!existing) {
      await ctx.db.insert("automationEvents", {
        idempotencyKey,
        kind: "request_notification",
        status: "sent",
        channel: "email",
        requestId: row.requestId,
        occurredAt: now,
      });
    }
    console.info(`outbox delivered ${row.eventId}`);
  },
});

/** Counts a failed attempt: schedules the next one after its backoff, or gives up at five. */
export const recordFailure = internalMutation({
  args: { outboxId: v.id("outbox"), reason: v.string() },
  handler: async (ctx, { outboxId, reason }) => {
    const row = await ctx.db.get("outbox", outboxId);
    if (!row || row.status !== "pending") return;
    const attempts = row.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await ctx.db.patch("outbox", outboxId, { status: "failed", attempts, lastError: reason });
      console.warn(`outbox failed ${row.eventId} after ${attempts} attempts: ${reason}`);
      return;
    }
    const delay = BACKOFF_MS[attempts - 1];
    await ctx.db.patch("outbox", outboxId, {
      attempts,
      lastError: reason,
      nextAttemptAt: Date.now() + delay,
    });
    await ctx.scheduler.runAfter(delay, internal.outbox.deliver, { outboxId });
    console.warn(`outbox retrying ${row.eventId} (attempt ${attempts}): ${reason}`);
  },
});

/** Every five minutes (crons.ts): starts a delivery for each pending row that's due. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (!deliveryConfig()) return;
    const due = await ctx.db
      .query("outbox")
      .withIndex("by_status_next", (q) =>
        q.eq("status", "pending").lte("nextAttemptAt", Date.now()),
      )
      .take(SWEEP_BATCH);
    for (const row of due) {
      await ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId: row._id });
    }
  },
});
