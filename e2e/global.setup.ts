import { spawnSync } from "node:child_process";
import { clerkSetup } from "@clerk/testing/playwright";
import { test as setup } from "@playwright/test";

setup.describe.configure({ mode: "serial" });

// A clean, known board every run: the demo neighbours are removed and seeded again, so the
// happy path finds the drill available whatever an earlier run left behind.
setup("reset and seed the demo data", () => {
  for (const args of [["--reset"], []]) {
    const result = spawnSync(process.execPath, ["scripts/seed.mjs", ...args], {
      encoding: "utf8",
    });
    if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  }
});

setup("set up Clerk's testing token", async () => {
  await clerkSetup();
});
