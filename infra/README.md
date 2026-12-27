# infra: n8n on AWS

AWS CDK (TypeScript) for the live demo's automation. The app itself runs on Vercel and Convex;
this stack runs n8n, which can't run on Vercel.

| Piece             | AWS service                                                             |
| :---------------- | :---------------------------------------------------------------------- |
| n8n + task runner | ECS on Fargate, one task (0.5 vCPU, 2 GB), image built from `n8n/aws/`  |
| Demo inbox        | Mailpit in the same task, at `/mailpit` behind a password               |
| n8n's data        | RDS PostgreSQL 16 (`db.t4g.micro`), encrypted, in subnets with no route |
| HTTPS             | API Gateway HTTP API (`*.execute-api`), a VPC link, an internal ALB     |
| Secrets           | Secrets Manager (`lendloop/n8n`), injected into the containers by ECS   |
| Logs and alerts   | CloudWatch logs (one week) and alarms by email; a $20 budget (CLI)      |

On boot, the n8n container starts n8n, claims its owner account (so its setup screen is never
left open to the first visitor), imports the three credentials (from the injected secrets)
and the workflows in `n8n/workflows/`, and publishes them, as `npm run n8n:setup` does locally.

## Security

- The load balancer is internal, in subnets with no internet route: the only way in is API
  Gateway's VPC link, and its security group accepts only that link.
- The task's security group accepts only the load balancer; the database's accepts only the task.
- No NAT gateway: the task has a public IP to pull images and call Convex, with no inbound route.
- Secrets never appear in the image, the template or the repo. n8n's Code nodes run in the separate
  runner container, which gets only the runner token.

## Why API Gateway and eu-north-1

- **eu-north-1:** an account on AWS's Free plan is a "project" locked to the region it was created
  in; every other region is denied by a policy AWS manages.
- **API Gateway, not CloudFront:** CloudFront refuses new distributions until AWS Support has
  verified a new account. API Gateway gives HTTPS without a domain and keeps the load balancer off
  the internet.
- **The budget is created with the CLI:** CloudFormation in eu-north-1 has no `AWS::Budgets::Budget`.

## Deploy

Needs Docker running (the n8n image is built locally) and the AWS CLI signed in (`aws login`).

```bash
cd infra
npm install
# Once per account and region:
npx cdk bootstrap
# The secret, from a local JSON file with the keys n8n-stack.ts reads (never committed):
aws secretsmanager create-secret --region eu-north-1 --name lendloop/n8n --secret-string file://../.env.aws.json
npx cdk deploy -c alertEmail=you@example.com
# The $20 monthly budget, by email (Budgets is a global API):
aws budgets create-budget --region us-east-1 --account-id <account> --budget file://budget.json \
  --notifications-with-subscribers file://notify.json
```

The outputs give n8n's URL, the webhook URL and the inbox. Then point Convex production at n8n:

```bash
npx convex env set --prod N8N_REQUEST_WEBHOOK_URL <WebhookUrl output>
```

`npx cdk destroy` removes everything, the database included; delete the secret separately.

## Trade-offs for a demo

One task, so a deploy has a minute of downtime (two tasks would both run the daily reminder).
Single-AZ database with one day of backups. TLS to the database without pinning Amazon's CA
bundle. For production: the task in private subnets with VPC endpoints, Multi-AZ, SES instead
of Mailpit, and a custom domain.
