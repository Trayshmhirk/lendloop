# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools they're willing to lend, request to borrow tools for a date range, and receive automated notifications and overdue reminders through n8n.

Built with **Next.js (App Router)**, **TypeScript**, **Clerk**, **Convex** and **n8n**.

> Docs: [`docs/`](./docs/README.md): [product](./docs/product/prd.md) · [architecture](./docs/architecture/system-overview.md) · [design](./docs/design/design-system.md) · [automation](./docs/integrations/n8n-automation.md) · [security](./docs/security/signing-and-secrets.md)

**Live demo:** <!-- Vercel URL --> · **Walkthrough video (90s):** <!-- video link -->

<!-- Add a screenshot of the app and of an n8n run here. -->

---

## Features

- **Public page:** tagline and a read-only list of available tools (name and category only, no owner details).
- **Sign in with Clerk** to lend or borrow.
- **List tools** with name, category, condition and description; edit or delete your own.
- **Borrow requests** for a date range; lenders approve or decline; lenders mark loans as returned.
- **Views:** All tools (filter by category) · My listings · My requests · Incoming requests · Admin.
- **Roles:** `admin` (remove any listing, view all loans, mark Trusted Lenders) and `user`, enforced in **Convex functions**, not just the UI.
- **n8n automation:**
  1. Request notifications when a request is created or changes status.
  2. Daily overdue reminders with a write-back to Convex.
  3. An error workflow, so failed runs are never silent.
- **Bonus:** recent automation activity on each loan ("Reminder sent 2 days ago").

---

## Quick start

### Prerequisites

- Node.js **22.12+** and npm
- Docker (runs n8n and Mailpit)
- A free [Clerk](https://clerk.com) account and a free [Convex](https://convex.dev) account
- `cloudflared` for the local webhook tunnel (no Cloudflare account needed), or ngrok

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/lendloop.git
cd lendloop
npm install
cp .env.example .env.local
cp .env.example .env.n8n
```

### 2. Convex

```bash
npx convex dev        # creates a dev deployment and writes NEXT_PUBLIC_CONVEX_URL to .env.local
```

### 3. Clerk

1. Create a Clerk application and copy the publishable and secret keys into `.env.local`.
2. In the Clerk dashboard, turn on the **Convex integration**. This creates the `convex` JWT template.
3. Copy the **Issuer** (Frontend API) URL and set it in Convex:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-clerk-domain>
npx convex env set ADMIN_EMAILS you@example.com
```

### 4. Secrets for the n8n integration

Two signing secrets, one per direction, each 32 random bytes:

```bash
openssl rand -hex 32   # → CONVEX_TO_N8N_SECRET (Git Bash has openssl; or: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
openssl rand -hex 32   # → N8N_TO_CONVEX_SECRET

npx convex env set CONVEX_TO_N8N_SECRET <value>
npx convex env set N8N_TO_CONVEX_SECRET <value>
```

They're set on Convex only: step 5 reads them from there into n8n, so there's nothing to copy.

The app runs without these: request notifications wait in the outbox and are sent once n8n is
set up, and the signed endpoints refuse every call. To try the endpoints before n8n, sign calls
from your terminal (the secret comes from your shell, never a file):

```bash
export N8N_TO_CONVEX_SECRET=<value>                 # PowerShell: $env:N8N_TO_CONVEX_SECRET = "<value>"
node scripts/sign-request.mjs overdue               # 200 and the overdue loans
node scripts/sign-request.mjs report <loanId> sent  # 200 { ok: true }, then { duplicate: true }
node scripts/sign-request.mjs overdue --bad         # 401: signed with the wrong secret
```

### 5. Start n8n and Mailpit

With Docker Desktop running, make `.env.n8n` at the repo root with two more random values:

```bash
N8N_ENCRYPTION_KEY=<openssl rand -hex 32>       # encrypts n8n's stored credentials
N8N_RUNNERS_AUTH_TOKEN=<openssl rand -hex 32>   # lets the task runner connect to n8n
```

Then:

```bash
npm run n8n:up      # starts n8n, its task runner and Mailpit, and waits until they're healthy
npm run n8n:setup   # creates the credentials, imports the three workflows and publishes them
```

`n8n:setup` reads the two signing secrets, the admin address (`ADMIN_EMAILS`) and the site URL
from your Convex deployment, so no secret is typed or stored in a workflow. It's safe to run
again after pulling new workflow changes.

- n8n: <http://localhost:5678> (create the owner account on first visit to see the workflows
  and their runs)
- Mailpit, where every email lands: <http://localhost:8025>
- Stop with `npm run n8n:down` (workflows, credentials and emails are kept), then quit Docker
  Desktop. `npm run n8n:logs` follows the logs.

### 6. Connect Convex → n8n

Convex runs in the cloud, so it reaches your local n8n through a tunnel. A quick Cloudflare
tunnel needs no account, but gets a new address each time it starts:

```bash
cloudflared tunnel --url http://localhost:5678
npx convex env set N8N_REQUEST_WEBHOOK_URL https://<tunnel-host>/webhook/lendloop-request
```

Notifications queued while the tunnel was down are delivered by the outbox sweep within five
minutes of the new address being set. When you stop for the day, remove the address so new
notifications wait instead of retrying against a dead tunnel and failing:

```bash
npx convex env remove N8N_REQUEST_WEBHOOK_URL
```

### 7. Run the app

```bash
npm run dev                # http://localhost:3000 (keep `npx convex dev` running too)
```

### 8. Run the tests

```bash
npm test                   # Vitest + convex-test: authorization, state transitions, HMAC, idempotency
```

Git hooks install with `npm install`: each commit is formatted, linted, type-checked and scanned
for secrets, and its message is checked against Conventional Commits; each push runs the tests
and a dependency audit. CI repeats all of it and scans the full git history for leaked keys.

---

## Environment variables

| Variable                            | Where        | Description                                                             |
| ----------------------------------- | ------------ | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_CONVEX_URL`            | `.env.local` | Convex deployment URL (written by `npx convex dev`)                     |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk publishable key                                                   |
| `CLERK_SECRET_KEY`                  | `.env.local` | Clerk secret key                                                        |
| `CLERK_JWT_ISSUER_DOMAIN`           | Convex env   | Clerk issuer, used by Convex to validate JWTs                           |
| `ADMIN_EMAILS`                      | Convex env   | Comma-separated emails that get the admin role                          |
| `N8N_REQUEST_WEBHOOK_URL`           | Convex env   | Public URL of the request-notification webhook                          |
| `CONVEX_TO_N8N_SECRET`              | Convex env   | HMAC secret, Convex → n8n; `n8n:setup` copies it into an n8n credential |
| `N8N_TO_CONVEX_SECRET`              | Convex env   | HMAC secret, n8n → Convex; `n8n:setup` copies it into an n8n credential |
| `N8N_ENCRYPTION_KEY`                | `.env.n8n`   | Encrypts n8n's stored credentials                                       |
| `N8N_RUNNERS_AUTH_TOKEN`            | `.env.n8n`   | Shared token between n8n and its task runner                            |

`.env.local` and `.env.n8n` are git-ignored. `.env.example` lists every variable with placeholder values.

---

## Try it (demo script)

1. Open `/` signed out: tagline plus available tools, with no owner details.
2. Sign in as **User A** and list a tool. In another browser, sign in as **User B** and request it.
3. In n8n → Executions, see the **request-notification** run with the signature verified. User A's email appears in Mailpit (`http://localhost:8025`).
4. As User A, approve it. User B gets notified and the tool shows **On loan**.
5. To test overdue reminders, set a loan's `dueDate` to yesterday in the Convex dashboard. Run **overdue-reminders** manually, then see the reminder and "Reminder sent" on the loan. Run it again: no duplicate.
6. Send a webhook with a bad signature: you get **401**.
7. Stop n8n and create a request: the outbox retries, then shows **failed** in the admin view.

---

## Architecture (summary)

- **Convex is the source of truth** for data and authorization. Every query and mutation calls `requireUser`, `requireAdmin` or `requireToolOwner`.
- **Outbox pattern:** status changes and outbox rows are written in one transaction. A scheduled action delivers the signed webhook with retries and backoff.
- **Signed HTTP in both directions:** HMAC-SHA256 over `timestamp.body`, with a ±5-minute replay window and constant-time comparison.
- **Idempotent write-backs:** reminders are keyed `overdue:{loanId}:{YYYY-MM-DD}`, so retries never duplicate.

Full details are in [`docs/`](./docs/README.md).

---

## Security and data-minimization decisions

- **Authorization on the server.** Roles live in Convex and are never accepted from the client. Ownership is derived from the verified identity, never from arguments.
- **The public page exposes no personal data:** only tool name and category.
- **Minimal payloads.** Webhooks carry only what the notification needs: first name, email, tool name and dates.
- **Signed, time-bound requests** in both directions, with separate secrets per direction.
- **No secrets in code or in exported workflows.** Signing secrets live in Convex env vars and in n8n's encrypted credentials; workflows can't read environment variables. The exported JSON holds only credential names, and CI scans every file for secrets.
- **Input validation** on every Convex function (types, enums, lengths, date rules).
- **Atomic state changes.** Approving a request, creating the loan and updating the tool happen in one mutation.
- **Logs without sensitive data.** Errors log the event ID and reason, never the payload or secrets.

<!-- Add anything specific you implemented or decided differently. -->

---

## Production notes: what I'd change

- **Hosting:** Vercel for Next.js and Convex production deployments. Run n8n on AWS ECS/Fargate (or n8n Cloud) behind HTTPS, with Postgres instead of SQLite for n8n's own data.
- **Secrets:** move to AWS Secrets Manager (or similar), with rotation, and support two active secrets during rotation.
- **Notifications:** a real email provider (SES or Resend) with templates, plus user notification preferences.
- **Observability:** Sentry for the app, alerts on outbox `failed` events and on error-workflow runs, plus structured logs and dashboards (for example Datadog).
- **Abuse protection:** rate limits on request creation, reporting of listings, and moderation tools.
- **Audit trail:** an append-only audit log of admin actions (removals, Trusted Lender changes), which matters even more in compliance-heavy domains.
- **Data retention:** delete or anonymize old loans and automation events after a set period.
- **Testing:** unit tests for the auth helpers and state transitions, plus integration tests for the HMAC endpoints and idempotency.
- **Webhook hardening:** dedupe on `eventId` on the n8n side and IP allow-listing where possible.

---

## Assumptions and trade-offs

- Notifications are sent as **real emails to Mailpit**, a local inbox, so nothing leaves the machine. Switching to a real provider only changes the n8n SMTP credential.
- Dates are whole days in UTC. The UI shows local time.
- Soft delete for admin removals, so loan history stays intact.

<!-- Add your own assumptions here. -->

---

## Project structure

```txt
app/            Next.js routes and pages
components/     UI components
convex/         schema, auth helpers, queries/mutations/actions, HTTP endpoints
n8n/            docker-compose.yml and exported workflows
docs/           product, architecture, design, integration and security docs
```

---

Built by Micheal Osunbajo for the Fluence Full-Stack Developer take-home.
