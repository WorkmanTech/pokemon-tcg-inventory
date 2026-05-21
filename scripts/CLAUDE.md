# `scripts/` — One-off CLI tooling

Standalone TypeScript scripts invoked via npm scripts. They run in raw Node (via `tsx`), not in Next.js — no bundler, no RSC, no `next/headers`.

## Invariants

- **Run with `tsx --env-file=.env.local`.** The `seed` npm script shows the pattern. Plain `node` won't load `.env.local`; the `tsx` runner + `--env-file` flag does. drizzle-kit has the same problem from a different angle — see `.agents/gotchas/drizzle-kit-cli.md`.
- **Don't import `server-only` libs.** `src/lib/auth.ts` and `src/lib/claude.ts` throw at module load outside Next's bundler. Reach for `src/lib/db`, `src/lib/pokemontcg`, `src/lib/inventory`, `src/lib/schema`, `src/lib/pricing` — those are deliberately script-safe. See `.agents/gotchas/server-only-in-scripts.md`.
- **Idempotent by default.** Anything that mutates the DB should detect existing state and skip / no-op. The dev Neon branch is shared across all worktrees (per root `CLAUDE.md` → Worktrees) so destructive seeds affect every dev environment at once.

## Map

- `seed.ts` — `npm run seed`. Creates a default inventory and 6 demo `inventory_cards` by searching pokemontcg.io. Skips if any `inventory_cards` rows already exist.

## See also

- `src/lib/CLAUDE.md` — which lib modules are safe to import from here
- `.agents/gotchas/server-only-in-scripts.md` — the underlying reason for the import restriction
- Root `CLAUDE.md` → Worktrees — shared-DB caveat for any mutating script
