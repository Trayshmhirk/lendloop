# 0004. n8n keeps the signing secrets in credentials, not environment variables

Date: 2026-12-25 · Status: accepted

## Context

n8n verifies the webhook Convex calls and signs its own calls back, so it needs both signing
secrets. The original plan passed them in as environment variables and read them in Code nodes
through `$env`. Since n8n 2.0, workflows can't read environment variables by default, and the
switch is all or nothing: turning it on lets any expression in any workflow read every variable,
including `N8N_ENCRYPTION_KEY`, which decrypts every stored credential. Code nodes also run in a
separate task runner now, where importing Node's `crypto` needs its own allowlist.

## Decision

Each secret is an n8n Crypto credential, and the built-in Crypto node computes the HMAC with it.
Environment access stays blocked. A Code node compares the expected and received signatures with
a constant-time loop over the hex strings, without importing any module. A setup script creates
the credentials with fixed IDs, reading the values from the Convex deployment, so the imported
workflows find them and nobody copies a secret by hand.

## Alternatives

- `$env` with environment access turned on: simplest, but it exposes the encryption key to every
  expression.
- Allowing `crypto` in the task runner and doing everything in a Code node: needs a custom runner
  config, and the secret would still have to come from somewhere a workflow can read.
- Credentials created by hand in the editor: the same security, but every reviewer would then
  relink each node to its credential after importing.

## Consequences

- Exported workflows hold only credential names and IDs; the secrets are encrypted at rest in
  n8n's database.
- Setup is one command (`npm run n8n:setup`), safe to repeat.
- Rotating a secret means setting it on Convex and running the setup again.
