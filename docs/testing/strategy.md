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
  **Signing (`tests/convex/hmac.test.ts`)**

- A valid signature passes, and matches a published HMAC-SHA256 test vector. A tampered body, a
  wrong secret, a timestamp six minutes old or ahead, and a missing or malformed header each fail.

**Delivery (`tests/convex/outbox.test.ts`)**, with n8n's webhook stubbed and a fake clock:

- A request change is delivered at once, with exactly the seven agreed fields and a signature
  that verifies, and recorded once under `notify:{eventId}`.
- A refused or unreachable webhook is retried after 30 s, 2, 10 and 30 minutes, then marked
  `failed`; an unconfigured deployment leaves rows pending with no attempt counted.
- Only one delivery can claim a row; a claimed row is due again a minute later; the sweep picks
  up due rows and leaves the rest.

**Signed endpoints (`tests/convex/http.test.ts`)**

- Unsigned, mis-signed and stale calls, and every call while the secret is unset, get 401 with
  an empty body and change nothing.
- The overdue list has exactly the seven fields, skips loans due today and loans already
  reminded today (but not failed reminders), and stops at 100.
- The same reminder key twice gives one row and `duplicate: true`; `sent` after `failed`
  upgrades the row; malformed fields get 400 and bodies over 16 KB get 413.

**Optional end-to-end (Playwright)**

- One happy path: sign in, list a tool, request it as a second user, approve, then see the email in Mailpit.

Add `npm test` to the README, and mention the results briefly in the submission.
