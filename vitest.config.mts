import { defineConfig } from "vitest/config";

// Backend tests run Convex functions in-process with convex-test, in the same edge runtime
// Convex uses, so authorization and state rules are checked exactly as deployed.
export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
    server: { deps: { inline: ["convex-test"] } },
  },
});
