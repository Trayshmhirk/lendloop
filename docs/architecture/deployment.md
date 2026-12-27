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

- **App:** Vercel builds `main` only (`vercel.json`); other branches don't deploy. The build
  command is `npx convex deploy --cmd "npm run build"`: with `CONVEX_DEPLOY_KEY` (a production
  deploy key, set on Vercel for Production only) it pushes the Convex functions to the
  production deployment, then builds Next.js against that deployment's URL, which also goes
  into the Content Security Policy.
- **Vercel's variables (Production):** `CONVEX_DEPLOY_KEY`, the Clerk keys and the four
  `NEXT_PUBLIC_CLERK_*` URLs from `.env.example`. `NEXT_PUBLIC_CONVEX_URL` is not set by hand;
  the deploy command provides it.
- **Convex production's variables:** the same `CLERK_JWT_ISSUER_DOMAIN` and `ADMIN_EMAILS` as
  development, and its own pair of signing secrets (never the development ones), set with
  `npx convex env set --prod --from-file <file>` so no value reaches the shell history.
- **Clerk:** the development instance. Clerk's production instances need a domain of your own
  and don't accept `*.vercel.app`; the development instance does, so the `+clerk_test` demo
  accounts and code `424242` work on the live site too.
- **Demo data:** `npm run seed -- --prod` puts the demo neighbours on the production
  deployment; `npm run seed:reset -- --prod` removes them.
- **n8n:** on AWS in eu-north-1 (`infra/`, AWS CDK): one ECS Fargate task running n8n, its task
  runner and Mailpit; RDS PostgreSQL for n8n's data; an internal load balancer reached only
  through API Gateway's VPC link, which gives the HTTPS address Convex production calls. Secrets
  come from Secrets Manager; logs and alarms from CloudWatch. Every email from the live site
  lands in that Mailpit (behind a password), so no real inbox is ever written to. Details and
  trade-offs: `infra/README.md`. Reviewers running locally still use docker-compose.
