---
topic: server-only-in-tests
last_verified: 2026-05-23
source: observation while backfilling tests for src/lib/auth.ts
related:
  - .agents/gotchas/server-only-in-scripts.md
  - .claude/rules/architecture.md
---

# `server-only` breaks vitest (jsdom)

Sibling gotcha to [`server-only-in-scripts`](./server-only-in-scripts.md). The
same `server-only` package that we deliberately keep on `auth.ts` and
`claude.ts` to block client bundling also throws when those modules are
imported by a vitest test under jsdom. The fix is different from the script
case: we can't drop the marker (these libs legitimately handle secrets), so we
alias the package to a noop for the test runtime.

## Mechanism

`server-only`'s package.json maps the `browser` export condition to a module
that unconditionally throws. jsdom resolves the browser condition by default,
so any test that imports a server-only lib — directly or transitively — fails
at module-load with:

> Error: This module cannot be imported from a Client Component module. It
> should only be used from a Server Component.

Next.js sidesteps this by swapping `server-only` for an empty module at build
time. Vitest has no such transform.

## The fix

Alias `server-only` to a project-local empty module in `vitest.config.mts`:

```ts
resolve: {
  alias: {
    "server-only": new URL("./vitest.server-only-shim.ts", import.meta.url).pathname,
  },
},
```

The shim file (`vitest.server-only-shim.ts`) is one line: `export {};`.

This is safe: tests run server-side anyway. The shim only affects test
resolution; the production bundle still picks up the real `server-only` (and
Next's transform still runs there).

## When you DON'T need the shim

If the test file mocks the server-only lib outright (e.g., `vi.mock("@/lib/auth")`),
the real module is never resolved and the shim is unused. The shim only matters
when the test imports a server-only lib for real — like exercising HMAC verification
in `auth.test.ts`.

## Key references

- `vitest.config.mts` — `resolve.alias` block
- `vitest.server-only-shim.ts` — the noop module
- `src/lib/auth.test.ts` — example test that depends on the shim
- `node_modules/server-only/package.json` — exports map showing the browser
  condition that throws
