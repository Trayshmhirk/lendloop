import { defineApp } from "convex/server";
import { v } from "convex/values";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";

// Every environment variable the backend reads, declared once and type-checked.
// Values are set per deployment with `npx convex env set NAME value`, never committed.
const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    ADMIN_EMAILS: v.optional(v.string()),
  },
});

// Per-user limits on writes that could be abused (convex/lib/rate_limits.ts).
app.use(rateLimiter);

export default app;
