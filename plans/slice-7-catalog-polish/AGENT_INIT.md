# Slice 7 — Catalog polish

You're picking up the seventh slice. Goal: the public catalog gets a per-card detail page at `/card/[id]` with **lazy price refresh** on open, plus search/filter/sort controls on the list page at `/`.

The lazy refresh is the replacement for the daily price-refresh cron that was originally on the roadmap and got cut — prices stay fresh because the act of opening a card's page refreshes them when they're stale.

## Status

**🟡 Not yet planned in detail.** Plan first, then execute.

**Depends on:** Nothing structurally — works on top of the existing public catalog and `cards` table. Practically you want slice 4 in place so there's enough variety in the catalog to make filtering worthwhile, but it's not a hard dependency.

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 7 + the note that this slice replaces the originally-planned cron
2. [`plans/README.md`](../README.md) — task-file conventions
3. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, no client-side data fetching
4. [`src/app/page.tsx`](../../src/app/page.tsx) — the current `/` Server Component (`revalidate = 60`)
5. [`src/components/Catalog.tsx`](../../src/components/Catalog.tsx) and [`src/components/CardTile.tsx`](../../src/components/CardTile.tsx) — current render tree you'll extend
6. [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog()` returns `{ card, available }[]`; you'll add filter / search helpers and a per-card-detail query
7. [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) — `getOrFetchCard(id)` already does the lazy-refresh dance (returns cached row if `<24h` old, otherwise re-fetches). The detail page just calls this.
8. [`src/lib/pricing.ts`](../../src/lib/pricing.ts) — `suggestedPrice(card)` for the price displayed on the detail page
9. [`src/lib/schema.ts`](../../src/lib/schema.ts) — `cards.pricesUpdatedAt`, `inventory_cards.listedPriceCents`

## Constraints

- **Lazy refresh runs on the server.** The `/card/[id]` page is an async Server Component that awaits `getOrFetchCard(id)` — the staleness check + refetch is already inside that function. Don't re-implement the check.
- **Search/filter/sort via URL search params.** Stay Server-Component-only. `searchParams` on the page component drives the SQL; the controls are `<form method="get">` (or a tiny `"use client"` input that pushes to the URL on change, debounced). Don't introduce SWR / TanStack Query.
- **Revalidate stays at 60s on `/`.** The list page already caches for 60s. The detail page should probably skip `revalidate` entirely (or set it to 0) so the lazy refresh actually runs per request — verify this in the Next docs before deciding.
- **Don't expose admin-only fields.** `listedPriceCents`, `notes`, and `soldAt` are admin-facing; the public detail page shows the suggested price and available count, not internal overrides.
- **Pricing fallbacks stay in `pricing.ts`.** The page calls `suggestedPrice(card)`; it doesn't reach into `card.tcgplayer` or `card.cardmarket` directly. Keep the rule that JSONB unpacking lives in one place.

## Likely shape

```
src/app/
├── page.tsx                  # add searchParams handling; pass filters down
├── card/
│   └── [id]/
│       └── page.tsx          # detail page: large image, price, available count, set/number/rarity
└── components/
    ├── CatalogFilters.tsx    # set / rarity / foil / sort controls — Server Component if possible
    └── SearchInput.tsx       # 'use client' only if needed for debounced typing

src/lib/inventory.ts          # add: getPublicCatalog(filter), getCardDetail(id)
```

UI rough cut for `/card/[id]`: large `images.large` (already on the cards row), name + set + number + rarity, suggested price, "N available" badge, set-info / external pokemontcg link. Optionally a small "Prices refreshed N hours ago" caption to make the lazy-refresh user-visible.

## Open questions to resolve when planning

- **Search backend.** ILIKE on `cards.name` is fine for small catalogs. A more sophisticated `pg_trgm` / full-text search is overkill until the catalog crosses a few hundred cards. Default to ILIKE.
- **Filter shape.** Set name (dropdown of distinct values), rarity (dropdown), foil (toggle), price range (slider — probably skip for v1). Decide what's worth shipping in v1; punt the rest to a follow-up.
- **Sort options.** Name, suggested price, recency (most recently added), available count. Default sort stays alphabetical (current behavior).
- **Detail-page caching.** `revalidate = 0` runs the lazy refresh per request, which is correct semantically but means the detail page does a DB query and possibly a pokemontcg fetch on every hit. Acceptable for personal-scale traffic; reconsider if it shows up in observability.
- **404 handling.** What happens for `/card/<id>` where the card exists but no `inventory_cards` rows do? Probably 404 — sold-out cards shouldn't be deep-linkable from the public site. Decide and document.
- **Search input UX.** A pure `<form method="get">` requires a submit button. A `"use client"` debounced input feels nicer but is a deviation from the server-first rule. Pick the simpler one unless the UX really suffers.

## Next step

Plan numbered tasks via [`plans/README.md`](../README.md) conventions. Likely 3 tasks: detail page (with lazy refresh) → list-page filter/sort → polish (search input + empty states).

## Out of scope for this slice

- Buy / contact / "make an offer" buttons (this is a catalog, not a storefront)
- Cross-card recommendations / "similar cards"
- A scheduled cron to refresh prices in the background — the lazy-on-open refresh replaces it
- Bulk price refresh from the admin UI (reasonable future feature; not for v1)
- Image zoom / lightbox on the detail page (Tailwind defaults are fine)
