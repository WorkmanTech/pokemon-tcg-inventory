# Roadmap

High-level direction for the app, sliced into thin vertical cuts. Each slice is one or two PRs and ends in something demoable. **Just-in-time planning:** we sketch the next slice in detail when we start it, and only sketch later slices well enough to confirm the order makes sense.

When a slice is in progress its row links to a per-slice plan; once shipped, link to the commit(s).

## Status

| #   | Slice                   | State                                                                                                                                                                                                  |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Foundation              | ✅ shipped — [`0b3e8a1`](https://github.com/) Drizzle schema, lib helpers, env contract                                                                                                                |
| 2   | Public catalog          | ✅ shipped — [`cb1da49`](https://github.com/) `/` lists unsold copies with live pricing                                                                                                                |
| 3   | Admin auth shell        | ✅ shipped — [`23d42d2`](https://github.com/) login page + signed-cookie session + guarded `/admin` layout                                                                                             |
| 4   | Photo upload + identify | ✅ shipped — [`55fca41`](https://github.com/) mobile capture → Blob → Claude vision → persist `inventory_cards`                                                                                        |
| 5   | Inventory management    | ✅ shipped — [`6bac27d`](https://github.com/) `/admin/inventory` list + edit copy (condition, foil, notes, listed price) + delete                                                                      |
| 6   | Sales workflow          | ✅ shipped — [`b204310`](https://github.com/) mark sold / unsold, `soldPriceCents`, sales history, basic totals                                                                                        |
| 7   | Catalog polish          | ✅ shipped — [`aca6874`](https://github.com/) per-card detail page (with **lazy price refresh** on open), search/filter, sort                                                                          |
| 8   | Multi-inventory         | ❓ maybe — [`plans/slice-8-multi-inventory/`](plans/slice-8-multi-inventory/AGENT_INIT.md) — switch/create/archive inventories, only if the single-bucket UX hurts                                     |
| 9   | Admin photo management  | ⏳ planned — [`plans/slice-9-admin-photo-management/`](plans/slice-9-admin-photo-management/AGENT_INIT.md) — re-crop / rotate uploaded photos; detail-page carousel of admin photos + pokemontcg stock |

Legend: ✅ shipped · 🟡 in progress · ⏳ planned · ❓ stretch

## Slice contents

### Slice 3 — Admin auth shell

Login flow + guarded `/admin/**` so every downstream admin slice has a place to live. The auth primitives in `src/lib/auth.ts` already do the heavy lifting; this slice just wires them into routes.

### Slice 4 — Photo upload + identify

Mobile-first capture → upload to Vercel Blob → `api/admin/identify` route handler runs `identifyCards()` from `src/lib/claude.ts` → resolve candidates against `getOrFetchCard()` in `src/lib/pokemontcg.ts` → user confirms matches → insert `inventory_cards` rows pointing at the Blob URL. This is the meat of the app.

### Slice 5 — Inventory management

List view at `/admin/inventory`, row-level edit (condition, foil flags, notes, listed-price override), delete. CRUD over `inventory_cards`.

### Slice 6 — Sales workflow

`soldAt` / `soldPriceCents` toggles, undo, a sold-history view with rolling totals. Unsold copies disappear from `getPublicCatalog()` automatically (already supported by the schema).

### Slice 7 — Catalog polish

Per-card detail page at `/card/[id]`. When opened, lazily check `cards.prices_updated_at` and re-fetch from pokemontcg.io if >24h old — replaces the cron epic that was originally planned. Also: list-page search, filter (set, rarity, foil), sort (price, recency).

### Slice 8 — Multi-inventory _(stretch)_

The schema already supports multiple `inventories` rows; this slice adds UI to switch between them, create new ones, and archive old ones. Only build if a real second-bucket use case shows up.

### Slice 9 — Admin photo management

Two halves. **Photo editor:** an admin page at `/admin/inventory/[id]/photo` lets the admin re-crop and rotate the photo on any `inventory_cards` row — the slice-4 upload auto-crops from Claude's bbox, but the boxes are estimates and sometimes need tightening. **Detail-page carousel:** `/card/[id]` shows the pokemontcg.io stock image alongside the admin's photo(s) for the card's unsold copies. No schema change.

## Cuts and non-goals

- **No price-refresh cron.** Slice 7's lazy refresh on the detail page covers freshness without scheduled jobs.
- **No multi-user.** Single admin via shared password; `src/lib/auth.ts` is intentionally simple.
- **No marketplace integration.** This is a personal inventory; "list for sale" means a price on a row, not a Shopify push.

## How to update this doc

- When a slice starts, flip its row to 🟡 and (optionally) link to a slice-specific plan doc.
- When a slice ships, flip to ✅ and replace the link with the merge commit.
- If the order changes, just edit the table — that's the point of the just-in-time approach.
