#!/bin/sh
# Starts n8n, claims its owner account, then imports LendLoop's credentials and workflows and publishes the three
# workflows, as `npm run n8n:setup` does against the local stack. n8n has to be running first:
# it sets up its encryption key on start. Runs on every boot of the ECS task; the fixed IDs mean
# a reboot overwrites instead of duplicating.
set -e

n8n start &
pid=$!
trap 'kill -TERM "$pid" 2>/dev/null' TERM INT

until wget -qO- http://127.0.0.1:5678/healthz/readiness >/dev/null 2>&1; do
  kill -0 "$pid" 2>/dev/null || exit 1
  sleep 2
done

# First thing once it answers: take the owner account, so nobody else can.
node /lendloop/claim-owner.mjs

dir=$(mktemp -d)
node /lendloop/prepare.mjs "$dir"
n8n import:credentials --input="$dir/credentials.json" | tail -n 1
n8n import:workflow --input="$dir/workflows.json" | tail -n 1
rm -rf "$dir"
for id in LLrequestNotify1 LLoverdueRemind1 LLerrorHandler01; do
  n8n publish:workflow --id="$id" | tail -n 1
done
echo "LendLoop workflows imported and published"

wait "$pid"
