# Testing strategy

What the automated tests prove, and why these tests rather than high coverage.

## Testing strategy

Aim for a small set of tests that prove the things reviewers score, rather than high coverage.

**Backend rules (Vitest + `convex-test`)**, in `tests/convex/`, run with `npm test`:

- **Every function refuses a signed-out caller**, and every refusal is checked to leave the
  stored documents unchanged.
- **Ownership:** only owners edit or delete their tools (admins are refused too); only the borrower
  cancels; only the lender approves or declines; only the lender or an admin returns a loan.
  Strangers get `NOT_FOUND`, so they can't confirm a request exists.
- **Input:** text is cleaned and length-checked, enums are enforced, the client can't send an
  owner, lender or status, and dates follow the day rules (past, reversed, 31 days and part-day
  values are refused; yesterday in UTC and exactly 30 days are accepted).
- **State:** approving is atomic (one loan, the tool on loan, overlapping requests declined,
  others left pending), and stale actions (approve twice, approve after a decline, approve while
  on loan, return twice) are refused. Removing a tool declines its pending requests; returning
  a removed tool keeps it removed.
- **Privacy:** the public list has exactly three fields; lists show first names and never an
  email; notification payloads have exactly the five fields and never the note.
- **Limits:** listing and request rate limits, and pages bounded to 1–50 items whatever the
  client asks for; pagination returns every item exactly once.
- **Overdue:** a loan due yesterday (UTC) is overdue; one due today isn't.
- `reminder-status` write-back with the same `idempotencyKey` twice results in **one**
  `automationEvents` row (with the signed endpoints).

**Signing (`tests/hmac.test.ts`)**

- A valid signature passes. A tampered body, wrong secret or timestamp outside ±5 minutes fails.

**Optional end-to-end (Playwright)**

- One happy path: sign in, list a tool, request it as a second user, approve, then see the email in Mailpit.

Add `npm test` to the README, and mention the results briefly in the submission.
