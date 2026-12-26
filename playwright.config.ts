import { defineConfig, devices } from "@playwright/test";

// The end-to-end check (`npm run e2e`): one happy path and an accessibility scan, in Chromium,
// against the dev server and your own Convex and Clerk development instance. Local only; CI has
// no deployment to run it against. It resets and re-seeds the demo data first (e2e/global.setup.ts).

// The same keys the app uses, from .env.local. Clerk's testing helpers read them under their
// own names.
try {
  process.loadEnvFile(".env.local");
} catch {
  // Set in the shell instead.
}
process.env.CLERK_PUBLISHABLE_KEY ??= process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export default defineConfig({
  testDir: "e2e",
  // Both specs share the demo data, so they run one after the other.
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3800",
    trace: "retain-on-failure",
  },
  projects: [
    // Clerk's setup must run as a project, not a global setup function, so its environment
    // reaches the test workers.
    { name: "setup", testMatch: /global\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3800",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
