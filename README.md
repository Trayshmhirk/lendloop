# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools they're willing to lend, request to borrow tools for a date range, and receive automated notifications and overdue reminders through n8n.

Built with **Next.js (App Router)**, **TypeScript**, **Clerk**, **Convex** and **n8n**.

> Docs: [`docs/`](./docs/README.md): [product](./docs/product/prd.md) · [architecture](./docs/architecture/system-overview.md) · [design](./docs/design/design-system.md) · [automation](./docs/integrations/n8n-automation.md) · [security](./docs/security/signing-and-secrets.md)

**Live demo:** <https://lendloop-board.vercel.app>. Sign in as a demo neighbor with the code
`424242` (no inbox needed): `ada+clerk_test@example.com` lends, `tunde+clerk_test@example.com`
borrows, `kemi+clerk_test@example.com` is the admin. Its emails are sent by n8n running on AWS
into a private inbox, so no real address is ever written to; see [Deployment](#deployment).

---

## Features

- **Public page:** tagline and a read-only list of available tools (name and category only, no owner details); the hero's cards are illustrations of the signed-in app.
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
npm run dev                # http://localhost:3800 (keep `npx convex dev` running too)
```

To start with a lived-in board instead of an empty one, add the demo neighbours:

```bash
npm run seed               # three demo accounts, ten listings, a pending request, loans (one overdue)
```

It creates three users in your Clerk development instance with `+clerk_test` addresses, which
Clerk sends no email to: sign in with the address and the code `424242`.

| Address                        | Who                                                    |
| ------------------------------ | ------------------------------------------------------ |
| `ada+clerk_test@example.com`   | Ada lends; a request is waiting for her answer         |
| `tunde+clerk_test@example.com` | Tunde borrows; one of his loans is overdue             |
| `kemi+clerk_test@example.com`  | Kemi is the admin, once her address is in ADMIN_EMAILS |

The script prints the `ADMIN_EMAILS` command for Kemi if she isn't there yet. It's safe to run
again, refuses a live Clerk key, and `npm run seed:reset` removes the demo neighbours and
everything involving them (their Clerk accounts stay, and are reused next time).

### 8. Run the tests

```bash
npm test                   # Vitest + convex-test: authorization, state transitions, HMAC, idempotency
```

The end-to-end check runs in a real browser against your own deployment, so it stays local
(CI has no Convex or Clerk to run it against). Once:

```bash
npx playwright install chromium
```

Then, with `npx convex dev` running:

```bash
npm run e2e                # resets and re-seeds the demo data, then runs the specs in e2e/
```

It borrows, approves and returns a tool across two signed-in neighbours, and scans the landing
page, Browse, a tool, My listings, Requests and every Admin tab with axe, failing on any serious
or critical accessibility issue. It starts the dev server itself if one isn't running.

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
| `CONVEX_DEPLOY_KEY`                 | Vercel only  | Production deploy key; the build pushes Convex functions with it        |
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

With `npm run seed` done, n8n running and the tunnel set (steps 5 and 6):

1. Open `/` signed out: the tagline and the available tools, with no owner details.
2. In one browser sign in as **Tunde**, in another as **Ada** (code `424242` for both). As Tunde,
   request one of Ada's tools.
3. In n8n → Executions, see the **request-notification** run with the signature verified. Ada's
   email appears in Mailpit (`http://localhost:8025`).
4. As Ada, approve it. Tunde gets an email, the tool shows **On loan**, and the request's
   **Activity** lists each step and email.
5. Tunde's Pressure washer loan is already overdue. Run **overdue-reminders** in n8n: the reminder
   arrives in Mailpit and the loan's line says "A reminder was sent today". Run it again: no
   duplicate.
6. Send a request with a bad signature: you get **401**
   (`node scripts/sign-request.mjs overdue --bad`, from step 4).
7. Stop n8n and request a tool: the notification retries, then shows **Failed** on Kemi's
   Admin → **Automations** tab, where **Try again** sends it once n8n is back.

---

## Architecture (summary)

- **Convex is the source of truth** for data and authorization. Every query and mutation calls `requireUser`, `requireAdmin` or `requireToolOwner`.
- **Outbox pattern:** status changes and outbox rows are written in one transaction. A scheduled action delivers the signed webhook with retries and backoff.
- **Signed HTTP in both directions:** HMAC-SHA256 over `timestamp.body`, with a ±5-minute replay window and constant-time comparison.
- **Idempotent write-backs:** reminders are keyed `overdue:{loanId}:{YYYY-MM-DD}`, so retries never duplicate.

Full details are in [`docs/`](./docs/README.md).

---

## Deployment

The live demo runs the same code as a local clone, spread over three hosts:

| Piece                  | Where                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| Next.js                | Vercel, built from `main` only; each build deploys the Convex functions first             |
| Data and functions     | A Convex production deployment, with its own signing secrets                              |
| Sign-in                | Clerk's development instance (a production instance needs a custom domain)                |
| n8n, its runner, inbox | AWS ECS on Fargate, one task, in eu-north-1                                               |
| n8n's own data         | AWS RDS PostgreSQL, encrypted, with no route to the internet                              |
| HTTPS for n8n          | AWS API Gateway, reaching an internal load balancer through a VPC link                    |
| Secrets and alerts     | AWS Secrets Manager, injected at run time; CloudWatch logs and alarms; a $20 budget alert |

The AWS part is code: [`infra/`](./infra/README.md) (AWS CDK, TypeScript) creates all of it and
removes it with one command. On boot, n8n imports and publishes the exported workflows itself.
From the live demo: a borrow request's email, sent by n8n on AWS and caught in the private inbox,
and the admin's Automations tab showing each notification delivered on the first attempt.

![The request email to Ada in the demo's Mailpit inbox on AWS](./docs/images/live-inbox-request-email.jpg)

![Admin, Automations tab: request, approval and decline emails, all Delivered, 1 of 5 attempts](./docs/images/live-automations-delivered.jpg)

Why API Gateway rather than CloudFront, and why eu-north-1, is in
[decision 0005](./docs/decisions/0005-n8n-on-aws.md); how the variables are split between Vercel,
Convex and AWS is in [`docs/architecture/deployment.md`](./docs/architecture/deployment.md).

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

---

## Production notes: what I'd change

Already in place: server-side authorization, signed requests in both directions, idempotent write-backs, rate limits on listing and requesting, retries with an error workflow, and unit, integration and end-to-end tests. For real users, I'd add:

- **Hosting:** the demo already runs on Vercel, Convex production and AWS (ECS Fargate, RDS, API Gateway). For real users: the n8n task in private subnets with VPC endpoints instead of a public IP, Multi-AZ RDS, two tasks with the schedule moved to a single worker, and a custom domain.
- **Identity:** Clerk on its production instance with the organization's domain, MFA for admins, and admin roles managed in one place rather than an env var. On an all-AWS stack, Cognito fills the same role.
- **Secrets:** AWS Secrets Manager with scheduled rotation, and both signing endpoints accepting the old and new secret for a short overlap, so rotating never drops a request.
- **Email:** SES out of its sandbox, on a verified domain with SPF, DKIM and DMARC, plus a preference to turn each kind of email off.
- **Observability:** Sentry for the app, structured logs shipped to Datadog or CloudWatch, and alerts on outbox notifications that end in `failed` and on every error-workflow run.
- **Audit trail:** removals, trust changes and admin returns already record who and when; I'd add an append-only audit log in the app, and CloudTrail for changes to the infrastructure, which matters even more in compliance-heavy domains.
- **Data retention:** delete or anonymize old loans, notification records and automation events after a set period, and let people delete their account and data.
- **Abuse:** reporting a listing, and moderation tools for admins.
- **Webhooks:** IP allow-listing between Convex and n8n where the hosts allow it.

---

## Assumptions and trade-offs

- Notifications are sent as **real emails to Mailpit**, a private inbox: in docker-compose locally, and beside n8n on AWS for the live demo, behind a password. No real address is ever emailed; switching to a real provider (SES) only changes the n8n SMTP credential.
- Dates are whole days in UTC. The UI shows local time.
- Soft delete for admin removals, so loan history stays intact.

---

## Project structure

```txt
app/            Next.js routes and pages
components/     UI components
convex/         schema, auth helpers, queries/mutations/actions, HTTP endpoints, demo seed
n8n/            docker-compose.yml, setup script, exported workflows, and the AWS image (aws/)
infra/          AWS CDK: n8n on ECS Fargate with RDS, API Gateway, secrets and alarms
scripts/        the demo seed and a request signer for trying the endpoints by hand
tests/          Vitest + convex-test suites
e2e/            Playwright: the happy path and the accessibility scan
docs/           product, architecture, design, integration and security docs
```

---

Built by Micheal Osunbajo for the Fluence Full-Stack Developer take-home.
