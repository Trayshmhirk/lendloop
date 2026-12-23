import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Backend tests run Convex functions in-process with convex-test, in the same edge runtime
// Convex uses, so authorization and state rules are checked exactly as deployed. Tests of the
// app's own helpers share the setup and the `@/` alias.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
    server: { deps: { inline: ["convex-test"] } },
  },
});
