# Decisions

One short record per significant choice: what was decided, what else was considered, and why.
Records are numbered and never rewritten; a later decision that changes one says which record it
replaces.

## Format

```markdown
# 0001. Title in sentence case

Date: YYYY-MM-DD · Status: accepted | replaced by 000N

## Context

The problem and the constraints, in a few sentences.

## Decision

What was chosen.

## Alternatives

- Option: why not.

## Consequences

What this makes easier, and what it costs.
```

## Records

| #    | Decision                                                                                            |
| ---- | --------------------------------------------------------------------------------------------------- |
| 0001 | [Convex owns the data and every authorization decision](0001-convex-owns-data-and-authorization.md) |
| 0002 | [An outbox delivers notifications to n8n](0002-outbox-for-notifications.md)                         |
| 0003 | [Listings are soft-deleted, and only owners edit them](0003-soft-delete-and-owner-only-edits.md)    |
| 0004 | [n8n keeps the signing secrets in credentials](0004-n8n-secrets-in-credentials.md)                  |
| 0005 | [n8n runs on AWS ECS behind API Gateway for the live demo](0005-n8n-on-aws.md)                      |
