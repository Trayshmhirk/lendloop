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
error status, no answer within 10 seconds, or a network error; `lastError` holds that short
reason and nothing from the payload.

**The sweep.** A cron every 5 minutes (`convex/crons.ts`) schedules a delivery for up to 50
pending rows that are due, so a crashed action or a deploy mid-send can't strand a notification.

**Until n8n is configured** (`N8N_REQUEST_WEBHOOK_URL` and `CONVEX_TO_N8N_SECRET` unset), rows
stay `pending` with no attempt counted, and the sweep delivers them once both are set. A fresh
clone works without n8n, and nothing is marked failed for a setup step not done yet.

**Payload (data minimization):** `eventId`, `eventType`, `toolName`, `startDate`, `endDate`, `recipientFirstName`, `recipientEmail`. No IDs of other users, no descriptions, no full user records.

**Duplicate safety:** the same `eventId` is sent on every retry, so a receiver could dedupe. When n8n acknowledges (2xx), the write-back to `automationEvents` uses the key `notify:{eventId}` and is idempotent.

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

Run n8n through `n8n/docker-compose.yml`:

```yaml
services:
  n8n:
    image: n8nio/n8n:<pinned-2.x-tag> # pin an exact version for reproducibility
    ports: ["5678:5678"]
    env_file: ../.env.n8n # never committed; see .env.example
    environment:
      - GENERIC_TIMEZONE=Africa/Lagos
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY} # encrypts stored credentials; set in .env.n8n
      - NODE_FUNCTION_ALLOW_BUILTIN=crypto # lets Code nodes compute HMAC (verify in n8n 2.x docs)
      - N8N_BLOCK_ENV_ACCESS_IN_NODE=false # lets Code nodes read secrets via $env (verify in n8n 2.x docs)
    volumes: ["n8n_data:/home/node/.n8n"]
    depends_on: [mailpit]
  mailpit:
    image: axllent/mailpit:<pinned-tag>
    ports: ["8025:8025", "1025:1025"] # 8025 = web inbox, 1025 = SMTP
volumes:
  n8n_data:
```

Secrets (`CONVEX_TO_N8N_SECRET`, `N8N_TO_CONVEX_SECRET`, `CONVEX_SITE_URL`, `N8N_ENCRYPTION_KEY`) come from `.env.n8n`. Code nodes read them through `$env`, so **no secret is ever stored in a node parameter**, and the exported JSON stays clean.

**Email through Mailpit:** in n8n, create an SMTP credential named exactly `Mailpit SMTP` (host `mailpit`, port `1025`, no TLS, no user/password), so the imported workflows find it by name. All notification and reminder emails land in the Mailpit inbox at `http://localhost:8025`. Reviewers see real emails, and nothing leaves the machine. Switching to a real provider later only changes the credential.

### Workflow 1: `request-notification`

```txt
Webhook (POST /webhook/lendloop-request, Raw Body ON, respond via node)
  → Code: verify timestamp + HMAC (constant-time) → { valid, event }
  → IF valid
       → Switch on eventType
           request.created   → notify lender
           request.approved  → notify borrower
           request.declined  → notify borrower
           request.cancelled → notify lender
       → Send Email (SMTP credential "Mailpit SMTP"): short plain-text message, first name + tool + dates only
       → Respond to Webhook 200 { ok: true, eventId }
     ELSE
       → Respond to Webhook 401
Settings: Error Workflow = error-handler
```

### Workflow 2: `overdue-reminders`

```txt
Schedule Trigger (daily 09:00) + Manual Trigger (for demos)
  → Code: build signed headers for GET
  → HTTP Request GET {CONVEX_SITE_URL}/n8n/overdue-loans   (Retry On Fail: 3, wait 5s)
  → Split Out (one item per loan)
  → Send Email to borrower (Mailpit SMTP), Continue On Fail → capture success/failure
  → Code: build write-back body { idempotencyKey: reminderKey, loanId, status, channel } + signature
  → HTTP Request POST {CONVEX_SITE_URL}/n8n/reminder-status (Retry On Fail: 3)
Settings: Error Workflow = error-handler
```

### Workflow 3: `error-handler`

```txt
Error Trigger
  → Code: build a short summary { workflow, node, message, executionId, time } (no payloads, no secrets)
  → Send Email to the admin address (Mailpit SMTP)
```

**Exporting:** export each workflow to `n8n/workflows/*.json`. Before committing, search the files for secrets. Credential references appear only as IDs/names, which is expected.

**Local connectivity:** Convex runs in the cloud and can't reach `localhost:5678`. While developing, expose n8n with a tunnel (`ngrok http 5678` or `cloudflared tunnel --url http://localhost:5678`) and set `N8N_REQUEST_WEBHOOK_URL` in Convex to the tunnel URL. n8n → Convex calls use the public Convex site URL (`https://<deployment>.convex.site`).

## Error handling summary

| Failure                 | What happens                                     | Where it's visible                    |
| ----------------------- | ------------------------------------------------ | ------------------------------------- |
| n8n down / webhook 5xx  | Outbox retries with backoff, then marks `failed` | Admin view (outbox), Convex logs      |
| Bad signature           | 401, nothing processed                           | n8n / Convex logs (no payload logged) |
| Reminder send fails     | Write-back with `status: "failed"`               | Loan activity in the app              |
| Write-back retried      | Idempotency key → no duplicate                   | `automationEvents` has one row        |
| Any unhandled n8n error | Error workflow notifies the admin                | Error-handler run + notification      |
| Unauthorized mutation   | Throws, no state change                          | Client toast + Convex logs            |
