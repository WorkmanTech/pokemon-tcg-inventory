---
topic: drizzle-kit-cli
last_verified: 2026-05-21
source: observation during initial slice 1 scaffolding
related:
  - .claude/rules/architecture.md
  - .agents/gotchas/server-only-in-scripts.md
---

# drizzle-kit CLI gotchas

Two quirks of running the `drizzle-kit` CLI (`generate`, `push`, `migrate`, `studio`) that aren't called out in the official docs and silently break agent or CI workflows.

## Gotchas

### `.env.local` is not auto-loaded

drizzle-kit's built-in env injector reads `.env`, not `.env.local`. Running it against a Next.js project that puts the connection string in `.env.local` will report `DATABASE_URL: ''` and bail with `Please provide required params for Postgres driver`.

The drizzle-kit banner will print `injected env (N) from .env.local`. If `N` is `0`, the file was found-but-empty from drizzle-kit's perspective — that's the symptom.

**Fix:** load `.env.local` explicitly at the top of `drizzle.config.ts`:

```ts
import { config } from "dotenv";
config({ path: ".env.local" });
```

See `drizzle.config.ts:1-3`.

### `drizzle-kit push` requires a TTY

`drizzle-kit push` always prompts before applying schema changes, and there's no `--yes` / `--force` flag. Outside an interactive terminal (CI, agent shells, hooks, piped input) it dies with:

> Error: Interactive prompts require a TTY terminal (process.stdin.isTTY or process.stdout.isTTY is false)

…even when the operation is purely additive.

**Fix:** use `drizzle-kit migrate` for non-interactive applies. It reads the generated SQL from `out:` and applies it transactionally, no prompts. The agent / CI workflow:

1. Edit `src/lib/schema.ts`
2. `npm run db:generate` — writes `db/migrations/NNNN_<name>.sql`
3. `npm run db:migrate` — applies it

`db:push` is still useful from a human-driven shell for fast iteration; agents and CI should always go through `db:generate` + `db:migrate`.

## Key references

- `drizzle.config.ts` — env-loading shim
- `package.json` `scripts.db:*` — generate / push / migrate / studio
- `db/migrations/` — generated SQL output
