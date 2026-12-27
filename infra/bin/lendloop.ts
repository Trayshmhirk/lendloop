import { App } from "aws-cdk-lib";
import { N8nStack } from "../lib/n8n-stack.js";

const app = new App();

// eu-north-1: the only region this AWS account allows (a Free plan project is locked to the
// region it was created in). Convex production is in us-east-1, about 100 ms away. The alert
// address comes from the command line (`-c alertEmail=you@example.com`), never from the repo.
new N8nStack(app, "LendLoopN8n", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "eu-north-1" },
  alertEmail: app.node.tryGetContext("alertEmail"),
  convexSiteUrl: "https://aware-barracuda-755.convex.site",
  appUrl: "https://lendloop-board.vercel.app",
});
