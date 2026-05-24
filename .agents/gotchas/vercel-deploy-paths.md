---
topic: vercel-deploy-paths
last_verified: 2026-05-24
source: observation during PR #12 / #13 deploy rollout
related:
  - .agents/gotchas/vercel-framework-preset.md
  - .agents/gotchas/dotenv-dollar-expansion.md
  - .claude/rules/architecture.md
---

# Production deploys go through GitHub Actions only

The local Vercel CLI deploy path looks attractive (one-command, no merge needed) but every variant has a failure mode that doesn't show up until production. The only reliable surface is `.github/workflows/deploy.yml` on `ubuntu-latest`. There is intentionally no `scripts/deploy.sh`.

## The three gates

A laptop-driven deploy has to satisfy three independent checks. Any one of them fails silently or with a misleading error.

### 1. Native NAPI binaries are pinned to the build host

`@node-rs/argon2` (and any other native module like `sharp`, `sqlite3`, `lightningcss`) ships platform-specific `.node` binaries via optionalDependencies. `npm install` only installs the one matching the current host's `cpu` + `os`. When you run `vercel build` locally on macOS, the prebuilt artifact in `.vercel/output/` references the darwin-arm64 binary. When `vercel deploy --prebuilt` uploads that to Vercel's Linux x64 runtime, every request throws:

```
Error: Failed to load external module @node-rs/argon2-<hash>:
  Error: Failed to load native binding
```

The fix is to drop `--prebuilt` so Vercel does the install on Linux. But that runs into gate #2.

### 2. Vercel's git-author check blocks non-team-member commits

When `vercel deploy --prod` (no `--prebuilt`) uploads source, Vercel inspects HEAD's commit author email. If it doesn't match a verified email on a team member's Vercel account, the deploy is blocked:

```
Deployment Blocked
The deployment was blocked because the commit email
<…>@users.noreply.github.com could not be matched to a GitHub account.
```

`vercel deploy --prebuilt` bypasses it because Vercel sees only the artifact + the operator's token, not a git tree. So locally you can pick at most one of {correct native binary, deploy not blocked}. CI gets both: runs on Linux, and the workflow uses team-scoped secrets so the deploy is attributed to the bot — no per-commit author check.

### 3. GitHub Secrets must byte-exactly match `.vercel/project.json`

The deploy workflow reads `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` from `secrets.*`. These must match `orgId` / `projectId` in `.vercel/project.json` exactly — same casing, no surrounding whitespace, no trailing newline. A mismatch produces a _masked, misleading_ error:

```
Error: Project not found ({"VERCEL_PROJECT_ID":"***","VERCEL_ORG_ID":"***"})
```

The `***` values are GitHub's log redaction, so you can't visually diff against the file. The error reads "project doesn't exist," but it actually means "what's in the secret doesn't match what the token can resolve."

## Diagnosing "Project not found" in CI

Run locally with the same env-var path the workflow uses (not the `.vercel/project.json` fallback):

```bash
# 1. Token scope — should list WorkmanTech:
VERCEL_TOKEN='<value>' vercel teams ls

# 2. Project visibility — use the team SLUG (id column), not the display name:
VERCEL_TOKEN='<value>' vercel projects ls --scope workman-tech

# 3. Reproduce the CI path in a throwaway directory so the CLI can't
#    fall back to your real .vercel/project.json:
cd /tmp && mkdir -p pcl-token-test && cd pcl-token-test
VERCEL_TOKEN='<value>' \
VERCEL_ORG_ID='team_...' \
VERCEL_PROJECT_ID='prj_...' \
vercel pull --yes --environment=production

# 4. Clean up — pull writes prod secrets to .env.production.local:
cd /tmp && rm -rf pcl-token-test
```

If step 3 succeeds locally but CI fails, the secrets in GitHub don't match what you just typed. Re-paste them in GH **Settings → Secrets and variables → Actions**.

## How prod deploys actually run

- **Primary — auto on merge to `main`**: every push to `main` runs `.github/workflows/ci.yml` (typecheck, format:check, lint, test, audit). `deploy.yml` is wired via `workflow_run` to fire when CI completes on main; a job-level `if` filters to successful runs only. The deploy checks out `github.event.workflow_run.head_sha` so it ships byte-identical to what CI green-lit, even if main has moved on.
- **Manual** (escape hatch): GitHub UI → Actions → "Deploy to Vercel (Production)" → Run workflow → ref `main`. Or `gh workflow run deploy.yml --ref main`.
- **Release-triggered** (audit trail): `gh release create vX.Y.Z`.

The workflow does `vercel build` + `vercel deploy --prebuilt` (gate 2 fine: team-scoped secret) on `ubuntu-latest` (gate 1 fine: linux binary installed).

## What's NOT recommended (and why)

- **`vercel build` in Docker locally → `vercel deploy --prebuilt`**: works in principle but adds a Docker dependency on every operator machine for one Linux build. CI does this for free.
- **Cross-platform install via `npm ci --cpu=x64 --os=linux`**: replaces _all_ optional native deps — breaks the local build because esbuild / lightningcss / tsx then can't run on macOS for typecheck/lint/test.
- **`npm install @node-rs/argon2-linux-x64-gnu --no-save` then prebuilt deploy**: untested whether Next bundles a not-currently-required optional binary into the function. Brittle even if it works; trap repeats for every future native dep.
- **Migrating to Vercel OIDC tokens**: would solve gate 2 by eliminating long-lived `VERCEL_TOKEN`. Worth migrating to as the long-term fix (audit M2). Doesn't change the gate-1 native-binding answer.

## Key references

- `.github/workflows/deploy.yml` — the only deploy path
- `README.md` § Deployment — the three trigger entry points
- `.agents/gotchas/vercel-framework-preset.md` — why `vercel.json` declares the framework preset
- `security-audits/2026-05-22.md` § M2 — recommendation to migrate `VERCEL_TOKEN` to OIDC
