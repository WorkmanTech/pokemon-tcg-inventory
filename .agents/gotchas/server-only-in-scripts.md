---
topic: server-only-in-scripts
last_verified: 2026-05-23
source: observation while building scripts/seed.ts
related:
  - .claude/rules/architecture.md
  - .agents/gotchas/drizzle-kit-cli.md
  - .agents/gotchas/server-only-in-tests.md
---

# `server-only` breaks tsx / Node scripts

> Sibling gotcha: vitest under jsdom hits the same root cause but with a
> different fix (alias to a noop, not drop the marker). See
> [`server-only-in-tests`](./server-only-in-tests.md).

The `server-only` package is the React Server Components marker used to prevent a module from being bundled to the client. Two non-obvious facts.

## Gotchas

### It's no longer bundled by Next.js

In Next 16, `server-only` is a separate npm dependency (`npm install server-only`). It isn't transitively installed. A lib file that starts with `import "server-only";` will fail at module-load with `Cannot find module 'server-only'` until the package is added explicitly.

### It throws hard outside Next's bundler

When the package is installed, the raw module unconditionally throws:

> Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.

The mechanism that makes it a no-op in server components is bundler-side — Next swaps the import at build time. Run the same code under `tsx`, `vitest` without the Next plugin, or any plain `node` invocation, and the import throws.

**Practical impact:** any lib file marked `import "server-only"` is unimportable from `scripts/*.ts`, standalone benchmarks, or one-off Node tooling. Seed scripts, data migrations, and CLIs that share helpers with the app will all crash on import.

## Decision pattern

Reserve `import "server-only"` for lib files where leaking the module to the client would expose a real secret or cause runtime havoc:

- `src/lib/auth.ts` — reads `ADMIN_PASSWORD`, `COOKIE_SECRET`. ✓ keep server-only.
- `src/lib/claude.ts` — reads `ANTHROPIC_API_KEY`. ✓ keep server-only.
- `src/lib/db.ts` — reads `DATABASE_URL`, but importing Drizzle from a client component already fails noisily for other reasons. ✗ don't add.
- `src/lib/pokemontcg.ts`, `src/lib/inventory.ts` — server-side data fetching but no secrets of their own; reusable from scripts. ✗ don't add.

The safety net we lose by being selective is small; the friction we'd add by being uniform (no shared helpers across scripts and the app) is large.

## Key references

- `src/lib/auth.ts:1`, `src/lib/claude.ts:1` — `server-only` retained
- `src/lib/db.ts`, `src/lib/pokemontcg.ts`, `src/lib/inventory.ts` — `server-only` deliberately omitted
- `scripts/seed.ts` — plain `tsx` runner that imports `db` + `pokemontcg`
