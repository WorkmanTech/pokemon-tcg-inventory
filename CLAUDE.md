# Pokemon Cards Inventory

A personal inventory app for tracking Pokemon TCG cards.

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind v4, Vitest 4, Neon (Postgres) via `@neondatabase/serverless`. Hosted on Vercel.

---

## Commands

```
npm run dev               Start Next.js dev server (PORT from env / .env.local.wt)
npm run build             Production build
npm run start             Run the production build locally
npm run lint              ESLint
npm run lint:fix          ESLint --fix
npm run format            Prettier --write .
npm run format:check      Prettier --check .
npm run typecheck         tsc --noEmit
npm run test              Vitest (watch)
npm run test:run          Vitest (single run)
```

---

## Worktrees (`wt`)

Agents usually run inside a `wt`-created worktree, not the primary `pokemon-cards-inventory/` checkout. `git worktree list` shows the current one.

- **Dynamic port.** Each worktree gets a unique `PORT` hashed from its branch name, written to `.env.local.wt` by `wt`'s `pre-start` hook (see `.config/wt.toml`). Read `PORT` from the environment — never hardcode `3000` in scripts, tests, or debug output.
- **Shared database.** Every worktree uses the same `DATABASE_URL`, so they share one Neon dev branch. Schema migrations in one worktree affect every other worktree — coordinate before destructive changes.
- **Symlinked `node_modules`.** `pre-start` symlinks `node_modules` to the primary worktree's copy. Never `rm -rf node_modules` in a worktree — it breaks the symlink source for every other worktree. Run `npm install` in the primary checkout only.

Agents operate inside the worktree; the human runs `wt` commands directly. Don't invoke `wt` from tool calls.

---

## Project layout

```
src/
  app/              App Router routes, layouts, pages, route handlers
  lib/              Shared modules — `db.ts` (Neon client), utilities, server-only code
public/             Static assets
.claude/
  rules/            Path-scoped policy (auto-loaded based on files touched)
  skills/           Task-triggered procedures (e.g. /capture-learning)
.agents/            Knowledge base — invariants, gotchas, deep dives (lazy-loaded via links)
.config/wt.toml     Worktree hooks
```

---

## Rules (`.claude/rules/`)

Policies auto-load from `.claude/rules/` based on which files you touch. Do not manually read rule files — they load automatically when relevant.

**Always loaded** (every session):

- `architecture.md` — stack, principles, directory layout, database model

More rule files will be added as the codebase matures.

---

## Knowledge base (`.agents/`)

Long-form, link-discovered knowledge — invariants, gotchas, deep dives that don't belong inline in a rule file. Complements `.claude/rules/` (short policy) with deeper reasoning and worked examples. Discovery is via links from nested `CLAUDE.md` files and rule files, not auto-load.

- Start at `.agents/README.md` for the index, layout, and entry format.
- Use `/capture-learning` after non-trivial investigations to add new entries — it classifies the learning and adds the mandatory inbound link so future agents can find it.
