# 0005. n8n runs on AWS ECS behind API Gateway for the live demo

Date: 2026-12-27 · Status: accepted

## Context

The live demo needs n8n reachable over HTTPS by Convex production, and running all day so the
overdue reminder fires. n8n can't run on Vercel, and a laptop with a tunnel only works while it's
switched on. The deployment should also show AWS in production terms (containers, a managed
database, secrets, monitoring, infrastructure as code) on a new account's Free plan credits.

Three limits of that account shaped it: a Free plan account is locked to the region it was
created in (eu-north-1); CloudFront refuses new distributions until AWS Support verifies the
account; and SES, in its sandbox, only delivers to addresses verified in the account, while the
demo neighbours use `@example.com`.

## Decision

AWS CDK in `infra/` creates one ECS Fargate task (n8n, its task runner and Mailpit), RDS
PostgreSQL for n8n's data, an internal Application Load Balancer, and an API Gateway HTTP API that
reaches it through a VPC link and gives the HTTPS address. Secrets live in Secrets Manager and are
injected into the containers by ECS. CloudWatch keeps the logs and raises two alarms by email; a
$20 monthly budget, created with the CLI, warns about spending. The n8n image imports and
publishes the exported workflows on boot. Every email from the live site lands in the password
protected Mailpit.

## Alternatives

- CloudFront in front of a public load balancer: blocked on a new account; it would also have
  needed a shared secret header to keep the load balancer private.
- SES for email: the sandbox can't reach the demo addresses, and production access needs a
  domain and a review. It stays the production choice.
- One EC2 instance with docker-compose: cheaper and closer to local, but it shows less of what
  the role asks for (ECS, RDS, managed secrets) and leaves patching to us.
- n8n Cloud: no infrastructure to show, and the credentials would live outside our control.

## Consequences

- The load balancer has no public address; the only way in is API Gateway.
- One task means a minute of downtime on each deploy, accepted so the schedule never runs twice.
- About $1.50 to $1.80 a day from the account's credits; `cdk destroy` removes everything.
- Reviewers can't read the demo inbox; the owner shows it in the walkthrough.
