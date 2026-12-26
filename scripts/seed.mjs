// Demo data for trying LendLoop without inviting real neighbours. Run from the repo root once
// `npx convex dev` has set up your deployment and .env.local holds your Clerk keys:
//
//   npm run seed          create the demo neighbours and their board
//   npm run seed:reset    remove them and everything that involves them
//   add -- --prod         to do either on the production deployment (the live demo)
//
// 1. Creates (or finds) three Clerk users with `+clerk_test` addresses through Clerk's Backend
//    API: Ada lends, Tunde borrows, Kemi is the admin. Clerk sends no email to these addresses;
//    sign in with the address and the code 424242.
// 2. Runs convex/seed.ts, which adds their rows, ten listings, a pending request, a loan on the
//    go, an overdue loan and a returned one.
//
// Development instances only: it refuses a live Clerk key. Safe to run again. Reset leaves the
// Clerk users in place, so seeding again reuses them.

import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { DEMO_USERS } from "./demo-users.mjs";

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function envLocal(name) {
  if (process.env[name]) return process.env[name];
  try {
    const line = readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith(`${name}=`));
    return line?.slice(line.indexOf("=") + 1).trim();
  } catch {
    return undefined;
  }
}

/** Runs the Convex CLI directly with node: no shell, so JSON arguments survive on Windows. */
function convexCli(...args) {
  return spawnSync(process.execPath, ["node_modules/convex/bin/main.js", ...args], {
    encoding: "utf8",
  });
}

function convex(...args) {
  const result = convexCli(...args);
  if (result.status !== 0) fail(`Convex refused it:\n${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

async function clerk(path, init = {}) {
  const response = await fetch(`https://api.clerk.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  }).catch(() =>
    fail("Couldn't reach Clerk (api.clerk.com). Check your connection and run it again."),
  );
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const reason = body?.errors?.[0]?.long_message ?? body?.errors?.[0]?.message ?? "";
    fail(`Clerk answered ${response.status} for ${path}. ${reason}`);
  }
  return body;
}

/** The Clerk user with this address, created if it doesn't exist yet. */
async function clerkUser({ email, firstName }) {
  const [found] = await clerk(`/users?email_address=${encodeURIComponent(email)}`);
  if (found) return found.id;
  const created = await clerk("/users", {
    method: "POST",
    body: JSON.stringify({
      email_address: [email],
      first_name: firstName,
      // Some instances require a last name; LendLoop itself only ever reads the first.
      last_name: "Demo",
      skip_password_requirement: true,
    }),
  });
  return created.id;
}

const reset = process.argv.includes("--reset");
// The live demo: the same Clerk development instance, the Convex production deployment.
const target = process.argv.includes("--prod") ? ["--prod"] : [];
const secretKey = envLocal("CLERK_SECRET_KEY");

if (reset) {
  const emails = Object.values(DEMO_USERS).map((user) => user.email);
  console.log("Removing the demo neighbours from Convex…");
  console.log(convex("run", "seed:reset", JSON.stringify({ emails }), ...target));
  process.exit(0);
}

if (!secretKey) fail("Set CLERK_SECRET_KEY in .env.local first (Clerk dashboard → API keys).");
if (!secretKey.startsWith("sk_test_")) {
  fail("This only seeds a Clerk development instance; the key in .env.local isn't sk_test_.");
}

console.log("Creating the demo neighbours in Clerk…");
const args = {};
for (const [role, user] of Object.entries(DEMO_USERS)) {
  args[role] = { ...user, clerkUserId: await clerkUser(user) };
}

console.log("Filling the board in Convex…");
const outcome = convex("run", "seed:demo", JSON.stringify(args), ...target);

// Empty when ADMIN_EMAILS isn't set yet; the hint below covers that.
const lookup = convexCli("env", "get", "ADMIN_EMAILS", ...target);
const adminEmails = lookup.status === 0 ? lookup.stdout.trim() : "";
const adminListed = adminEmails
  .toLowerCase()
  .split(",")
  .map((e) => e.trim())
  .includes(DEMO_USERS.admin.email);

console.log(`
${outcome.includes("already seeded") ? "Already seeded; nothing changed." : "Done."}

Sign in with one of these addresses and the code 424242:
  ${DEMO_USERS.lender.email}    lends (a pending request waits for an answer)
  ${DEMO_USERS.borrower.email}  borrows (one loan is overdue)
  ${DEMO_USERS.admin.email}   the admin${
    adminListed
      ? ""
      : `

The admin needs to be in ADMIN_EMAILS (keep any addresses already there, comma-separated):
  npx convex env set${target.length ? " --prod" : ""} ADMIN_EMAILS ${adminEmails ? `${adminEmails},` : ""}${DEMO_USERS.admin.email}`
  }

Remove the demo data with: npm run seed:reset${target.length ? " -- --prod" : ""}`);
