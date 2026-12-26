# 0002. An outbox delivers notifications to n8n

Date: 2026-12-19 · Status: accepted

## Context

When a borrow request is created, approved, declined or cancelled, n8n must email someone.
Convex mutations are transactional and can't make network calls, and n8n may be down, slow or
behind a tunnel that changes. A notification must never be lost, and must never block or undo
the status change that caused it.

## Decision

The mutation that changes a request's status also inserts an `outbox` row in the same
transaction and schedules an internal action to deliver it. The action signs the payload, posts
it to n8n, and records the result: delivered, or retried with backoff (30 s, 2 min, 10 min,
30 min) until it is marked `failed`, which the admin Automations view shows. Each event carries
a stable `eventId`, so a retry is recognisable as the same event.

Each attempt first claims its row (still pending and due, then leased for a minute), so two
deliveries never send it at once, and a cron every 5 minutes picks up any due row a crash or a
deploy left behind. The retry state is the row itself, not a retry component: the outbox
already holds the attempts, the next attempt and the last error, and it's what admins see.

## Alternatives

- Call n8n from the mutation: not possible in Convex, and it would tie the user's action to
  n8n's availability.
- Schedule the action without a stored row: a crash or a failed attempt leaves no record to
  retry or to show an admin.
- A third-party queue: another service for reviewers to run, for a volume of a few events a
  day.

## Consequences

- The status change and the intent to notify are atomic: both happen or neither does.
- Delivery is at-least-once; the receiving side treats `eventId` as the deduplication key.
- Failures are visible in the product, not only in logs.
- Until n8n is configured, rows wait as `pending`: the app works without it, and the queued
  notifications go out once it's set up.
