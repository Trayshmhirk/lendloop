# System overview

How LendLoop is structured and why. Read [the PRD](../product/prd.md) first for the product requirements.

## Versions and tooling (as of December 2026)

| Tool    | Version / note                                                                                                                                                         |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | **22.12+**. Recent Convex and Vitest releases require it. Pin it in `package.json` `engines` and `.nvmrc`.                                                             |
| Next.js | **16**, App Router, React 19, Tailwind CSS 4, TypeScript strict. In Next.js 16, route protection lives in **`proxy.ts`** (the file formerly named `middleware.ts`).    |
| Clerk   | `@clerk/nextjs`. Turn on Clerk's **Convex integration** in the Clerk dashboard, which creates the `convex` JWT template for you.                                       |
| Convex  | Latest. Uses queries, mutations, actions, HTTP actions and the scheduler.                                                                                              |
| n8n     | **2.x**, self-hosted in Docker. **Pin an exact image tag.** Check the current docs on how Code nodes read env vars and which built-in modules (`crypto`) they can use. |
| Mailpit | A local email catcher (SMTP on port 1025, web inbox on 8025). Lets n8n send **real emails** locally, with nothing leaving your machine.                                |
| Tunnel  | `cloudflared tunnel --url http://localhost:5678` (no Cloudflare account needed) or ngrok.                                                                              |
| Tests   | Vitest + `convex-test` for backend rules; Playwright optional for one end-to-end flow.                                                                                 |

> Library APIs change. Before implementing each piece, check the current official docs. Don't rely on memory or older tutorials. The design below doesn't depend on any one version.

## How the pieces fit

```txt
                     ┌──────────────────────────┐
   Browser ────────► │  Next.js (App Router)    │
                     │  Clerk UI + proxy.ts     │
                     └────────────┬─────────────┘
                                  │ Convex client (Clerk JWT)
                                  ▼
                     ┌──────────────────────────┐
                     │  Convex                  │
                     │  queries / mutations     │  ◄── all authorization lives here
                     │  actions (outbound HTTP) │
                     │  HTTP endpoints (/n8n/*) │
                     │  scheduler (retries)     │
                     └──────┬────────────▲──────┘
        signed webhook      │            │   signed GET / POST
        (Convex → n8n)      ▼            │   (n8n → Convex)
                     ┌──────────────────────────┐
                     │  n8n (Docker)            │
                     │  1. request-notification │
                     │  2. overdue-reminders    │
                     │  3. error-handler        │
                     └──────────────────────────┘
                                  │
                                  ▼
                     Notification channel: email through Mailpit
                     (local SMTP catcher, inbox at :8025)
```

### Principles

- **Convex is the single source of truth** for data _and_ authorization. The Next.js UI hides things for convenience only.
- **Least data everywhere:** public queries, webhook payloads and HTTP responses carry only the fields they need.
- **Every cross-system call is signed, verified, retried and idempotent.**

## Repository layout

```txt
lendloop/
├── app/                        # Next.js App Router
│   ├── (public)/page.tsx       # Public landing: static, cached list of available tools
│   ├── (app)/                  # Signed-in area; its layout holds Clerk + Convex providers
│   │   ├── tools/page.tsx      # Browse: category and availability filters in the URL
│   │   ├── tools/[toolId]/     # A tool's page: description and the request button
│   │   ├── my/listings/        # Your tools: list, edit, delete
│   │   ├── requests/           # Incoming and My requests (?tab=)
│   │   └── admin/
│   └── (auth)/                 # Clerk sign-in and sign-up
├── components/
├── lib/                        # client-side helpers (formatting, constants)
├── proxy.ts                    # Clerk route protection (Next.js 16 name for middleware)
├── tests/
│   ├── convex/                 # convex-test: authorization, state transitions, idempotency
│   ├── hmac.test.ts            # sign/verify, tampered body, expired timestamp
│   └── e2e/                    # optional Playwright happy path
├── convex/
│   ├── schema.ts
│   ├── auth.config.ts          # Clerk issuer for Convex JWT validation
│   ├── lib/
│   │   ├── auth.ts             # requireUser, requireAdmin, requireToolOwner
│   │   ├── hmac.ts             # sign / verify (Web Crypto)
│   │   └── validators.ts       # shared arg validators + length checks
│   ├── users.ts                # store/sync user, admin: list users, toggle trusted
│   ├── tools.ts                # public list, CRUD, admin remove
│   ├── requests.ts             # create, cancel, approve, decline
│   ├── loans.ts                # markReturned, my loans, admin list
│   ├── outbox.ts               # enqueue + deliver (action) + retry scheduling
│   ├── automation.ts           # automation events queries, write-back logic
│   └── http.ts                 # /n8n/overdue-loans, /n8n/reminder-status
├── n8n/
│   ├── docker-compose.yml
│   └── workflows/
│       ├── request-notification.json
│       ├── overdue-reminders.json
│       └── error-handler.json
├── .env.example
├── docs/                       # product, architecture, design, integrations, testing
└── README.md
```
