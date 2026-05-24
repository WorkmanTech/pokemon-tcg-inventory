#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -z "${VERCEL_TOKEN:-}" ]; then
  echo "Error: VERCEL_TOKEN must be set" >&2
  exit 1
fi

# Prod DB URL must be supplied explicitly. Your local .env.local points at the
# dev branch; we don't want to silently migrate dev when deploying to prod.
# Grab the connection string from the Neon dashboard, then run:
#   DATABASE_URL='postgresql://...' ./scripts/deploy.sh
if [ -z "${DATABASE_URL:-}" ]; then
  echo "Error: DATABASE_URL must be set to the prod Neon URL." >&2
  echo "       Get it from the Neon dashboard. Inline values override .env.local." >&2
  exit 1
fi

# Lockfile-exact dependencies so local checks reflect the deployed tree.
npm ci

npm run typecheck
npm run lint
npm run test:run

# Migrate prod before the build/deploy artifact. A failed migration aborts the
# whole deploy so a broken schema can't ship.
npm run db:migrate

# Deploy without --prebuilt so Vercel builds on its own Linux infra. We have
# native NAPI modules (@node-rs/argon2) whose platform-specific .node binaries
# are picked at install time — building locally on macOS bundles the darwin
# binary which then fails to load on Vercel's linux x64 runtime.
vercel deploy --prod --token=$VERCEL_TOKEN
