# n8n automation

How Convex and n8n talk to each other: the outbox for request notifications, the signed endpoints for overdue reminders, the three workflows and what happens when something fails. The signing scheme itself is in [signing and secrets](../security/signing-and-secrets.md).

## Convex → n8n: request notifications (outbox pattern)

Every request mutation (`create`, `cancel`, `approve`, `decline`, and the declines caused by an
approval or a removed listing) inserts its outbox row through `convex/lib/outbox.ts`, in the
same transaction as the change, and schedules its delivery (`convex/outbox.ts`).

Mutations can't make network calls. So a mutation that changes a request's status also writes an outbox row, in the **same transaction**, and schedules the delivery action:

```txt
requests.approve (mutation)
  ├─ update request, create loan, update tool          (atomic)
  ├─ insert outbox { eventId: uuid, eventType: "request.approved", payload: {...minimal}, status: "pending" }
  └─ ctx.scheduler.runAfter(0, internal.outbox.deliver, { outboxId })

outbox.deliver (internal action)
  ├─ body = JSON.stringify(payload + eventId + eventType)
  ├─ ts = Date.now()
  ├─ sig = HMAC_SHA256(CONVEX_TO_N8N_SECRET, `${ts}.${body}`)
  ├─ POST N8N_REQUEST_WEBHOOK_URL
  │     headers: X-LendLoop-Timestamp: ts, X-LendLoop-Signature: sha256=<hex>
  ├─ 2xx  → mark delivered (internal mutation) + record automationEvent (key "notify:{eventId}")
  └─ fail → attempts++, lastError; if attempts < 5 → reschedule with backoff (30s, 2m, 10m, 30m)
            else mark "failed" (visible in the admin view)
```

**Claim, then send.** Before posting, the action claims the row in a mutation: it must still be
`pending` and due, and its next attempt moves a minute ahead while the attempt runs. Two
deliveries (a retry and the sweep, say) can never send the same row at once. A failure is an
error status, no answer within 30 seconds, or a network error; `lastError` holds that short
reason and nothing from the payload.

**The sweep.** A cron every 5 minutes (`convex/crons.ts`) schedules a delivery for up to 50
pending rows that are due, so a crashed action or a deploy mid-send can't strand a notification.

**Until n8n is configured** (`N8N_REQUEST_WEBHOOK_URL` and `CONVEX_TO_N8N_SECRET` unset), rows
stay `pending` with no attempt counted, and the sweep delivers them once both are set. A fresh
clone works without n8n, and nothing is marked failed for a setup step not done yet.

**Payload (data minimization):** `eventId`, `eventType`, `toolName`, `startDate`, `endDate`, `recipientFirstName`, `recipientEmail`. No IDs of other users, no descriptions, no full user records.

**Duplicate safety:** delivery is at least once. When Convex can't tell whether an attempt worked (no answer in time), it sends again with the same `eventId`, and the n8n workflow skips an `eventId` it has already emailed (see Workflow 1). When n8n acknowledges (2xx), the write-back to `automationEvents` uses the key `notify:{eventId}` and is idempotent.

## n8n → Convex: overdue reminders

Convex HTTP endpoints in `convex/http.ts`, both protected by HMAC with `N8N_TO_CONVEX_SECRET`:

### `GET /n8n/overdue-loans`

- Signature string: `${ts}.GET./n8n/overdue-loans.` (empty body)
- Returns: `[{ loanId, toolName, dueDate, daysOverdue, borrowerFirstName, borrowerEmail, reminderKey }]`, where `reminderKey = "overdue:{loanId}:{YYYY-MM-DD}"` (today, UTC), oldest due first and at most 100 per call.
- Excludes loans that already have a `sent` reminder for today's key. Even if the workflow re-runs, nobody is reminded twice. A `failed` reminder doesn't count, so the next run tries again.

### `POST /n8n/reminder-status`

- Body: `{ idempotencyKey, loanId, status: "sent" | "failed", channel, detail? }`
- Signature string: `${ts}.${rawBody}`
- Idempotent upsert into `automationEvents` by `idempotencyKey`, one row per key. A new key returns `200 { ok: true }`; the same key again returns `200 { duplicate: true }` and changes nothing, except that `sent` after `failed` updates the row (the retry worked).
- Limits: a body over 16 KB gets `413` before any hashing. After the signature, the fields are checked (the key's format and that it names the given loan, `status`, a `channel` of 1 to 32 characters, a `detail` of at most 200); anything off gets `400` with an empty body.

**Verification on every endpoint:** read the **raw** body text, check that the timestamp is within ±5 minutes, recompute the HMAC, compare in **constant time**, and only then parse the JSON. Reject with 401 on failure. The error must not reveal why.

## n8n workflows

### The stack (`n8n/docker-compose.yml`)

Three containers on one private network, every image pinned to an exact version:

| Service   | Image                     | Role                                                                                                                                  |
| --------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `n8n`     | `n8nio/n8n:3.7.6`         | The editor and workflow engine, on `localhost:5678` only                                                                              |
| `runners` | `n8nio/runners:3.7.6`     | Runs Code nodes apart from n8n (external task runner; must match n8n), kept running so the first email after a quiet spell isn't slow |
| `mailpit` | `axllent/mailpit:v1.35.1` | SMTP for n8n on the private network; the inbox on `localhost:8025`                                                                    |

`npm run n8n:up` starts them and waits for n8n's `/healthz/readiness`. `.env.n8n` holds only the
stack's own values: `N8N_ENCRYPTION_KEY` and the runner's `N8N_RUNNERS_AUTH_TOKEN`.

### Where the secrets live

Workflows can't read environment variables (`N8N_BLOCK_ENV_ACCESS_IN_NODE`, on by default since
n8n 2.0). Turning that on would let any expression read `N8N_ENCRYPTION_KEY`, which unlocks
every stored credential. So each signing secret is an n8n **Crypto credential**, kept encrypted
in n8n's database, and the built-in Crypto node computes the HMAC with it (decision record
0004):

| Credential               | Type   | Holds                                         |
| ------------------------ | ------ | --------------------------------------------- |
| `LendLoop Convex to n8n` | Crypto | `CONVEX_TO_N8N_SECRET`, to verify the webhook |
| `LendLoop n8n to Convex` | Crypto | `N8N_TO_CONVEX_SECRET`, to sign calls out     |
| `Mailpit SMTP`           | SMTP   | `mailpit:1025`, no TLS, no user               |

`npm run n8n:setup` (`n8n/setup.mjs`) creates them with fixed IDs, reading the two secrets from
the Convex deployment (`npx convex env get`), then imports the workflows, filling each Config
node, and publishes all three. The secrets reach n8n on standard input; nothing secret is
printed, and the temporary file inside the container is deleted.

Signatures are compared in a Code node without importing any module: the Crypto node computes
the expected hex, and the Code node compares the two 64-character strings with an XOR over every
character, so the time taken doesn't depend on how much matched.

### Workflow 1: `request-notification`

```txt
Webhook (POST /webhook/lendloop-request, Raw Body on, answered by a Respond node)
  → Config (app URL, sender)
  → Code "Read signed request": raw body as text, timestamp and signature headers
  → Crypto "Expected signature": HMAC-SHA256 hex of `timestamp.rawBody` (LendLoop Convex to n8n)
  → Code "Check signature": within 5 minutes, constant-time compare, then parse and check fields
  → IF valid
       → Code "Already sent?": looks the eventId up in the workflow's memory of sent events
       → IF new
            → Code "Compose email": subject, recipient and text for the event type
            → Send Email (Mailpit SMTP): first name, tool and dates only, plain text
            → Code "Remember event": records the eventId (a week's worth, at most 1,000)
            → Respond 200 { ok: true, eventId }
          ELSE
            → Respond 200 { ok: true, eventId, duplicate: true }, no email
     ELSE
       → Respond 401, empty body
Settings: Error Workflow = error-handler
```

| Event               | To       | Subject                                     |
| ------------------- | -------- | ------------------------------------------- |
| `request.created`   | Lender   | Someone would like to borrow your {tool}    |
| `request.approved`  | Borrower | Your request for the {tool} was approved    |
| `request.declined`  | Borrower | Your request for the {tool} wasn't approved |
| `request.cancelled` | Lender   | A request for your {tool} was cancelled     |

If sending fails, the workflow errors before answering, n8n returns 500, and the outbox retries;
the event isn't remembered, so the retry sends it. The memory is the workflow's static data,
kept in n8n's database: it survives a restart and a re-run of `npm run n8n:setup`.

### Workflow 2: `overdue-reminders`

```txt
Schedule (daily 09:00, Africa/Lagos) + Manual trigger
  → Config (Convex site URL, app URL, sender)
  → Code + Crypto: sign `timestamp.GET./n8n/overdue-loans.` (LendLoop n8n to Convex)
  → HTTP GET {siteUrl}/n8n/overdue-loans   (retry 3 times, 5 s apart; one item per loan)
  → Code "Compose reminder": one email per loan
  → Send Email (Mailpit SMTP), continuing on failure
  → Code "Build report": { idempotencyKey: reminderKey, loanId, status, channel } as text
  → Crypto: sign `timestamp.bodyText`
  → HTTP POST {siteUrl}/n8n/reminder-status, the signed text as the body (retry 3 times)
Settings: Error Workflow = error-handler
```

An empty list from Convex ends the run after the fetch, so a second run on the same day sends
nothing.

### Workflow 3: `error-handler`

```txt
Error Trigger
  → Config (admin address: the first of ADMIN_EMAILS)
  → Code: { workflow, node, message (200 characters at most), executionId, time }, nothing else
  → Send Email to the admin (Mailpit SMTP)
```

n8n only runs an error workflow that is published, so setup publishes it with the other two.

**The workflow files** in `n8n/workflows/` are the source: they hold placeholders for the Config
values and only the names and IDs of credentials, and secretlint and gitleaks scan them like
every other file. CI (`.github/workflows/n8n.yml`) starts the same compose file with throwaway
secrets, runs the setup, and checks that a signed notification becomes an email in Mailpit and
a wrongly signed one gets 401.

**Local connectivity:** Convex runs in the cloud and can't reach `localhost:5678`. A quick
Cloudflare tunnel (`cloudflared tunnel --url http://localhost:5678`) gives a public HTTPS
address with no account and no open ports; set `N8N_REQUEST_WEBHOOK_URL` to it each time it
starts. n8n → Convex calls use the public Convex site URL (`https://<deployment>.convex.site`).

## Error handling summary

| Failure                 | What happens                                                           | Where it's visible                                         |
| ----------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| n8n down / webhook 5xx  | Outbox retries with backoff, then marks `failed`                       | Admin Automations tab, the request's activity, Convex logs |
| Bad signature           | 401, nothing processed                                                 | n8n / Convex logs (no payload logged)                      |
| Reminder send fails     | Write-back with `status: "failed"`; the next morning's run tries again | Admin Automations tab (Reminders), the loan's activity     |
| Write-back retried      | Idempotency key → no duplicate                                         | `automationEvents` has one row                             |
| Any unhandled n8n error | Error workflow notifies the admin                                      | Error-handler run + notification                           |
| Unauthorized mutation   | Throws, no state change                                                | Client toast + Convex logs                                 |

## What people see

- **Neighbours:** each request card has an **Activity** timeline, read only when opened: the
  request's steps, every email it caused ("Approval email sent to Tunde") and every reminder,
  newest first. An email that hasn't gone through shows in overdue colours ("didn't go through
  yet. It will retry automatically." while retrying, "couldn't be sent." once it gave up). An
  overdue loan's status line adds the last reminder: "A reminder was sent today."
- **Admins:** the **Automations** tab on `/admin` lists **Notifications** (every outbox row:
  event, tool, recipient's first name, status, attempts of five, last error, queued, delivered
  or next try) and **Reminders** (tool, borrower, day, status, detail), each filterable to
  **Only failed**. A failed notification has **Try again**: it goes back to `pending` with no
  attempts counted and a delivery starts at once, so it gets the usual five tries
  (`automations.retry`, logged with the event ID). No email address appears anywhere.
