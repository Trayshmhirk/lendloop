# Signing and secrets

How every call between Convex and n8n is authenticated, where the secrets live, and what data
crosses each boundary. The flows that use this scheme are in
[n8n automation](../integrations/n8n-automation.md).

## Signing scheme

Both directions use the same scheme with a **different secret per direction**:

| Direction    | Secret                 | Signed string                                |
| ------------ | ---------------------- | -------------------------------------------- |
| Convex → n8n | `CONVEX_TO_N8N_SECRET` | `${timestamp}.${rawBody}`                    |
| n8n → Convex | `N8N_TO_CONVEX_SECRET` | `${timestamp}.${rawBody}` (POST)             |
| n8n → Convex | `N8N_TO_CONVEX_SECRET` | `${timestamp}.GET./n8n/overdue-loans.` (GET) |

Headers: `X-LendLoop-Timestamp: <epoch ms>` and `X-LendLoop-Signature: sha256=<hex>`, where the
signature is HMAC-SHA256 of the signed string.

**Verification, in this order, on every receiving endpoint:**

1. Read the **raw** body text. Never parse first and re-serialise: the bytes must match.
2. Reject if the timestamp is missing or more than **5 minutes** from now (replay window).
3. Recompute the HMAC and compare in **constant time**. Convex uses Web Crypto's
   `crypto.subtle.verify`, which compares in constant time by design, so there's no
   hand-written comparison (`convex/lib/hmac.ts`).
4. Only then parse the JSON and validate its fields.

Any failure answers **401** with no reason given, and logs the event ID (if any) and the failure
kind, never the payload or the signature.

## Secrets

- Each secret is 32 random bytes (`openssl rand -hex 32`). A leak in one direction does not let
  an attacker forge calls in the other.
- They live in Convex environment variables and in n8n **Crypto credentials**, encrypted in
  n8n's database with `N8N_ENCRYPTION_KEY` (from the git-ignored `.env.n8n`). `npm run n8n:setup`
  copies them from Convex into the credentials. Workflows can't read environment variables, so
  no expression can reach the encryption key, and no secret appears in a node parameter or an
  exported workflow (decision record 0004).
- Exported workflow JSON is searched for secrets before it is committed. Credential references
  appear only as names and IDs.
- Secret scanning runs in three places: `secretlint` on every staged file in the pre-commit
  hook, `npm run secrets:check` on the whole tree in CI, and `gitleaks` over every commit in
  CI, because a key added and later deleted still lives in history. Rules are in
  `.secretlintrc.json` (Clerk secret keys, Convex deploy keys, 64-character HMAC secrets, any
  long value assigned to a `*SECRET*`, `*TOKEN*` or `*API_KEY*` setting, and `.env` files).

## Data minimisation

- The public tool list returns `{ _id, name, category }` and nothing else.
- Signed-in views show first names and the trusted-lender badge; never emails.
- Webhook payloads carry only `eventId`, `eventType`, `toolName`, `startDate`, `endDate`,
  `recipientFirstName` and `recipientEmail`.
- The overdue-loans endpoint returns only what the reminder email needs.
- Logs record event IDs and reasons; never payloads, emails or secrets.

## Authorization

Signing proves a call came from n8n or Convex. What a signed-in user may do is decided
separately, in every Convex function: see [authorization](../architecture/authorization.md).
