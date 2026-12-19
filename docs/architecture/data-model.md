# Data model

The Convex tables, their fields and indexes, and the rules that keep them consistent.

## Data model (`convex/schema.ts`)

| Table              | Fields                                                                                                                                                                                                      | Indexes                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `users`            | `tokenIdentifier`, `email`, `firstName`, `role` (`"admin" \| "user"`), `isTrustedLender` (bool), `createdAt`                                                                                                | `by_token`, `by_email`                              |
| `tools`            | `ownerId` (→users), `name`, `category` (enum), `condition` (enum), `description`, `status` (`"available" \| "on_loan" \| "removed"`), `createdAt`, `updatedAt`                                              | `by_owner`, `by_status`, `by_category_status`       |
| `requests`         | `toolId`, `borrowerId`, `lenderId` (denormalized for indexing), `startDate`, `endDate` (ms, start of day UTC), `status` (`"pending" \| "approved" \| "declined" \| "cancelled"`), `createdAt`, `decidedAt?` | `by_borrower`, `by_lender_status`, `by_tool_status` |
| `loans`            | `requestId`, `toolId`, `borrowerId`, `lenderId`, `startDate`, `dueDate`, `status` (`"active" \| "returned"`), `returnedAt?`                                                                                 | `by_status_due`, `by_borrower`, `by_lender`         |
| `outbox`           | `eventId` (uuid), `eventType`, `payload` (minimal object), `status` (`"pending" \| "delivered" \| "failed"`), `attempts`, `lastError?`, `nextAttemptAt`, `requestId?`, `loanId?`                            | `by_eventId`, `by_status`                           |
| `automationEvents` | `idempotencyKey`, `kind` (`"request_notification" \| "overdue_reminder"`), `status` (`"sent" \| "failed"`), `channel`, `loanId?`, `requestId?`, `occurredAt`, `detail?`                                     | `by_key`, `by_loan`, `by_request`                   |

**Notes**

- Dates are stored as epoch milliseconds, normalized to the start of the day in UTC. Display them in the user's local time.
- `lenderId` on `requests` and `loans` avoids joins in "Incoming requests" and keeps the authorization checks cheap.
- Convex has no unique constraints. Uniqueness (`eventId`, `idempotencyKey`) is enforced by **check-then-insert inside a single mutation**. Convex mutations are transactional and serializable, so this is race-safe.
