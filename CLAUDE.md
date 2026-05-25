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
- **Per-worktree `node_modules`.** `pre-start` runs `npm install` in each new worktree because Next.js (Turbopack) doesn't resolve modules correctly through a symlinked `node_modules`. Worktrees are independent — installing or removing packages in one doesn't affect the others.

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
docs/               Canonical reference docs — schema, services, flows (browsable)
plans/              Per-slice planning artifacts (see ROADMAP.md for the slice list)
DESIGN.md           Design system — tokens, components, do/don't (read before touching UI)
```

The current high-level direction lives in [`ROADMAP.md`](ROADMAP.md). Slice-specific plans live under `plans/slice-N-<slug>/` — start at the slice's `AGENT_INIT.md`.

---

## Design system

UI uses **HeroUI v3** on top of **Tailwind v4**, with `next-themes` driving the `.dark` class and `lucide-react` for icons. Before adding or restyling anything visual, read **[`DESIGN.md`](./DESIGN.md)** — it has the tokens, allowed components, layout rules, and a do/don't list. Do not hardcode color classes (`zinc`, `gray`, `slate`); use semantic tokens (`bg-surface`, `text-muted`, etc.).

---

## Rules (`.claude/rules/`)

Policies auto-load from `.claude/rules/` based on which files you touch. Do not manually read rule files — they load automatically when relevant.

**Always loaded** (every session):

- `architecture.md` — stack, principles, directory layout, database model

More rule files will be added as the codebase matures.

---

## Gotchas (`.agents/gotchas/`)

Setup / tooling pitfalls discovered during scaffolding. Read when you're about to touch the relevant area.

- [`drizzle-kit-cli`](.agents/gotchas/drizzle-kit-cli.md) — `.env.local` isn't auto-loaded; `push` needs a TTY (use `migrate` from agents/CI).
- [`server-only-in-scripts`](.agents/gotchas/server-only-in-scripts.md) — when to use the marker, and why it breaks `tsx scripts/*.ts`.
- [`server-only-in-tests`](.agents/gotchas/server-only-in-tests.md) — same root cause hits vitest under jsdom; alias `server-only` to a noop in `vitest.config.mts`.
- [`npm-audit-overrides`](.agents/gotchas/npm-audit-overrides.md) — why `npm audit fix --force` would downgrade Next/drizzle-kit; use scoped `overrides` instead.
- [`vercel-blob-private-store`](.agents/gotchas/vercel-blob-private-store.md) — "CORS errors" from `vercel.com/api/blob` usually mean a private store, not a CORS bug.
- [`vercel-framework-preset`](.agents/gotchas/vercel-framework-preset.md) — "Ready" deployment serving Vercel's edge 404 on every route usually means the Next.js framework preset isn't set; `vercel.json` declares it.
- [`dotenv-dollar-expansion`](.agents/gotchas/dotenv-dollar-expansion.md) — `$NAME` segments inside `.env` values get interpolated by Next's env loader regardless of quote style; escape as `\$` (argon2 hashes are the main bite).
- [`vercel-deploy-paths`](.agents/gotchas/vercel-deploy-paths.md) — prod deploys go through GitHub Actions only; the laptop-driven `vercel` CLI path has three gates that can't all be satisfied from a non-Linux host.

---

## Documentation (`docs/`)

Long-form canonical reference. Browse when you want comprehensive coverage; the per-directory `CLAUDE.md` files link in here for the relevant area.

- [`docs/README.md`](docs/README.md) — index + how `docs/` relates to `CLAUDE.md` / rules / `.agents/`.
- [`docs/database/schema.md`](docs/database/schema.md) — tables, columns, FKs, indexes, type aliases, query patterns.
- [`docs/database/migrations.md`](docs/database/migrations.md) — generate/migrate workflow + shared-dev-branch policy.
- [`docs/services/pokemontcg.md`](docs/services/pokemontcg.md) — pokemontcg.io API contract + cached fields.
- [`docs/services/claude-vision.md`](docs/services/claude-vision.md) — Claude Sonnet 4.6 prompt contract + output shape.

---

## Knowledge base (`.agents/`)

Long-form, link-discovered knowledge — invariants, gotchas, deep dives that don't belong inline in a rule file. Complements `.claude/rules/` (short policy) with deeper reasoning and worked examples. Discovery is via links from nested `CLAUDE.md` files and rule files, not auto-load.

- Start at `.agents/README.md` for the index, layout, and entry format.
- Use `/capture-learning` after non-trivial investigations to add new entries — it classifies the learning and adds the mandatory inbound link so future agents can find it.

---

## Skills (`.claude/skills/`)

Task-triggered procedures. Invoke by typing `/<skill-name>` or by asking in plain English.

- [`/capture-learning`](.claude/skills/capture-learning/SKILL.md) — formalize a non-obvious learning into the right tier of the knowledge base, with the mandatory inbound link.
- [`/security-audit`](.claude/skills/security-audit/SKILL.md) — full-codebase, multi-agent security audit grounded in current Next.js / Vercel / OWASP guidance. Produces a dated report under `security-audits/`. Use this for periodic audits; use the built-in `/security-review` for per-PR diff scans.
