# Database migrations

The app uses Drizzle Kit to manage schema changes. Schema is declared in [`src/lib/schema.ts`](../../src/lib/schema.ts) and migration SQL is generated into [`db/migrations/`](../../db/migrations/).

## Workflow

The standard loop:

1. **Edit the schema.** Add / change / remove a table or column in `src/lib/schema.ts`.
2. **Generate the migration.** `npm run db:generate` reads the new schema, diffs it against `db/migrations/meta/*_snapshot.json`, and writes the next `NNNN_<random-name>.sql` to `db/migrations/`. Review the SQL before committing.
3. **Apply it.** `npm run db:migrate` runs every pending migration transactionally against `DATABASE_URL`. Safe to re-run; tracks applied migrations in the `__drizzle_migrations` table.
4. **Commit both** the schema change and the generated SQL. The migration file is the deployable artifact — production runs `db:migrate`, not `db:generate`.

## npm script summary

| Script                | What it does                                                                                                 | When to use                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `npm run db:generate` | Diffs schema vs. last snapshot, writes a new migration file. **Does not touch the DB.**                      | Every time you change `schema.ts`.                                                  |
| `npm run db:migrate`  | Applies every pending migration in `db/migrations/`. Non-interactive.                                        | Local dev, CI, production deploys, agents.                                          |
| `npm run db:push`     | Diffs schema vs. live DB and applies inline (no migration file). **Interactive — prompts for confirmation.** | Quick local iteration from a human terminal. **Not** for CI / agents — needs a TTY. |
| `npm run db:studio`   | Opens Drizzle Studio (web UI for browsing the DB).                                                           | Ad-hoc inspection.                                                                  |

For why `push` is human-only and `migrate` is the agent/CI path, see [`.agents/gotchas/drizzle-kit-cli.md`](../../.agents/gotchas/drizzle-kit-cli.md).

## Shared dev branch

Every worktree (local checkout) currently points at the **same Neon dev branch** via `DATABASE_URL`. Per-worktree branched databases are possible (Neon supports it) but are not configured today.

**Consequences:**

- A migration applied from any worktree affects every other worktree's running dev server immediately.
- A destructive change (drop column, rename table, change a nullable to non-null without a default) breaks everyone's local until they pull and re-run `db:migrate`.
- Coordinate before:
  - Dropping or renaming a column
  - Changing a column type in a non-trivial way
  - Adding a non-nullable column without a default
  - Truncating a table

**For purely additive changes** (new table, new nullable column, new index), no coordination needed — older worktrees just don't use the new schema yet.

## Migration file layout

```
db/migrations/
├── 0000_sticky_the_watchers.sql           # initial: cards, inventories, inventory_cards, FKs, indexes
├── 0001_<name>.sql                        # future migrations
└── meta/
    ├── _journal.json                      # which migrations have been generated
    ├── 0000_snapshot.json                 # schema state after migration 0000
    └── 0001_snapshot.json                 # ...etc
```

- `NNNN_<name>.sql` — DDL statements, separated by `--> statement-breakpoint`. Drizzle applies each statement in a transaction.
- `meta/_journal.json` — drizzle-kit's bookkeeping. Don't hand-edit.
- `meta/NNNN_snapshot.json` — the schema state immediately after the corresponding migration. Used as the baseline for the _next_ generated migration's diff. **Deleting or reordering these breaks future `db:generate`.**

The numeric prefix is the migration index, not a date. Don't rename or reorder files.

## Reviewing a generated migration

`db:generate` is usually right but check before applying. Common things to look for:

- **Surprise drops.** A rename gets generated as `DROP COLUMN` + `ADD COLUMN`. If you renamed a column in `schema.ts`, the data will not survive — write a hand-edited rename SQL instead (or use Drizzle's `customType` for inline renaming guidance).
- **Index nullability.** Drizzle indexes default to no `WHERE` clause; if you need a partial index (e.g. only on unsold rows), edit the SQL.
- **Cascade behavior on FKs.** Verify `ON DELETE` matches the intent — `CASCADE` for parent-owned child rows, `NO ACTION` for cross-referenced lookup tables.

It's fine to hand-edit the generated SQL before committing — the migration file is the canonical artifact, not the generator output.

## Rolling back

Drizzle Kit doesn't generate down migrations. If you need to undo:

1. Hand-write the inverse SQL.
2. Apply via `psql $DATABASE_URL -f path/to/inverse.sql` (or Drizzle Studio's query runner).
3. Remove the offending row from `__drizzle_migrations` so the original migration can be re-run after a fix.

Avoid this when possible — forward-only migrations are simpler. For dev, dropping a column and re-generating is usually faster than authoring a real rollback.

## See also

- [`database/schema.md`](schema.md) — the current schema this dir is generated from
- [`.agents/gotchas/drizzle-kit-cli.md`](../../.agents/gotchas/drizzle-kit-cli.md) — `.env.local` loading + TTY behavior
- [`db/CLAUDE.md`](../../db/CLAUDE.md) — the directory's agent-loaded notes
