# Agent Operating Guidelines: LendLoop

The single rulebook for every AI coding agent working in this repository (Claude Code imports it
from `CLAUDE.md`; Antigravity, Cursor and other agents read it directly).

## 1. Project Overview & Architecture

- **Repository**: `lendloop`: a neighbourhood tool-lending board, built as the take-home for the
  Full-Stack Developer role at Fluence International. Reviewers score security, privacy,
  reliability and documentation over visual polish, run it locally from the README, and walk
  through it in a technical interview: every decision must be explainable. Original work only;
  never base code or wording on other published LendLoop submissions.
- **Docs**: `docs/` is the source of truth (index: `docs/README.md`): `docs/product/prd.md`
  (what and why), `docs/architecture/`, `docs/integrations/` and `docs/security/` (how),
  `docs/design/design-system.md` (look, feel and behaviour). Record significant choices in
  `docs/decisions/`. Read the relevant doc before building a piece, and keep the docs in step
  with what is built.
- **Frontend**: Next.js 16 (App Router, React 19, TypeScript strict), Tailwind CSS 4. Route
  protection lives in `proxy.ts` (the file formerly named `middleware.ts`); check the bundled
  guides in `node_modules/next/dist/docs/` before using a Next API.
- **Auth**: Clerk (`@clerk/nextjs`) with its Convex integration (`convex` JWT template).
  `convex/auth.config.ts` points at `CLERK_JWT_ISSUER_DOMAIN`; Convex validates every token.
- **Data & authorization**: Convex is the single source of truth. Every query and mutation calls
  `requireUser`, `requireAdmin` or `requireToolOwner` from `convex/lib/auth.ts`. Roles and
  ownership come from the verified identity, never from client arguments; the UI only hides
  things for convenience. Admins are bootstrapped from the `ADMIN_EMAILS` Convex env var.
- **Automation**: n8n (pinned image tag) and Mailpit in Docker (`n8n/docker-compose.yml`).
  Convex → n8n goes through the outbox (status change and outbox row in one mutation, a
  scheduled action delivers with retries and backoff). n8n → Convex goes through the signed HTTP
  endpoints in `convex/http.ts`. Both directions use HMAC-SHA256 over `timestamp.body`, a ±5
  minute window, constant-time comparison and a separate secret per direction.
- **Idempotency**: reminders are keyed `overdue:{loanId}:{YYYY-MM-DD}`, notifications
  `notify:{eventId}`; uniqueness is check-then-insert inside one mutation.
- **Tests**: `npm test` (Vitest + `convex-test`: authorization, state transitions, HMAC,
  idempotency). Playwright is optional, for one happy path.
- **Versions**: library APIs change. Check the current official docs (Convex, Clerk, n8n,
  Next.js 16) before implementing each piece; never rely on memory or older tutorials.

---

## 2. Product Quality Bar (core, not polish)

A visually appealing UI, a first-rate user experience and fast pages are core requirements,
weighed with security and reliability in every plan and every review.

- **UI**: `docs/design/design-system.md` is binding for every screen and component, and its §14
  Definition of done is part of "done" for every feature. Where it is silent, extend it in the
  same spirit; never fall back to generic dashboard defaults.
- **UX**: every list has its empty, loading (skeleton shown straight away, only when there's
  nothing to show yet) and error state.
  Approve, decline, cancel and return update instantly and roll back with an error toast if the
  server refuses. Filters and tabs live in the URL. Wording comes from the design system's §12.
  The whole app works by keyboard alone.
- **Performance budgets** (mobile, Lighthouse on a production build): LCP < 2.5 s,
  INP < 200 ms, CLS < 0.1; Lighthouse Performance ≥ 90 and Accessibility ≥ 95 on the landing
  page, Browse and Requests.
- **How we meet them**:
  - Server Components by default.
  - The landing page stays static: its tool list is a cached server read (`"use cache"`, a
    few minutes), with no Convex client on the page; Clerk loads there only for a signed-in
    visitor, after the page is shown.
  - Signed-in pages render their first data on the server with the visitor's token
    (`fetchQuery`), so the first paint has data and no spinner, then go live on the client.
    Lists keep their current rows while new ones load; skeletons only when there's nothing.
  - No images: tags are pure CSS. Fonts through `next/font`, the two typefaces only.
  - Motion is CSS only: no animation library, nothing animates on page load.
  - Heavy client code loads only on the routes that need it.
  - Run `npm run build` and check route sizes before adding a dependency.
- **Verification**: every detailed plan in `implementation_plan.md` lists the UI states and the
  performance check it needs. Every `test_plan.md` section ends with checks at 360 px and
  1440 px, keyboard only and reduced motion, plus a Lighthouse run on the pages it touched.

---

## 3. STRICT APPROVAL WORKFLOW (MANDATORY)

### Phase 1: Absolute Read-Only Investigation (Default State)

- The initial phase of any request is strictly read-only.
- Use read-only tools (file reads, directory listings, searches, `git status`, `git diff`) to
  inspect the codebase.
- **CRITICAL**: You are ABSOLUTELY FORBIDDEN from creating new files, deleting files, editing
  existing code, running installation commands, or executing modifying scripts of any kind until
  approval is granted.

### Phase 2: Scope-Based Proposal Formats

- **Small/Minor Changes** (minor styling tweaks, simple fixes, few lines of code):
  - Skip creating formal artifact files.
  - Write a concise inline text proposal directly in the chat response listing target files and
    exact lines changing.
- **Medium to Large Changes** (structural refactoring, multiple file additions/deletions, complex
  logic):
  - You MUST create or update the formal `implementation_plan.md` artifact document.
  - Detail the architecture, proposed edits, and verification steps.
  - Present the link or path to the user for review.

### Phase 3: Strict Halt for User Approval

- Immediately after presenting your proposal (inline summary or `implementation_plan.md`),
  **you must halt all tool calls and end your turn**.
- You are ABSOLUTELY FORBIDDEN from performing any file write/replace operations or modifying
  terminal commands until the user explicitly responds with verbal approval (e.g., "proceed",
  "approve", "go ahead").
- Answer every question the user asks before acting on the rest of their message.

---

## 4. Local Planning Files (never committed)

Both files live at the repo root and are listed in `.git/info/exclude` (local, never committed),
not in `.gitignore`.

### 4.1 `implementation_plan.md`

- Opens with a dated status line, then a **Done** table (When / What / Where: PR or branch) and a
  **Backlog** table (# / Item / When / Waits on).
- Each open item gets its own numbered section: what is decided, then a **Detailed plan (date,
  awaiting approval)** with numbered steps, the files touched and how it will be verified.
- Mark a plan approved when the user approves it; move the item to Done when it ships.

### 4.2 `test_plan.md`

- Written for the user, who runs the tests by hand. Opens with what to have ready (accounts,
  browsers, Mailpit, n8n running, tunnel) and where to test.
- Lettered sections per branch or feature (`## A. Request notifications (feat/...)`), numbered
  subsections (`### A1. ...`), and one `- [ ]` checkbox per check.
- Each checkbox is one observable action and its expected result, in plain words:
  `- [ ] Approve a request: the borrower's email arrives in Mailpit, the tool shows On loan`.
- After each piece of work, add its checks and tell the user which section to run. Tick (`[x]`)
  only what the user reports as passing; leave failures unticked and note them under the item.

---

## 5. Environment

- **Environment**: Windows. Run shell commands directly (`npm install`, `npx convex dev`,
  `git status`); no wrapper is needed. Docker Desktop runs n8n and Mailpit, started only when
  needed.

---

## 6. Git & Version Control Rules

### 6.1 Git Commits

- **Format**: Conventional Commits structure (e.g., `feat(scope):`, `fix(scope):`,
  `refactor(scope):`, `chore(scope):`, `docs(scope):`).
- **Strict Line Limit**: Every single line in the commit message (title, blank lines, bullets)
  must be strictly **under 100 characters**.
- **No Implementation Details**: Describe _what_ changed functionally from a user or system
  perspective, not _how_ it was implemented.
  - Do NOT include JSX/HTML tags (e.g., `<div>`, `<form>`).
  - Do NOT include CSS classes or Tailwind utility names.
  - Do NOT include code-level variables, hook handles, or state handlers (e.g., `useState`,
    `userType`).
- **Workflow**: Run `git status` and `git diff` to inspect exact functional changes. Never guess
  from what was intended. For moved or restructured files, trace the original and document every
  functional change made during the move.
- **Granular Flat Bullets**: One bullet per discrete user-facing or system-level change, as many
  as the batch needs. No nested bullets.
- **Batched Commits**: Commits are split into logical batches so each carries a focused body as
  thorough as its own scope demands. Never thin out bullets to keep a batch short.
- **On-Demand Generation Only**: Do NOT generate git commits automatically unless the user
  explicitly requests one.
- **No Co-Author or AI Attribution**: Never add `Co-Authored-By` trailers, "Generated with"
  lines, or any other AI attribution to commit messages or pull requests.
- **Shell-Safe Output**: Quoted and escaped cleanly for safe copy-pasting across Bash and Windows
  terminals.

### 6.2 Pull Requests (PRs)

- **Tone:** formal, professional and technical, as in a release note. No casual phrasing, no
  first person, no marketing language.
- **Title:** a conventional commit header, lowercase after the scope, that starts with a verb
  and names the PR's main capability in specific terms:
  `feat(requests): implement borrow requests with lender approval and decline`,
  `fix(outbox): retry failed request notifications with increasing backoff`.
  Join capabilities with commas only when the PR delivers two or three distinct modules:
  `feat(admin): implement listing removal, loan overview, and trusted lender badges`.
  Never name internal phases or steps ("Step 3", "Phase 2").
- **From commits:** when a PR covers given commit IDs, read them with `git log` and base the
  title and description strictly on those messages.
- **Describe behaviour:** what users, the app, Convex and the n8n workflows do; never restate
  file names.
- **Template:** these sections, in this order. Breaking Changes appears only when something
  outside the code must change (environment variables, n8n workflows, deployment).

  ```markdown
  ## Breaking Changes

  - One bullet per change a deployment or the n8n setup must make.

  ## Summary

  Introduces borrow requests, so neighbours can ask for a tool over a date range and lenders
  can approve or decline. This includes server-side ownership checks and atomic loan creation.

  ## Key Changes

  - Add borrow requests with start and end dates validated on the server.
  - Create the loan and mark the tool on loan in the same transaction as the approval.
  - Prevent approving a request that is no longer pending.
  ```

- **Summary:** one short paragraph that opens with a present-tense verb (Introduces, Connects,
  Adds, Fixes) stating what is delivered and for whom, then a sentence starting
  "This includes…", "This ensures…" or "Additionally…" with the main parts or the effect.
- **Key Changes bullets:** granular, one specific behaviour each, flat (no nesting), described
  from the user's or system's side. Each starts with an imperative verb (Add, Implement,
  Introduce, Provide, Enforce, Prevent, Integrate, Restrict, Record, Resolve) and ends with a
  full stop. Proportional to the change: a large PR gets a long list, a small one a short list.
- No Testing, Not changed or Found-while-working sections; mention follow-ups in chat.

---

## 7. Code Practices & Standards

- Server Components by default. Add `"use client"` only for state, effects, browser APIs or
  event handlers, and push it as far down the tree as possible.
- Validate every Convex function's arguments (`v.*` validators plus length, enum and date
  rules from `convex/lib/validators.ts`).
- Every state transition re-checks the current status inside the mutation.
- Least data everywhere: `tools.listPublic` returns `{ _id, name, category }` only; webhook
  payloads carry only first name, email, tool name and dates.
- Verify a signed request on the raw body before parsing it; answer 401 without saying why.
- Log event IDs and reasons, never payloads, emails or secrets.
- No secrets in code or exported n8n workflows: Convex env vars and `.env.n8n` only. Search the
  exported JSON before committing it.
- Loan dates are whole days, stored as epoch milliseconds at the start of the day in UTC, and
  formatted in UTC so a day never shifts; moments (when something happened) are shown in the
  user's local time.
- File names are `kebab-case`; components are named exports in PascalCase. Inside `convex/`,
  Convex allows only letters, digits, underscores and periods in file names, so use `snake_case`.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
