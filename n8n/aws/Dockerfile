# n8n for the AWS deployment (infra/): the same pinned image as docker-compose.yml, with the
# workflows and a start script that imports them on every boot. The credentials are written from
# environment variables that ECS fills from Secrets Manager, so nothing secret is in this image.
# Built and pushed by `cdk deploy`; the build context is the n8n/ folder.

FROM n8nio/n8n:3.7.6

COPY --chown=node:node workflows/ /lendloop/workflows/
COPY --chown=node:node aws/prepare.mjs aws/claim-owner.mjs aws/start.sh /lendloop/

ENTRYPOINT ["tini", "--", "/bin/sh", "/lendloop/start.sh"]
