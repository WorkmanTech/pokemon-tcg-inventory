#!/usr/bin/env bash
set -euo pipefail

# Trigger the production deploy workflow on origin/main.
#
# Why this is a wrapper instead of `vercel deploy` directly:
#   - Native NAPI deps (@node-rs/argon2 etc.) need Linux binaries at runtime;
#     building locally on macOS bundles darwin binaries that fail to load on
#     Vercel's Linux runtime. The workflow runs on ubuntu-latest.
#   - Vercel's git-author check blocks `vercel deploy --prod` from local
#     hosts when the commit author email doesn't match a verified Vercel
#     team member. The workflow uses team-scoped secrets so the check
#     resolves to the bot, not the operator.
#
# Alternative: `gh release create vX.Y.Z` — same workflow, but
# release-triggered, leaves a tag + GitHub release for audit.

cd "$(dirname "$0")/.."

branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" != "main" ]; then
  echo "Error: deploys ship from main, not '$branch'." >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "Error: working tree must be clean before deploy." >&2
  exit 1
fi

git fetch origin main --quiet
local_sha=$(git rev-parse HEAD)
remote_sha=$(git rev-parse origin/main)
if [ "$local_sha" != "$remote_sha" ]; then
  echo "Error: local main ($local_sha) does not match origin/main ($remote_sha)." >&2
  echo "       Pull or push before deploying." >&2
  exit 1
fi

echo "Triggering deploy workflow on main @ $local_sha..."
gh workflow run deploy.yml --ref main

echo
echo "Workflow triggered. Watch progress:"
echo "  gh run watch"
echo "Or open in the browser:"
echo "  gh run list --workflow=deploy.yml --limit 1"
