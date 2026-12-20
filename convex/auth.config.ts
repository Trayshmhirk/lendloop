import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

// Convex verifies every Clerk session token itself against this issuer; the browser is never
// trusted to say who the user is.
export default {
  providers: [
    {
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
