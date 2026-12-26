// Makes signed calls to the endpoints n8n uses, so they can be tried without n8n.
//
//   node scripts/sign-request.mjs overdue                      list overdue loans
//   node scripts/sign-request.mjs report <loanId> sent|failed  report today's reminder
//   add --bad to either to sign with the wrong secret (expect 401)
//
// The secret comes from your shell (N8N_TO_CONVEX_SECRET), never a file. The site URL comes from
// CONVEX_SITE_URL, or NEXT_PUBLIC_CONVEX_SITE_URL in .env.local.

import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2).filter((arg) => arg !== "--bad");
const bad = process.argv.includes("--bad");
const [command, loanId, status] = args;

function siteUrl() {
  if (process.env.CONVEX_SITE_URL) return process.env.CONVEX_SITE_URL;
  try {
    const line = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("NEXT_PUBLIC_CONVEX_SITE_URL="));
    return line?.slice(line.indexOf("=") + 1).trim();
  } catch {
    return undefined;
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const secret = process.env.N8N_TO_CONVEX_SECRET;
const site = siteUrl();
if (!secret) fail("Set N8N_TO_CONVEX_SECRET in this shell first.");
if (!site) fail("Set CONVEX_SITE_URL, or run `npx convex dev` once to write .env.local.");

const sign = (text) =>
  `sha256=${createHmac("sha256", bad ? `${secret}-wrong` : secret)
    .update(text)
    .digest("hex")}`;

let path;
let init;
const timestamp = String(Date.now());
if (command === "overdue") {
  path = "/n8n/overdue-loans";
  init = { method: "GET", headers: { "X-LendLoop-Signature": sign(`${timestamp}.GET.${path}.`) } };
} else if (command === "report" && loanId && (status === "sent" || status === "failed")) {
  path = "/n8n/reminder-status";
  const day = new Date().toISOString().slice(0, 10);
  const body = JSON.stringify({
    idempotencyKey: `overdue:${loanId}:${day}`,
    loanId,
    status,
    channel: "email",
  });
  init = {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-LendLoop-Signature": sign(`${timestamp}.${body}`),
    },
    body,
  };
} else {
  fail("Usage: node scripts/sign-request.mjs overdue | report <loanId> sent|failed [--bad]");
}
init.headers["X-LendLoop-Timestamp"] = timestamp;

const response = await fetch(new URL(path, site), init);
const text = await response.text();
console.log(`${response.status} ${response.statusText}`);
if (text) console.log(text);
