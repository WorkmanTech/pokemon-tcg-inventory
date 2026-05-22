---
topic: npm-audit-overrides
last_verified: 2026-05-21
source: observation during slice 7 catalog polish
related:
  - .agents/gotchas/drizzle-kit-cli.md
  - .claude/rules/architecture.md
---

# npm audit: prefer `overrides` over `audit fix --force`

`npm audit fix --force` aggressively downgrades direct dependencies to whichever ancient version moves them off the advisory list. As of 2026-05-21 it would have proposed:

- `next@9.3.3` (we are on 16.2.6 — App Router didn't exist there)
- `drizzle-kit@0.18.1` (we are on 0.31.10 — schema format would be unreadable)

Both vulnerabilities were transitive pins inside packages that can't be upgraded out of the problem:

- `next 16.2.6` bundles `postcss 8.4.31` at `node_modules/next/node_modules/postcss/`. The latest stable Next still pins this version.
- `drizzle-kit 0.31.10` (latest stable) still pulls `@esbuild-kit/esm-loader`, whose `@esbuild-kit/core-utils` pins `esbuild ~0.18.20`. `@esbuild-kit/*` is unmaintained — it was the author's pre-`tsx` work, abandoned in 2023.

## How to patch transitives without downgrading direct deps

Use npm `overrides` in `package.json`. Two forms with different tradeoffs:

**Blanket** — forces every nested resolution of the package to a new range:

```json
"overrides": {
  "postcss": "^8.5.10"
}
```

Safe when every other consumer is already on a compatible version. Verify with `npm ls <package>` first.

**Scoped** — only replaces the package under a specific parent:

```json
"overrides": {
  "@esbuild-kit/core-utils": {
    "esbuild": "^0.25.0"
  }
}
```

Required when a blanket override would conflict with another consumer's declared range. Example: `vite` and `tsx` both require `esbuild ^0.28.0`, so a blanket esbuild override to `^0.25` would create a peer-resolution conflict.

## Quirks observed

- The scoped form `"next": { "postcss": "^8.5.10" }` was acknowledged by npm (showed up as a constraint in `npm ls`, flagging the installed version as `invalid`) but **did not actually replace the installed package**. The blanket form worked. Suspected cause: Next's nested `postcss` install path escapes npm's scoped-override matcher.
- The blanket esbuild form **does** need scoping in this repo because `vite` / `tsx` need `^0.28.0` while `@esbuild-kit/core-utils` was written against `~0.18.20`. Forcing all to a single range creates incompatibilities.

## When to revisit (and drop the overrides)

- Next ships a stable with `postcss >= 8.5.10` bundled — check `node_modules/next/package.json` after each upgrade.
- drizzle-kit drops the `@esbuild-kit/esm-loader` dep — its `package.json` already lists `tsx` as the modern loader; `@esbuild-kit` is the legacy fallback that ships alongside.

## Key references

- `package.json` — the `overrides` block
- `npm ls esbuild postcss` — shows the resolved tree to verify overrides took effect
- `npm audit` — confirms no remaining advisories
- `.agents/gotchas/drizzle-kit-cli.md` — other drizzle-kit-specific traps
