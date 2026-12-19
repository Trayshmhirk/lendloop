# Testing strategy

What the automated tests prove, and why these tests rather than high coverage.

## Testing strategy

Aim for a small set of tests that prove the things reviewers score, rather than high coverage.

**Backend rules (Vitest + `convex-test`)**

- A user **can't** update or delete another user's tool, approve a request on someone else's tool, or call admin functions. Each case throws and leaves data unchanged.
- A user can't request their own tool, request an unavailable tool, or create a duplicate pending request.
- Approving creates exactly one loan, sets the tool to `on_loan`, and declines overlapping pending requests, atomically.
- Approving an already-declined request fails (stale-state check).
- `reminder-status` write-back with the same `idempotencyKey` twice results in **one** `automationEvents` row.
- `listPublic` returns only `{ _id, name, category }`.

**Signing (`tests/hmac.test.ts`)**

- A valid signature passes. A tampered body, wrong secret or timestamp outside ±5 minutes fails.

**Optional end-to-end (Playwright)**

- One happy path: sign in, list a tool, request it as a second user, approve, then see the email in Mailpit.

Add `npm test` to the README, and mention the results briefly in the submission.
