// Sets up n8n for LendLoop in one step, once the stack is running (`npm run n8n:up`):
//
//   npm run n8n:setup
//
// 1. Creates the three credentials the workflows use, with fixed IDs so the imported workflows
//    find them: the two signing secrets (read from your Convex deployment with `npx convex env
//    get`, so you never copy them) and the Mailpit SMTP connection.
// 2. Imports the workflows from n8n/workflows/, filling in the Convex site URL, the app's URL and
//    the admin's email address.
// 3. Publishes all three, so their triggers are live.
//
// Safe to run again: the same IDs are overwritten, not duplicated. Nothing secret is printed; the
// credentials pass to the container on standard input and the temporary file there is deleted.

import { execSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

const COMPOSE = "docker compose -f n8n/docker-compose.yml --env-file .env.n8n";
const APP_URL = process.env.APP_URL ?? "http://localhost:3800";
// n8n only runs an error workflow that is published, like any other.
const PUBLISH = ["LLrequestNotify1", "LLoverdueRemind1", "LLerrorHandler01"];

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(command) {
  return execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

/** Runs a shell command inside the n8n container, feeding `input` on standard input. */
function inN8n(container, script, input) {
  const result = spawnSync("docker", ["exec", "-i", container, "sh", "-c", script], {
    input,
    encoding: "utf8",
  });
  if (result.status !== 0) fail(`n8n refused the import:\n${result.stderr || result.stdout}`);
  return result.stdout;
}

/** A Convex setting, unless the same name is set in this shell (CI does that, with test values). */
function convexEnv(name) {
  if (process.env[name]) return process.env[name];
  try {
    return run(`npx convex env get ${name}`);
  } catch {
    return "";
  }
}

function siteUrl() {
  if (process.env.CONVEX_SITE_URL) return process.env.CONVEX_SITE_URL;
  const line = readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("NEXT_PUBLIC_CONVEX_SITE_URL="));
  return line?.slice(line.indexOf("=") + 1).trim();
}

// The stack must be running.
let container;
try {
  container = run(`${COMPOSE} ps -q n8n`);
} catch {
  container = "";
}
if (!container) fail("n8n isn't running. Start it with `npm run n8n:up`, then run this again.");

console.log("Reading settings from Convex…");
const toN8n = convexEnv("CONVEX_TO_N8N_SECRET");
const toConvex = convexEnv("N8N_TO_CONVEX_SECRET");
const adminEmail = convexEnv("ADMIN_EMAILS").split(",")[0]?.trim();
const site = siteUrl();
if (!toN8n || !toConvex) {
  fail(
    "Set both signing secrets on Convex first (each from `openssl rand -hex 32`):\n" +
      "  npx convex env set CONVEX_TO_N8N_SECRET <secret>\n" +
      "  npx convex env set N8N_TO_CONVEX_SECRET <secret>",
  );
}
if (!adminEmail) fail("Set ADMIN_EMAILS on Convex first; error alerts go to the first address.");
if (!site) fail("No Convex site URL: run `npx convex dev` once, or set CONVEX_SITE_URL.");

console.log("Creating credentials…");
const credentials = [
  {
    id: "LLcredConvexToN8",
    name: "LendLoop Convex to n8n",
    type: "crypto",
    data: { hmacSecret: toN8n },
  },
  {
    id: "LLcredN8nToConvx",
    name: "LendLoop n8n to Convex",
    type: "crypto",
    data: { hmacSecret: toConvex },
  },
  {
    id: "LLcredMailpitSMT",
    name: "Mailpit SMTP",
    type: "smtp",
    data: {
      host: "mailpit",
      port: 1025,
      secure: false,
      disableStartTls: true,
      user: "",
      password: "",
    },
  },
];
inN8n(
  container,
  "f=/tmp/lendloop-credentials.json; cat > $f; n8n import:credentials --input=$f >/dev/null; s=$?; rm -f $f; exit $s",
  JSON.stringify(credentials),
);

console.log("Importing workflows…");
const fill = (text) =>
  text
    .replaceAll("__CONVEX_SITE_URL__", site.replace(/\/$/, ""))
    .replaceAll("__APP_URL__", APP_URL.replace(/\/$/, ""))
    .replaceAll("__ADMIN_EMAIL__", adminEmail);
const workflows = readdirSync("n8n/workflows")
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(fill(readFileSync(`n8n/workflows/${file}`, "utf8"))));
inN8n(
  container,
  "f=/tmp/lendloop-workflows.json; cat > $f; n8n import:workflow --input=$f >/dev/null; s=$?; rm -f $f; exit $s",
  JSON.stringify(workflows),
);

console.log("Publishing…");
for (const id of PUBLISH) inN8n(container, `n8n publish:workflow --id=${id} >/dev/null`, "");

console.log(`
Done. ${workflows.length} workflows imported and published.

Next, let Convex reach n8n through a tunnel (a new address each time it starts):
  cloudflared tunnel --url http://localhost:5678
  npx convex env set N8N_REQUEST_WEBHOOK_URL https://<tunnel-host>/webhook/lendloop-request

Editor: http://localhost:5678 · Inbox: http://localhost:8025`);
