# Environment and deployment

Every environment variable, where it lives, and how the demo is hosted.

## Environment variables

| Where                         | Variable                                                          | Purpose                           |
| ----------------------------- | ----------------------------------------------------------------- | --------------------------------- |
| Next.js (`.env.local`)        | `NEXT_PUBLIC_CONVEX_URL`                                          | Convex client URL                 |
| Next.js                       | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`           | Clerk                             |
| Convex (`npx convex env set`) | `CLERK_JWT_ISSUER_DOMAIN`                                         | JWT validation                    |
| Convex                        | `ADMIN_EMAILS`                                                    | Admin bootstrap                   |
| Convex                        | `N8N_REQUEST_WEBHOOK_URL`                                         | Workflow 1 webhook URL            |
| Convex                        | `CONVEX_TO_N8N_SECRET`                                            | Signs outbound webhooks           |
| Convex                        | `N8N_TO_CONVEX_SECRET`                                            | Verifies n8n → Convex calls       |
| n8n (`.env.n8n`)              | `CONVEX_TO_N8N_SECRET`, `N8N_TO_CONVEX_SECRET`, `CONVEX_SITE_URL` | Same secrets, other side          |
| n8n (`.env.n8n`)              | `N8N_ENCRYPTION_KEY`                                              | Encrypts n8n's stored credentials |

Use a different random 32-byte secret for each direction (`openssl rand -hex 32`), so a leak in one direction doesn't compromise the other.

## Demo deployment (for reviewers)

- **App:** Vercel (Next.js) + a Convex deployment + Clerk (development instance is fine). Put the live URL at the top of the README.
- **n8n:** reviewers run it locally with docker-compose. For the live demo, run n8n plus a cloudflared tunnel while recording, or note in the README that the automations run locally.
- **Video:** a 60–90 second walkthrough covering the public page, list/request/approve, the n8n run with the signature verified, the email in Mailpit, the overdue reminder written back, and a rejected bad signature.
- **Demo data:** seed script or Convex dashboard entries with disposable accounts only.
