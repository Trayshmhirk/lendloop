// Writes the files `start.sh` imports into the directory it's given: the three credentials, from
// the environment ECS fills from Secrets Manager, and the workflows with this deployment's URLs
// filled in. The same credential IDs and placeholders as n8n/setup.mjs, so the exported
// workflows need no changes. Prints nothing secret.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
const env = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`${name} isn't set; check the task's secrets`);
    process.exit(1);
  }
  return value;
};

const credentials = [
  {
    id: "LLcredConvexToN8",
    name: "LendLoop Convex to n8n",
    type: "crypto",
    data: { hmacSecret: env("CONVEX_TO_N8N_SECRET") },
  },
  {
    id: "LLcredN8nToConvx",
    name: "LendLoop n8n to Convex",
    type: "crypto",
    data: { hmacSecret: env("N8N_TO_CONVEX_SECRET") },
  },
  {
    // Mailpit runs in the same task, so it's on localhost.
    id: "LLcredMailpitSMT",
    name: "Mailpit SMTP",
    type: "smtp",
    data: {
      host: "localhost",
      port: 1025,
      secure: false,
      disableStartTls: true,
      user: "",
      password: "",
    },
  },
];

const fill = (text) =>
  text
    .replaceAll("__CONVEX_SITE_URL__", env("CONVEX_SITE_URL").replace(/\/$/, ""))
    .replaceAll("__APP_URL__", env("APP_URL").replace(/\/$/, ""))
    .replaceAll("__ADMIN_EMAIL__", env("ADMIN_EMAIL"));

const folder = "/lendloop/workflows";
const workflows = readdirSync(folder)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(fill(readFileSync(join(folder, file), "utf8"))));

writeFileSync(join(out, "credentials.json"), JSON.stringify(credentials), { mode: 0o600 });
writeFileSync(join(out, "workflows.json"), JSON.stringify(workflows));
