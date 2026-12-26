# Authentication and authorization

Who the caller is (Clerk, verified by Convex) and what they may do (checked in every Convex function).

## Authentication

- **Clerk** handles sign-in. `ConvexProviderWithClerk` passes the Clerk session JWT (from the `convex` JWT template that Clerk's Convex integration creates) to Convex.
- `convex/auth.config.ts` points to the Clerk issuer domain (`CLERK_JWT_ISSUER_DOMAIN`), so Convex validates every token itself.
- On first sign-in the client calls `users.store`. It upserts a `users` row keyed by `tokenIdentifier` (or the Clerk user id) and copies the email and name from the **verified identity**, never from client arguments.
- **Admin bootstrap:** `users.store` gives the `admin` role if the identity's email is in the Convex env var `ADMIN_EMAILS` (comma-separated). Roles can't be set from the client.
- **Session token claims:** Convex only sees the claims in Clerk's session token, and the
  Convex integration doesn't include the user's email or name by default. They are added in
  the Clerk dashboard (**Sessions → Customize session token**):

  ```json
  {
    "email": "{{user.primary_email_address}}",
    "email_verified": "{{user.email_verified}}",
    "given_name": "{{user.first_name}}"
  }
  ```

  Only the first name is included: the app shows first names only, so last and full names never
  reach Convex. Without these claims every user gets an empty email and no one can be an admin: `users.store` grants
  the admin role only when `email_verified` is explicitly true, so a misconfigured token fails
  closed.

## Authorization design

All checks happen in `convex/lib/auth.ts` and are called at the top of every function:

```ts
requireUser(ctx); // identity → users row, or throw "Unauthenticated"
requireAdmin(ctx); // requireUser + role === "admin"
requireToolOwner(ctx, toolId); // requireUser + tool.ownerId === user._id (no admin bypass)
```

| Function                                                                  | Rule                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tools.listPublic`                                                        | No auth. Returns `{ _id, name, category }` for the 8 newest available tools only.                                                                                                                                          |
| `tools.listAll`, `tools.listMine`, `tools.get`                            | `requireUser`. Paged; lender's first name and trusted badge only, no emails. Removed tools are not found, except for admins; `get` takes the id from the URL as text, so a malformed id is not found too.                  |
| `tools.create`                                                            | `requireUser`, rate-limited (3 in a row, 10 an hour). Owner and status are set by the server; there is no argument for them.                                                                                               |
| `tools.update` / `tools.remove`                                           | `requireToolOwner` (owners only; admins get no bypass), and the tool must not be `on_loan`. Remove is a soft delete.                                                                                                       |
| `tools.adminRemove`                                                       | `requireAdmin`. Soft delete with a required reason, recording who and when. Its pending requests are declined and their borrowers told.                                                                                    |
| `requests.create`                                                         | `requireUser`, rate-limited (5 in a row, 20 an hour). Not your own tool; the tool listed and available; valid dates; no second pending request for the same tool. The lender comes from the tool.                          |
| `requests.cancel`                                                         | The borrower only, while `pending`.                                                                                                                                                                                        |
| `requests.approve` / `decline`                                            | The lender only (no admin), while `pending`; approve also needs the tool still available.                                                                                                                                  |
| `loans.markReturned`                                                      | The lender, or an admin for a lender who has gone quiet; recorded as `returnedBy`. The loan must be `active`.                                                                                                              |
| `requests.listSent`, `requests.listIncoming`, `requests.myPendingToolIds` | `requireUser`; only the caller's own requests, first names only.                                                                                                                                                           |
| `loans.listAll`, `tools.adminList`, `users.list`                          | `requireAdmin`. Paged; first names only, never an email. `adminList` includes removed listings with the reason and who removed them; `users.list` counts each neighbour's listed tools and completed loans, capped at 100. |
| `users.setTrusted`                                                        | `requireAdmin`. Marks or unmarks a trusted lender and records who and when (`trustedBy`, `trustedAt`); setting the same value changes nothing.                                                                             |
| `activity.forRequest`                                                     | `requireUser`; the request's borrower or lender, or an admin. Anyone else gets the same not-found as a missing request. At most 20 entries, first names only, never an email.                                              |
| `automations.adminNotifications`, `automations.adminReminders`            | `requireAdmin`. Paged, newest first, optionally only failed; event, tool, first name, status, attempts and last error, never an email or the rest of the payload.                                                          |
| `automations.retry`                                                       | `requireAdmin`. Only a `failed` notification: back to `pending` with no attempts counted, and a delivery starts now. Logged with the event ID.                                                                             |
| `seed.demo`, `seed.reset`                                                 | Internal: not callable from a browser, only through `npx convex run` (`npm run seed`). Demo neighbours get the role sign-in gives anyone, from `ADMIN_EMAILS`; reset touches only rows involving them.                     |

Every state transition checks the **current** status, so a double-click or a stale UI can't approve an already-declined request.

**Errors.** Every refusal is a `ConvexError` with a fixed `code` (`UNAUTHENTICATED`,
`FORBIDDEN`, `NOT_FOUND`, `INVALID`, `CONFLICT`, `RATE_LIMITED`) and a message written for
people (`convex/lib/errors.ts`). The UI branches on the code. A removed tool reads as
`NOT_FOUND` to its owner and everyone else, so its existence isn't confirmed to anyone but
admins.

**Admins remove; they don't edit.** `requireToolOwner` has no admin bypass. An admin can take any
listing off the board through `tools.adminRemove`, which keeps the reason, but can't change
what a neighbour wrote (decision record 0003).

**Lenders decide; admins don't.** Only the lender approves or declines a request on their tool.
An admin's powers over other people's things are the brief's: remove a listing, see every loan,
mark a lender trusted, and close a loan as returned when a lender has gone quiet, which is
recorded. Someone who isn't one of a request's two people gets `NOT_FOUND` for it, so its
existence isn't confirmed.
