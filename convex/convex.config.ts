import { defineApp } from "convex/server";
import { v } from "convex/values";

// Every environment variable the backend reads, declared once and type-checked.
// Values are set per deployment with `npx convex env set NAME value`, never committed.
const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    ADMIN_EMAILS: v.optional(v.string()),
  },
});

export default app;
