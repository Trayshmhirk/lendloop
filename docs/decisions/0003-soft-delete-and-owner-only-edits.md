# 0003. Listings are soft-deleted, and only owners edit them

Date: 2026-12-21 · Status: accepted

## Context

A tool listing outlives its time on the board: requests and loans point at it, and admins need
to see what was removed and why. The original authorization table also let admins pass the
owner check, which would let an admin rewrite a neighbour's listing without a trace.

## Decision

- Removing a listing, by its owner or by an admin, never deletes the document. It sets
  `status: "removed"`, `listed: false`, `removedAt`, `removedBy` and `removedReason`.
- Removed tools are invisible to everyone except admins; to others they read as not found.
- Only the owner can edit or delete their listing, and only while it isn't on loan.
- Admins have one action on other people's listings: `tools.adminRemove`, with a required
  reason that is kept.

## Alternatives

- Hard delete: simplest, but leaves requests and loans pointing at nothing and erases the
  record of an admin's moderation.
- Admins pass the owner check: convenient for fixing typos, but an admin could change what a
  neighbour offered without their knowledge, and nothing would show it.

## Consequences

- History stays intact and moderation is auditable, which is the habit regulated domains need.
- Removed listings keep their text. A production version would add a retention period after
  which removed listings are anonymised (README, production notes).
- Every list query must exclude removed tools; the `listed` flag and its indexes make that an
  index read rather than a filter.
