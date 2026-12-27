import * as path from "node:path";
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as apigw from "aws-cdk-lib/aws-apigatewayv2";
import { HttpAlbIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as actions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import { Platform } from "aws-cdk-lib/aws-ecr-assets";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as logs from "aws-cdk-lib/aws-logs";
import * as rds from "aws-cdk-lib/aws-rds";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import type { Construct } from "constructs";

/** The secret `infra/README.md` creates before the first deploy; its values never enter the code. */
export const APP_SECRET_NAME = "lendloop/n8n";

export interface N8nStackProps extends StackProps {
  /** Where budget and alarm emails go; no subscription without it. */
  alertEmail?: string;
  /** The Convex production deployment's HTTP actions URL, which the workflows call. */
  convexSiteUrl: string;
  /** The live app, for the links in emails. */
  appUrl: string;
}

/**
 * n8n for the live demo: one Fargate task (n8n, its task runner and Mailpit), RDS PostgreSQL for
 * n8n's own data, an internal ALB, and API Gateway (an HTTP API reaching the ALB through a VPC
 * link) for HTTPS on an `*.execute-api` address. Alarms email the owner (the $20 budget is created with the CLI: CloudFormation can't create
 * budgets in this region).
 *
 * API Gateway rather than CloudFront: AWS doesn't let a new account create CloudFront
 * distributions until Support verifies it. It also leaves the load balancer with no public
 * address at all.
 *
 * Sized and shaped for a demo on the AWS Free plan's credits: no NAT gateway (the task has a
 * public IP, but its security group only accepts the load balancer), a single small database
 * without Multi-AZ, and everything removed by `cdk destroy`.
 */
export class N8nStack extends Stack {
  constructor(scope: Construct, id: string, props: N8nStackProps) {
    super(scope, id, props);

    const appSecret = secretsmanager.Secret.fromSecretNameV2(this, "AppSecret", APP_SECRET_NAME);
    const fromApp = (key: string) => ecs.Secret.fromSecretsManager(appSecret, key);

    // Network: public subnets for the task (it pulls images and calls Convex), isolated ones for
    // the load balancer and the database.
    const vpc = new ec2.Vpc(this, "Vpc", {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: "public", subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: "data", subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    const linkSg = new ec2.SecurityGroup(this, "LinkSg", {
      vpc,
      description: "LendLoop API Gateway VPC link",
    });
    const albSg = new ec2.SecurityGroup(this, "AlbSg", { vpc, description: "LendLoop n8n ALB" });
    albSg.addIngressRule(linkSg, ec2.Port.tcp(80), "HTTP from the API Gateway VPC link");
    const taskSg = new ec2.SecurityGroup(this, "TaskSg", { vpc, description: "LendLoop n8n task" });
    taskSg.addIngressRule(albSg, ec2.Port.tcp(5678), "n8n from the ALB");
    taskSg.addIngressRule(albSg, ec2.Port.tcp(8025), "Mailpit from the ALB");
    const dbSg = new ec2.SecurityGroup(this, "DbSg", { vpc, description: "LendLoop n8n database" });
    dbSg.addIngressRule(taskSg, ec2.Port.tcp(5432), "PostgreSQL from the n8n task");

    // n8n's own data (workflows, credentials, executions). Encrypted, never public.
    const db = new rds.DatabaseInstance(this, "Db", {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_16 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [dbSg],
      credentials: rds.Credentials.fromGeneratedSecret("n8n"),
      databaseName: "n8n",
      allocatedStorage: 20,
      storageType: rds.StorageType.GP3,
      storageEncrypted: true,
      publiclyAccessible: false,
      multiAz: false,
      backupRetention: Duration.days(1),
      deletionProtection: false,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Internal: reachable only from inside the VPC, which means through API Gateway's VPC link.
    const alb = new elbv2.ApplicationLoadBalancer(this, "Alb", {
      vpc,
      internetFacing: false,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroup: albSg,
    });

    // The public HTTPS address. Its routes are added once the listener exists, further down.
    const api = new apigw.HttpApi(this, "Api", {
      description: "LendLoop n8n",
      createDefaultStage: true,
    });
    const host = `${api.apiId}.execute-api.${this.region}.${this.urlSuffix}`;
    const baseUrl = `https://${host}/`;

    const task = new ecs.FargateTaskDefinition(this, "Task", {
      cpu: 512,
      memoryLimitMiB: 2048,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.X86_64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });
    const logging = (prefix: string) =>
      ecs.LogDrivers.awsLogs({ streamPrefix: prefix, logRetention: logs.RetentionDays.ONE_WEEK });

    task.addContainer("n8n", {
      image: ecs.ContainerImage.fromAsset(path.join(__dirname, "../../n8n"), {
        file: "aws/Dockerfile",
        platform: Platform.LINUX_AMD64,
      }),
      essential: true,
      portMappings: [{ containerPort: 5678 }],
      logging: logging("n8n"),
      environment: {
        DB_TYPE: "postgresdb",
        DB_POSTGRESDB_HOST: db.dbInstanceEndpointAddress,
        DB_POSTGRESDB_PORT: db.dbInstanceEndpointPort,
        DB_POSTGRESDB_DATABASE: "n8n",
        // RDS requires TLS; the connection is encrypted, without pinning Amazon's CA bundle.
        DB_POSTGRESDB_SSL_ENABLED: "true",
        DB_POSTGRESDB_SSL_REJECT_UNAUTHORIZED: "false",
        N8N_HOST: host,
        N8N_PROTOCOL: "https",
        N8N_PORT: "5678",
        WEBHOOK_URL: baseUrl,
        N8N_EDITOR_BASE_URL: baseUrl,
        // API Gateway and the ALB each add a hop in front of n8n.
        N8N_PROXY_HOPS: "2",
        GENERIC_TIMEZONE: "Africa/Lagos",
        TZ: "Africa/Lagos",
        N8N_RUNNERS_MODE: "external",
        N8N_RUNNERS_BROKER_LISTEN_ADDRESS: "127.0.0.1",
        N8N_BLOCK_ENV_ACCESS_IN_NODE: "true",
        N8N_DIAGNOSTICS_ENABLED: "false",
        N8N_PERSONALIZATION_ENABLED: "false",
        CONVEX_SITE_URL: props.convexSiteUrl,
        APP_URL: props.appUrl,
      },
      secrets: {
        N8N_ENCRYPTION_KEY: fromApp("N8N_ENCRYPTION_KEY"),
        N8N_RUNNERS_AUTH_TOKEN: fromApp("N8N_RUNNERS_AUTH_TOKEN"),
        CONVEX_TO_N8N_SECRET: fromApp("CONVEX_TO_N8N_SECRET"),
        N8N_TO_CONVEX_SECRET: fromApp("N8N_TO_CONVEX_SECRET"),
        ADMIN_EMAIL: fromApp("ADMIN_EMAIL"),
        N8N_OWNER_EMAIL: fromApp("N8N_OWNER_EMAIL"),
        N8N_OWNER_PASSWORD: fromApp("N8N_OWNER_PASSWORD"),
        DB_POSTGRESDB_USER: ecs.Secret.fromSecretsManager(db.secret!, "username"),
        DB_POSTGRESDB_PASSWORD: ecs.Secret.fromSecretsManager(db.secret!, "password"),
      },
    });

    // Code nodes run here, not inside n8n, as in docker-compose.yml.
    task.addContainer("runners", {
      image: ecs.ContainerImage.fromRegistry("n8nio/runners:3.7.6"),
      essential: true,
      logging: logging("runners"),
      environment: {
        N8N_RUNNERS_TASK_BROKER_URI: "http://localhost:5679",
        N8N_RUNNERS_AUTO_SHUTDOWN_TIMEOUT: "0",
      },
      secrets: { N8N_RUNNERS_AUTH_TOKEN: fromApp("N8N_RUNNERS_AUTH_TOKEN") },
    });

    // The demo's inbox: every email lands here, behind a password, and none leaves AWS.
    task.addContainer("mailpit", {
      image: ecs.ContainerImage.fromRegistry("axllent/mailpit:v1.35.1"),
      essential: true,
      portMappings: [{ containerPort: 8025 }],
      logging: logging("mailpit"),
      environment: {
        MP_WEBROOT: "mailpit",
        MP_SMTP_BIND_ADDR: "127.0.0.1:1025",
      },
      secrets: { MP_UI_AUTH: fromApp("MAILPIT_UI_AUTH") },
    });

    appSecret.grantRead(task.obtainExecutionRole());

    const service = new ecs.FargateService(this, "Service", {
      cluster: new ecs.Cluster(this, "Cluster", { vpc }),
      taskDefinition: task,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [taskSg],
      // Never two n8n tasks at once: both would run the daily reminder schedule.
      minHealthyPercent: 0,
      maxHealthyPercent: 100,
      circuitBreaker: { rollback: true },
      // Migrations and the workflow import run before n8n answers health checks.
      healthCheckGracePeriod: Duration.minutes(5),
    });

    const listener = alb.addListener("Http", {
      port: 80,
      defaultAction: elbv2.ListenerAction.fixedResponse(403),
    });

    const mailpitTg = new elbv2.ApplicationTargetGroup(this, "MailpitTg", {
      vpc,
      port: 8025,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [service.loadBalancerTarget({ containerName: "mailpit", containerPort: 8025 })],
      healthCheck: { path: "/mailpit/livez", healthyHttpCodes: "200,401" },
      deregistrationDelay: Duration.seconds(10),
    });
    const n8nTg = new elbv2.ApplicationTargetGroup(this, "N8nTg", {
      vpc,
      port: 5678,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [service.loadBalancerTarget({ containerName: "n8n", containerPort: 5678 })],
      healthCheck: { path: "/healthz", healthyHttpCodes: "200" },
      deregistrationDelay: Duration.seconds(10),
    });
    listener.addAction("Mailpit", {
      priority: 10,
      conditions: [elbv2.ListenerCondition.pathPatterns(["/mailpit", "/mailpit/*"])],
      action: elbv2.ListenerAction.forward([mailpitTg]),
    });
    listener.addAction("N8n", {
      priority: 20,
      conditions: [elbv2.ListenerCondition.pathPatterns(["/*"])],
      action: elbv2.ListenerAction.forward([n8nTg]),
    });

    new apigw.HttpRoute(this, "Route", {
      httpApi: api,
      routeKey: apigw.HttpRouteKey.DEFAULT,
      integration: new HttpAlbIntegration("Alb", listener, {
        vpcLink: new apigw.VpcLink(this, "VpcLink", {
          vpc,
          subnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
          securityGroups: [linkSg],
        }),
      }),
    });

    // Alerts: n8n down or failing, and spending. Emails go to the owner when an address is given.
    const topic = new sns.Topic(this, "Alerts", { displayName: "LendLoop n8n alerts" });
    if (props.alertEmail)
      topic.addSubscription(new subscriptions.EmailSubscription(props.alertEmail));
    const alert = new actions.SnsAction(topic);

    new cloudwatch.Alarm(this, "N8nUnhealthy", {
      alarmDescription: "n8n has no healthy task behind the load balancer",
      metric: n8nTg.metrics.healthyHostCount({ period: Duration.minutes(1) }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      evaluationPeriods: 3,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    }).addAlarmAction(alert);

    new cloudwatch.Alarm(this, "N8nErrors", {
      alarmDescription: "n8n answered with 5xx errors",
      metric: n8nTg.metrics.httpCodeTarget(elbv2.HttpCodeTarget.TARGET_5XX_COUNT, {
        period: Duration.minutes(5),
      }),
      threshold: 5,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(alert);

    new CfnOutput(this, "N8nUrl", { value: baseUrl });
    new CfnOutput(this, "WebhookUrl", { value: `${baseUrl}webhook/lendloop-request` });
    new CfnOutput(this, "MailpitUrl", { value: `${baseUrl}mailpit/` });
  }
}
