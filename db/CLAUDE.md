# `db/` — Generated migrations

Output directory for `drizzle-kit generate`. **Do not edit files here by hand** — drizzle-kit owns this dir and regenerates from `src/lib/schema.ts`.

## Workflow

1. Edit `src/lib/schema.ts`.
2. `npm run db:generate` — writes `migrations/NNNN_<name>.sql` and updates `migrations/meta/`.
3. `npm run db:migrate` — applies pending migrations to whatever `DATABASE_URL` points at.

`npm run db:push` is the dev-iteration shortcut for a human terminal (no migration file written) but requires an interactive TTY — agents and CI should always go through `generate` + `migrate`. Full rationale: `.agents/gotchas/drizzle-kit-cli.md`.

## Files

- `migrations/NNNN_<name>.sql` — DDL applied in order. Names are auto-generated; the only thing that matters is the leading number.
- `migrations/meta/_journal.json` — drizzle-kit's record of which migrations have been generated.
- `migrations/meta/NNNN_snapshot.json` — schema snapshot at each migration; used to compute the diff for the next one. Diffing against the wrong snapshot will produce nonsense SQL — don't delete or reorder.

## Coordinating destructive changes

The dev Neon branch is shared across all worktrees (per root `CLAUDE.md` → Worktrees). Drops and column renames hit every worktree simultaneously — coordinate before running them.

## See also

- [`docs/database/migrations.md`](../docs/database/migrations.md) — full migration workflow + dev-branch policy
- [`docs/database/schema.md`](../docs/database/schema.md) — table-by-table reference
- `.agents/gotchas/drizzle-kit-cli.md` — `.env.local` loading + TTY behavior + workflow rationale
- `src/lib/CLAUDE.md` → `schema.ts` — the source of truth this dir is generated from
