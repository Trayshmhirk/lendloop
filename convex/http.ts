import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { signedGetString, signedString, verifyRequest } from "./lib/hmac";

/*
 * The endpoints n8n calls for overdue reminders (docs/integrations/n8n-automation.md), both signed
 * with N8N_TO_CONVEX_SECRET. A call that isn't signed, or arrives while the secret isn't set, gets
 * 401 with an empty body: the caller never learns which check failed. Logs say what was refused,
 * never a payload, an email or a signature.
 */

const OVERDUE_PATH = "/n8n/overdue-loans";
const REMINDER_PATH = "/n8n/reminder-status";
const MAX_BODY_BYTES = 16 * 1024;

const KEY_PATTERN = /^overdue:[0-9a-z]{1,64}:\d{4}-\d{2}-\d{2}$/;
const MAX_CHANNEL = 32;
const MAX_DETAIL = 200;

const empty = (status: number) => new Response(null, { status });
const json = (data: unknown) =>
  new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });

const http = httpRouter();

http.route({
  path: OVERDUE_PATH,
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const secret = env.N8N_TO_CONVEX_SECRET;
    const now = Date.now();
    const signed =
      !!secret &&
      (await verifyRequest(
        secret,
        request.headers,
        (ts) => signedGetString(ts, OVERDUE_PATH),
        now,
      ));
    if (!signed) {
      console.warn(`${OVERDUE_PATH} refused: not signed`);
      return empty(401);
    }
    return json(await ctx.runQuery(internal.reminders.overdue, { now }));
  }),
});

http.route({
  path: REMINDER_PATH,
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = env.N8N_TO_CONVEX_SECRET;
    if (!secret) {
      console.warn(`${REMINDER_PATH} refused: not signed`);
      return empty(401);
    }
    // Size first, before any hashing: a body this endpoint needs is a few hundred bytes.
    if (Number(request.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return empty(413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return empty(413);

    // The signature covers the raw bytes, so it's checked before the body is parsed.
    const signed = await verifyRequest(
      secret,
      request.headers,
      (ts) => signedString(ts, raw),
      Date.now(),
    );
    if (!signed) {
      console.warn(`${REMINDER_PATH} refused: not signed`);
      return empty(401);
    }

    const report = parseReport(raw);
    if (!report) {
      console.warn(`${REMINDER_PATH} refused: malformed body`);
      return empty(400);
    }
    const outcome = await ctx.runMutation(internal.reminders.record, report);
    if (outcome === "invalid") {
      console.warn(`${REMINDER_PATH} refused: unknown loan for ${report.idempotencyKey}`);
      return empty(400);
    }
    console.info(`${REMINDER_PATH} ${outcome} ${report.idempotencyKey} (${report.status})`);
    return json(outcome === "duplicate" ? { duplicate: true } : { ok: true });
  }),
});

/** The reminder report's fields, checked one by one; null if anything is off. */
function parseReport(raw: string) {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null) return null;
  const { idempotencyKey, loanId, status, channel, detail } = body as Record<string, unknown>;
  if (typeof idempotencyKey !== "string" || !KEY_PATTERN.test(idempotencyKey)) return null;
  if (typeof loanId !== "string" || loanId.length > 64) return null;
  if (status !== "sent" && status !== "failed") return null;
  if (typeof channel !== "string" || channel.length < 1 || channel.length > MAX_CHANNEL) {
    return null;
  }
  if (detail !== undefined && (typeof detail !== "string" || detail.length > MAX_DETAIL)) {
    return null;
  }
  return { idempotencyKey, loanId, status, channel, detail } as const;
}

export default http;
