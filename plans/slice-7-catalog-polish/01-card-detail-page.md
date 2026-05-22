# Task 01 — `/card/[id]` detail page with lazy price refresh

**Shipped:** 8352dac


Add the per-card detail page. Opening it triggers the lazy price-refresh dance that already lives inside `getOrFetchCard(id)` — the page just `await`s it. Catalog tiles link here.

After this PR a visitor can click a tile in the catalog grid and land on a detail view showing the card's large image, name, set/number/rarity, suggested price, and how many copies are available. Sold-out cards (no unsold `inventory_cards` rows) 404.

## Files to add

| Path                                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/card/[id]/page.tsx`          | Async Server Component. `export const revalidate = 0` so the lazy refresh runs per request. Awaits `getOrFetchCard(id)` (handles staleness internally) and `getCardDetail(id)` for the available count. If either is null → `notFound()`. Renders `SiteHeader` + a two-column layout (image left, metadata right on `md+`; stacked on mobile). Shows: `images.large`, name, set name + number + rarity, suggested price, "N available" chip, link back to the catalog. |
| `src/app/card/[id]/not-found.tsx`     | Friendly 404 used both for unknown ids and sold-out cards. Heading + short message + link back to `/`.                                                                                                                                                                                                                                                                                                                                                                |
| `src/components/CardDetail.tsx`       | Sync Server Component that renders the detail layout from props (`card`, `available`). Lets the page stay thin and lets us unit-test the render tree with fixtures the same way `Catalog.test.tsx` does.                                                                                                                                                                                                                                                              |
| `src/components/CardDetail.test.tsx`  | Vitest: renders with a fixture; asserts name, set + number, rarity, price string, and available chip text. Asserts the em-dash fallback when both pricing payloads are null.                                                                                                                                                                                                                                                                                          |

## Files to change

| Path                              | Change                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`            | Add `getCardDetail(cardId: string): Promise<CatalogEntry \| null>`. Joins `cards` + `inventory_cards` like `getPublicCatalog`, filtered to a single `cardId` with `soldAt IS NULL`. Returns null when no unsold rows exist. Re-uses the existing `CatalogEntry` type.                                                                              |
| `src/components/CardTile.tsx`     | Wrap the tile in `<Link href={`/card/${card.id}`}>` from `next/link` so the whole tile is clickable. Keep the hover translate/shadow already present. No new client code — `Link` is fine in a Server Component.                                                                                                                                  |

## Acceptance

- `GET /card/<known-id-with-stock>` → 200, renders the card detail layout
- `GET /card/<known-id-fully-sold>` → 404 via `notFound()`
- `GET /card/<unknown-id>` → 404 (pokemontcg returns 404 → `getOrFetchCard` returns null → `notFound()`)
- Clicking a tile on `/` navigates to the matching `/card/[id]`
- Detail page does **not** set its own `next: { revalidate }` on the pokemontcg fetch — the lazy refresh inside `getOrFetchCard` is the single source of truth for staleness
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Image zoom / lightbox — Tailwind defaults are fine
- "Prices refreshed N hours ago" caption — moved to task 03 (polish)
- Search/filter/sort on `/` — task 02
- Buy / contact / "make an offer" buttons (this is a catalog, not a storefront)
- Cross-card recommendations / "similar cards"

## Notes

- `revalidate = 0` is what makes the lazy refresh actually run per request. Don't set it to a positive number — the cached HTML would mask the price-staleness check inside `getOrFetchCard`.
- `notFound()` from `next/navigation` throws, so call it after any cookie/header reads (there aren't any here, but the rule still applies).
- The page only shows admin-safe fields: `suggestedPrice(card)` for the price, `available` count for stock. Never read `listedPriceCents`, `notes`, or `soldAt` here.

## References

- [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) — `getOrFetchCard` with the 24h staleness window
- [`src/lib/pricing.ts`](../../src/lib/pricing.ts) — `suggestedPrice`, `formatPrice`
- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog` as the shape reference for `getCardDetail`
- [`src/components/CardTile.tsx`](../../src/components/CardTile.tsx) — palette + spacing reference; the new tile link wraps this
- [`DESIGN.md`](../../DESIGN.md) — tokens and HeroUI primitives (`Card`, `Chip`)
