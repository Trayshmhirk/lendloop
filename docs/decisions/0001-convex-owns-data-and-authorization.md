# 0001. Convex owns the data and every authorization decision

Date: 2026-12-19 · Status: accepted

## Context

LendLoop has three places that could decide who may do what: the Next.js UI, the Next.js server
(route protection in `proxy.ts`, server components) and the Convex functions that read and write
the data. Any check that lives only in the first two can be bypassed by calling a Convex function
directly from the browser console with a valid session.

## Decision

- Every Convex query and mutation that touches user data starts with `requireUser`,
  `requireAdmin` or `requireToolOwner` (`convex/lib/auth.ts`). Identity, role and ownership come
  from the verified Clerk token and the `users` table, never from function arguments.
- The Next.js server only decides what to render. `proxy.ts` redirects signed-out visitors away
  from the signed-in areas before any HTML is sent, and the signed-in layout calls
  `auth.protect()` again. Next renders a page in parallel with its layout, so the layout check
  alone can't stop a page's markup from streaming; the pages hold no data, only UI.
- The UI hides what a user can't do (the Admin tab, other people's Edit buttons) for clarity
  only.

## Alternatives

- Route protection in `proxy.ts` as the main gate: protects pages, not data; a direct Convex
  call skips it.
- Roles in Clerk's public metadata, read on the client: a second source of truth for roles, and
  one the client reads but the database can't enforce.

## Consequences

- Authorization is tested where it matters: `convex-test` calls each function as different users
  and checks that forbidden calls throw and change nothing.
- Each function pays for one indexed user lookup; cheap at this scale.
- Admins are bootstrapped from the `ADMIN_EMAILS` deployment variable, and only for a verified
  email, so no endpoint can grant admin.
