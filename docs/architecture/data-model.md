# Data model

The Convex tables, their fields and indexes, and the rules that keep them consistent.

## Data model (`convex/schema.ts`)

| Table              | Fields                                                                                                                                                                                                                                                                                               | Indexes                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `users`            | `tokenIdentifier`, `email`, `firstName`, `role` (`"admin" \| "user"`), `isTrustedLender` (bool), `trustedAt?`, `trustedBy?` (who last changed it), `createdAt`                                                                                                                                       | `by_token`, `by_email`                                                                                                 |
| `tools`            | `ownerId` (→users), `name`, `category` (slug), `condition` (enum), `description`, `status` (`"available" \| "on_loan" \| "removed"`), `listed` (bool, true until removed), `createdAt`, `updatedAt`, `removedAt?`, `removedBy?`, `removedReason?`                                                    | `by_status`, `by_category_status`, `by_listed`, `by_category_listed`, `by_owner_listed`                                |
| `requests`         | `toolId`, `borrowerId`, `lenderId` (denormalized for indexing), `startDate`, `endDate` (ms, start of day UTC), `note?` (max 200, never sent to n8n), `status` (`"pending" \| "approved" \| "declined" \| "cancelled"`), `open` (true while pending or on loan), `createdAt`, `decidedAt?`            | `by_borrower`, `by_borrower_status`, `by_lender_status`, `by_lender_open`, `by_tool_status`, `by_borrower_tool_status` |
| `loans`            | `requestId`, `toolId`, `borrowerId`, `lenderId`, `startDate`, `dueDate`, `status` (`"active" \| "returned"`), `returnedAt?`, `returnedBy?`                                                                                                                                                           | `by_request`, `by_status_due`, `by_borrower`, `by_lender_status`, `by_tool_status`                                     |
| `outbox`           | `eventId` (uuid), `eventType`, `payload` (fixed shape: `toolName`, `startDate`, `endDate`, `recipientFirstName`, `recipientEmail`), `status` (`"pending" \| "delivered" \| "failed"`), `attempts`, `lastError?`, `nextAttemptAt`, `requestId?`, `loanId?`, `deliveredAt?` (when n8n acknowledged it) | `by_eventId`, `by_status_next`, `by_status`, `by_request`                                                              |
| `automationEvents` | `idempotencyKey`, `kind` (`"request_notification" \| "overdue_reminder"`), `status` (`"sent" \| "failed"`), `channel`, `loanId?`, `requestId?`, `occurredAt`, `detail?`                                                                                                                              | `by_key`, `by_loan`, `by_request`, `by_kind`, `by_kind_status`                                                         |

### Notes

- Dates are stored as epoch milliseconds, normalized to the start of the day in UTC. Display them in the user's local time.
- `lenderId` on `requests` and `loans` avoids joins in "Incoming requests" and keeps the authorization checks cheap.
- Convex has no unique constraints. Uniqueness (`eventId`, `idempotencyKey`) is enforced by **check-then-insert inside a single mutation**. Convex mutations are transactional and serializable, so this is race-safe.
- **Categories** are stored as slugs: `power-tools`, `hand-tools`, `garden`, `kitchen`,
  `camping`, `cleaning`, `other`. **Conditions**: `new`, `good`, `fair`, `worn`. Both lists live
  in `convex/lib/validators.ts`; the frontend's labels are type-checked against them.
- **Text is cleaned on the server** before it is stored: whitespace trimmed and collapsed (line
  breaks kept in descriptions, at most one blank line in a row), control characters refused,
  lengths counted in characters. Names 2–80, descriptions 1–500, removal reasons 3–200.
- **Listings are never hard-deleted** (decision record 0003). Removing one sets
  `status: "removed"`, `listed: false` and who, when and why, so past requests and loans keep
  pointing at a real tool.
- **Every list reads through an index and pages with Convex's cursor pagination**; none scans a
  table. `listed` exists so "everything except removed" is an index read that comes back newest
  first; a range over `status` would sort on-loan tools before available ones.
- **The outbox payload's shape is part of the schema**, so a notification can't carry more than
  the email needs.
- **A request's activity timeline is read, not stored**: the request, its loan, its outbox rows
  (`by_request`) and its reminders (`automationEvents.by_loan`) are merged when someone opens it,
  so there's no second copy to keep in step. Rows delivered before `deliveredAt` existed show
  their creation time.
- **Loan dates** are whole calendar days, sent as midnight UTC of the chosen date so a date means
  the same day everywhere. A request's start may be yesterday in UTC (someone west of UTC picking
  their own today in the evening is already on tomorrow's UTC date), at most a year ahead; the
  end is on or after the start; at most 30 days counting both ends. A loan is **overdue** once
  its `dueDate` is before the start of today, UTC.
- **Approving** a request creates the loan, sets the tool `on_loan` and declines every other
  pending request whose dates overlap, in one mutation. Requests that don't overlap stay pending
  and can be approved once the tool is returned.
- **`open`** on a request is what the lender's "Past" list reads: it turns false when a request
  is declined or cancelled, or when its loan is returned.
