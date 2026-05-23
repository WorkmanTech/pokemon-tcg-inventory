---
topic: npm-audit-overrides
last_verified: 2026-05-23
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
- `drizzle-kit 0.31.10` (latest stable) still declares `@esbuild-kit/esm-loader` in its `package.json`, but its source never imports it (only `tsx` is actually used). `@esbuild-kit/*` is unmaintained — it was the author's pre-`tsx` work, abandoned in 2023 — and every version emits a deprecation warning on `npm install`.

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
  "next": {
    "postcss": "^8.5.10"
  }
}
```

Required when a blanket override would conflict with another consumer's declared range.

**Alias** — replaces a package entirely with a different one. Used to evict deprecated packages from the tree when the depending package only declares them but doesn't import them:

```json
"overrides": {
  "@esbuild-kit/esm-loader": "npm:tsx@^4.22.3"
}
```

This makes npm install `tsx` under the name `@esbuild-kit/esm-loader` wherever something asks for the latter. Since drizzle-kit's source code never imports from `@esbuild-kit/esm-loader` (verified via `grep -r '@esbuild-kit' node_modules/drizzle-kit/`), the substitution is invisible at runtime. Eliminates both the `@esbuild-kit/esm-loader` and `@esbuild-kit/core-utils` deprecation warnings in one move (the latter is only a child of the former). `tsx` is the actual, maintained successor — the deprecation notice on `@esbuild-kit/*` points to it by URL.

## Quirks observed

- The scoped form `"next": { "postcss": "^8.5.10" }` was acknowledged by npm (showed up as a constraint in `npm ls`, flagging the installed version as `invalid`) but **did not actually replace the installed package**. The blanket form worked. Suspected cause: Next's nested `postcss` install path escapes npm's scoped-override matcher.
- After changing overrides, `npm install` alone sometimes doesn't re-resolve the tree. If `npm ls <pkg>` still shows the old shape, `rm -f package-lock.json && npm install` forces a clean re-resolution.

## When to revisit (and drop the overrides)

- Next ships a stable with `postcss >= 8.5.10` bundled — check `node_modules/next/package.json` after each upgrade.
- drizzle-kit drops the `@esbuild-kit/esm-loader` dep from its package.json — the alias override is then redundant and can go.

## Key references

- `package.json` — the `overrides` block
- `npm ls esbuild postcss` — shows the resolved tree to verify overrides took effect
- `npm audit` — confirms no remaining advisories
- `.agents/gotchas/drizzle-kit-cli.md` — other drizzle-kit-specific traps
