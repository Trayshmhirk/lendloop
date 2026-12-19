# LendLoop: Product Requirements Document

What LendLoop does and for whom. How it is built is in [the architecture docs](../README.md).

## 1. Overview

LendLoop is a neighborhood tool-lending board. Neighbors list tools they're willing to lend, request to borrow tools for a date range, and get automated notifications and overdue reminders through n8n.

**Tagline:** "Borrow what you need. Lend what you don't."

**Required stack**

| Layer                | Choice                           |
| -------------------- | -------------------------------- |
| Frontend             | Next.js (App Router), TypeScript |
| Auth                 | Clerk                            |
| Data + backend logic | Convex                           |
| Workflow automation  | n8n (self-hosted via Docker)     |

## 2. Users and roles

| Role    | Who                    | Can do                                                                                                                                                                                                                         |
| ------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Visitor | Not signed in          | See the public page: tagline and a read-only list of available tools (name and category only).                                                                                                                                 |
| User    | Any signed-in neighbor | Create, edit and delete **only their own** listings. Request to borrow other people's tools. Approve or decline requests **on their own tools**. Mark loans of their own tools as returned. Cancel their own pending requests. |
| Admin   | Seeded via config      | Everything a user can do, plus: remove **any** listing, view **all** loans, and mark a lender as **Trusted Lender**.                                                                                                           |

Roles live in Convex (the `users` table) and are **never** taken from the client. The first admin(s) are bootstrapped from an `ADMIN_EMAILS` environment variable.

## 3. User stories

### Visitor

- As a visitor, I can see what tools are available nearby (name and category only), so I know whether it's worth signing up.
- As a visitor, I can click "Sign in to lend or borrow" to sign in with Clerk.

### User (lender)

- I can list a tool with a name, category, condition and short description.
- I can edit or delete my own listings (not while the tool is currently on loan).
- I can see incoming borrow requests for my tools, and approve or decline each one.
- I can mark a loan of my tool as returned.

### User (borrower)

- I can browse all tools with their availability status and filter them by category.
- I can request to borrow an available tool for a start and end date.
- I can see my requests and their status, and cancel a request while it's pending.
- I get notified when my request is approved or declined, and reminded if my loan is overdue.

### Admin

- I can remove any listing (for example, a spam or unsafe listing).
- I can view all loans across the platform.
- I can mark or unmark a user as a Trusted Lender, and the badge shows on their listings.

## 4. Functional requirements

### 4.1 Public page (`/`)

- Company name **LendLoop** and the tagline.
- Read-only list of **available** tools from Convex: **name and category only**. No owner name, email, description or condition.
- A "Sign in to lend or borrow" button wired to Clerk.
- When signed in, a link into the app instead.

### 4.2 Tool listings

- Fields: `name` (required, max 80 chars), `category` (enum: power tools, hand tools, garden, kitchen, camping, cleaning, other), `condition` (enum: new, good, fair, worn), `description` (required, max 500 chars).
- Validate every field on the server (Convex argument validators plus length checks), not only in the form.
- Availability status is shown on every tool: **Available**, **On loan** or **Removed** (hidden from everyone except admins).
- Owners can't delete or edit a tool that is currently on loan.

### 4.3 Borrow requests and loans

- A borrower can't request their own tool.
- The date range must be valid: start date ≥ today, end date ≥ start date, maximum 30 days.
- A borrower can't have more than one pending request for the same tool.
- **Request statuses:** `pending` → `approved` | `declined` | `cancelled`.
- Approving a request:
  - Creates a **loan** (status `active`, `dueDate` = the request's end date).
  - Sets the tool to **On loan**.
  - Automatically declines other pending requests for that tool whose dates overlap.
  - All of this happens in **one Convex mutation**, so it's atomic.
- **Loan statuses:** `active` → `returned`. A loan is **overdue** when it's `active` and its `dueDate` is before the start of today.
- Marking a loan as returned sets `returnedAt` and makes the tool **Available** again. The lender or an admin can do this.

### 4.4 Views (signed-in)

- **All tools:** every non-removed tool with availability, filterable by category, with a "Trusted Lender" badge where applicable.
- **My listings:** my tools, with edit/delete and their current status.
- **My requests:** requests I've made, with status, dates and the loan's automation activity.
- **Incoming requests:** requests on my tools, with approve/decline, and active loans with "Mark as returned".
- **Admin** (admins only): all listings with a remove action, all loans, and users with a Trusted Lender toggle.

### 4.5 Role-based access control

- Enforced in **every Convex query and mutation** through shared helpers (`requireUser`, `requireAdmin`, `requireToolOwner`). Hiding buttons in the UI is a convenience only.
- Queries return only the data the caller is allowed to see. For example, a borrower sees the lender's first name, never their email.
- Unauthorized attempts throw a clear error and change nothing.

## 5. Automation requirements (n8n)

### 5.1 Workflow 1: Request notification

- **Trigger:** a borrow request is created or changes status (approved, declined or cancelled).
- Convex calls an n8n **Webhook** with a signed payload containing only the fields needed:
  `eventId`, `eventType`, `toolName`, `startDate`, `endDate`, `recipientFirstName`, `recipientEmail`.
- n8n verifies the signature, then emails the relevant user through **Mailpit**, a local SMTP inbox that reviewers can open at `localhost:8025`. The brief accepts a logged mock, but real emails in a local inbox make the demo clearer and cost nothing.
  - New request → the lender.
  - Approved or declined → the borrower.
- Invalid or missing signature → respond **401** and do nothing.

### 5.2 Workflow 2: Overdue reminders

- **Trigger:** a Schedule node, daily (for example at 09:00 WAT). Add a manual trigger for demos.
- n8n fetches overdue loans from a **signed Convex HTTP endpoint**, sends a reminder to each borrower, then **writes the reminder status back** to Convex through a second signed endpoint.
- **Idempotent:** the write-back uses the key `overdue:{loanId}:{YYYY-MM-DD}`. Retrying the same day must never create a second reminder record or send a second reminder.

### 5.3 Security of the integration (both directions)

- HMAC-SHA256 signatures with shared secrets, verified on the receiving side.
- Replay protection: include a timestamp, and reject requests older than 5 minutes.
- Secrets live in environment variables and n8n credentials. **Never** in code, and never in exported workflow JSON.

### 5.4 Failure handling

- Convex → n8n: delivered through an **outbox** with retries and exponential backoff. After the maximum number of attempts the event is marked `failed`, and the failure is visible in the database and the admin view.
- n8n → Convex: HTTP Request nodes use **Retry On Fail**.
- An **error workflow** is attached to both workflows, so no run fails silently.

### 5.5 Bonus: automation activity in the app

- Each loan or request shows its recent automation events, for example "Reminder sent 2 days ago" or "Approval notification sent".

## 6. Non-functional requirements

- **Security:** server-side authorization on every function, input validation, signed webhooks with replay protection, no secrets in the repo, least-privilege data in every response and payload.
- **Privacy / data minimization:** the public page exposes no personal data. Webhook payloads carry only the fields the workflow needs. Logs never contain secrets or full payloads.
- **Reliability:** atomic state changes, an outbox with retries, idempotent write-backs, an error workflow.
- **UX:** clean and minimal, mobile-friendly, clear empty states, loading states and error messages.
- **Docs:** the README gets a reviewer from clone to working app with no guesswork.

## 7. Out of scope

- Real geolocation or "nearby" search
- Payments or deposits
- Chat between users
- Photo uploads
- Production deployment (covered in the "Production notes" section of the README instead)

## 8. Acceptance criteria (demo checklist)

1. A visitor sees the tagline and available tools (name and category only), and can sign in.
2. User A lists a tool. User B sees it, filters by its category and requests it for valid dates.
3. User A receives a "new request" notification through n8n. The signature is verified in the n8n run log.
4. User A approves it. User B gets an "approved" notification. The tool shows **On loan**.
5. Calling a Convex mutation directly as User B to edit or delete User A's tool fails with an authorization error.
6. An admin removes a listing, views all loans and marks User A as Trusted Lender. The badge appears.
7. A loan whose due date is in the past shows up as overdue. Running the reminder workflow sends a reminder and writes the status back. Running it again the same day creates **no** duplicates.
8. Sending a webhook with a wrong signature gets a 401 and appears nowhere.
9. Stopping n8n and creating a request leaves the event in the outbox as retrying, then failed after the maximum attempts. Starting n8n again lets new events deliver.
10. Grepping the repo and the exported workflow JSON finds no secrets.
11. `npm test` passes, covering the authorization rules, state transitions, HMAC verification and idempotent write-backs (see [testing strategy](../testing/strategy.md)).
12. The live demo URL and a 60–90 second walkthrough video are linked at the top of the README.
