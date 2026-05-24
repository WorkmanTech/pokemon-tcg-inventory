# `src/lib/` — Shared modules

Server-side helpers used by `src/app/` and (where safe) by `scripts/`.

## Invariants

- **One Neon client.** Import `sql` (raw Neon HTTP) or `db` (Drizzle wrapper) from `@/lib/db`. Never call `neon(...)` directly in routes, components, or other libs — see `.claude/rules/architecture.md`.
- **`server-only` is opt-in per module.** Add it only when a module reads a secret (`ADMIN_PASSWORD_HASH`, `COOKIE_SECRET`, `ANTHROPIC_API_KEY`) and so absolutely cannot ship to a client bundle. Skip it on libs that scripts and tests need to import — `tsx`-run scripts crash on `server-only`. Decision pattern + current per-file status in `.agents/gotchas/server-only-in-scripts.md`.
- **Env reads are lazy.** Pull values inside the function that needs them, not at module top-level. Top-level `throw` on a missing env var crashes the Next build before envs are wired in production. Watch for literal `$` in values: see [`.agents/gotchas/dotenv-dollar-expansion.md`](../../.agents/gotchas/dotenv-dollar-expansion.md).

## Map

- `db.ts` — `sql` (Neon HTTP) + `db` (Drizzle). Reads `DATABASE_URL` at module load. No `server-only` marker.
- `schema.ts` — Drizzle table definitions + inferred TS types (`Card`, `Inventory`, `InventoryCard`). Single source of truth for the DB schema; `npm run db:generate` derives migrations from it.
- `pokemontcg.ts` — pokemontcg.io API client + write-through cache to the `cards` table. `getOrFetchCard(id)` returns the cached row if its prices are <24h old, otherwise re-fetches.
- `pricing.ts` — pulls a suggested USD price from a card's `tcgplayer` JSONB (highest market price across foil/normal/reverse-holo variants), falls back to Cardmarket trend price in EUR. Pure function, no I/O.
- `inventory.ts` — query layer for the public catalog. `getPublicCatalog()` aggregates unsold copies by `card_id`.
- `claude.ts` — Anthropic vision client. `identifyCards(imageUrl)` returns structured JSON for 1-9 cards from a single photo, with ephemeral prompt caching on the system message. `server-only`.
- `auth.ts` — admin password verification (argon2id over `ADMIN_PASSWORD_HASH`) + HMAC-signed cookie helpers (`verifyPassword`, `login`, `logout`, `isAdmin`). Cookie payload is `id.exp.signature` so each login produces a distinct value and expired cookies are rejected server-side. Uses `next/headers` `cookies()` so it's only callable from Server Components / Route Handlers / Server Actions. `server-only`.
- `rate-limit.ts` — Upstash-backed sliding-window limiter for the Anthropic-invoking endpoint. `checkIdentifyRateLimit(identifier)` returns `{ ok, remaining, resetMs }`. Reads the Vercel-injected, prefixed `UPSTASH_REDIS_REST_KV_REST_API_URL`/`..._TOKEN` (falling back to the unprefixed `UPSTASH_REDIS_REST_URL`/`..._TOKEN`); falls open if neither pair is set (with a one-shot console warning). `server-only`.

## See also

- [`docs/database/schema.md`](../../docs/database/schema.md) — full schema reference: tables, columns, FKs, indexes, query patterns
- [`docs/services/pokemontcg.md`](../../docs/services/pokemontcg.md) — pokemontcg.io endpoints, response shape, caching
- [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) — vision prompt contract + output shape
- `.claude/rules/architecture.md` — Neon singleton policy, secrets via env
- `.agents/gotchas/server-only-in-scripts.md` — when to mark a lib
- `.agents/gotchas/drizzle-kit-cli.md` — schema workflow (`db:generate` → `db:migrate`)
- `.agents/gotchas/anthropic-tool-strict-schema.md` — `strict: true` on a Claude tool requires `additionalProperties: false` on every nested object in `input_schema`
- `db/CLAUDE.md` — generated migration artifacts
