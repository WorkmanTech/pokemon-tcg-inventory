---
topic: vercel-framework-preset
last_verified: 2026-05-22
source: production deployment 404 after commit 506d831
related:
  - .agents/gotchas/vercel-blob-private-store.md
  - .claude/rules/architecture.md
---

# Vercel: missing Next.js framework preset → silent 404s

A Vercel deployment whose project has Framework Preset set to **"Other"** (or unset, with no `vercel.json` declaring `framework`) will build successfully, show **Ready** status, and serve a platform 404 on every route. The 404 is not from your app — it's Vercel's edge router refusing to apply Next.js routing semantics to the Build Output API artifacts.

The repo ships `vercel.json` with `{ "framework": "nextjs" }` at the root to make this authoritative and version-controlled. Don't remove it.

## Diagnostic signals

Three signals identify this failure mode — none of them are the deployment status itself, which will be green.

### 1. "No framework detected" in Deployment Summary

The deployment detail page's **Deployment Summary** section says `No framework detected`. This is the load-bearing tell. With the preset correctly set (via `vercel.json` or dashboard), it would say `Next.js`.

### 2. 404 page is Vercel's, not Next.js's

Hitting any route returns an HTML page that says:

```
404: NOT_FOUND
Code: 'NOT_FOUND'
ID: 'sfo1::<short-id>-<timestamp>-<hash>'
```

The `sfo1::` (or other region prefix) request-ID format is **Vercel's edge router**, not Next.js's. Next.js's own 404 page looks completely different and is rendered through your `app/` tree. If you see the Vercel edge 404, the request never reached Next.js.

### 3. Build log is misleadingly healthy

The build log will show `next build` running, the full route table (`ƒ /admin/login`, `○ /icon.svg`, etc.), and `Build Completed in /vercel/output [<n>s]`. The artifact exists at the right path — Vercel just isn't routing to it because the preset doesn't tell it to.

## Distinct: Deployment Protection 401 (not this bug)

If `curl -I <deployment-url>` returns `HTTP/2 401` with a `_vercel_sso_nonce` cookie, that's **Vercel Deployment Protection** SSO, unrelated to the framework preset. A logged-in team member's browser will clear that gate and then hit the real response — which, with this bug, is the 404 above. Don't conflate the two: the 401 is gating, the 404 is the actual deployment behavior.

## Fix

`vercel.json` at the repo root with `{ "framework": "nextjs" }` is authoritative and overrides whatever the dashboard preset says. It's the durable fix because it survives project recreation, team transfer, and dashboard drift.

If `vercel.json` is missing or someone deletes the `framework` field, also set Project → Settings → General → Framework Preset → **Next.js** in the dashboard as a backstop, then redeploy.

## Key references

- `vercel.json` → `framework` field — the load-bearing config
- `scripts/deploy.sh` — local deploy via `vercel --prod` (source upload, Vercel builds remotely; relies on `vercel.json` for preset)
- `.github/workflows/deploy.yml` — CI deploy via `vercel build --prod` + `vercel deploy --prebuilt --prod`; same dependency on `vercel.json`
