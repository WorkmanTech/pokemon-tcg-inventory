# Architecture

Core architectural decisions that apply to every task. These are non-negotiable constraints.

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind v4, Vitest 4, Neon (Postgres) via `@neondatabase/serverless`. Hosted on Vercel.

## Architectural principles

- **App Router only.** No `pages/` directory. All routes live under `src/app/`.
- **Server-first by default.** Components are React Server Components unless they explicitly need browser APIs or interactivity — only then add `"use client"`.
- **Neon serverless driver, not `pg`.** Use `@neondatabase/serverless` so the same code path works in Node, Edge, and serverless Vercel runtimes. Import the shared client from `src/lib/db.ts`; never instantiate `neon(...)` ad hoc.
- **Secrets via env vars, loaded by Vercel.** `DATABASE_URL` and any other secret is read from `process.env`. Locally it comes from `.env.local`; in production it comes from the Vercel project settings. Never commit secrets; `.env.example` is the contract.
- **Backend is the source of truth.** All persistence, authorization, and validation lives in Server Components / Server Actions / Route Handlers. Treat the client as a rendering and interaction layer only.
- **Library compatibility is non-optional.** Before adopting any external library — or upgrading a foundational dependency — verify it supports the major versions in play (Next 16, React 19, Tailwind v4, TypeScript 5). "Already in `package.json`" does not mean "works."
- **Production deploys ship via `.github/workflows/deploy.yml` only.** The local Vercel CLI path has unavoidable failure modes from a non-Linux host. See [`.agents/gotchas/vercel-deploy-paths.md`](../../.agents/gotchas/vercel-deploy-paths.md).

## Directory layout

```
src/
  app/                  App Router routes, layouts, pages, route handlers
  lib/                  Shared modules (db client, utilities, server-only code)
public/                 Static assets
.claude/
  rules/                Path-scoped policy (auto-loaded based on files touched)
  skills/               Task-triggered procedures
.agents/                Knowledge base (invariants, gotchas, deep dives — lazy-loaded via links)
.config/
  wt.toml               Worktree hooks (port hashing, pre-merge checks, cleanup)
```

## Database

A single Neon Postgres instance backs every environment of this app. Branched databases per worktree are possible (Neon supports it) but are not configured yet — currently every worktree's `DATABASE_URL` points at the same dev branch. Treat schema migrations as cross-worktree: coordinate before destructive changes.
