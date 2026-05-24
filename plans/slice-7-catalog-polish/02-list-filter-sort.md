# Task 02 — List-page filter + sort via URL search params

**Shipped:** 038d808

Make `/` filterable and sortable without leaving the server-first model. State lives in URL search params; the page is still an async Server Component reading them at render time.

After this PR `/` shows a controls bar (set dropdown, rarity dropdown, foil checkbox, sort dropdown, Apply + Reset). Submitting the form re-renders the page server-side with the filters applied; the URL is shareable.

## Files to add

| Path                                     | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/components/CatalogFilters.tsx`      | Server Component. Props: `{ options: { sets: string[]; rarities: string[] }; current: CatalogFilter }`. Renders a `<form method="get" action="/">` containing HeroUI `Select`s for set and rarity, a checkbox for "Foil only", a sort `Select` (Name · Price (high→low) · Price (low→high) · Newest · Most available), Apply submit button, and a "Reset" link to `/`. Pre-selects the values from `current`. Search input is NOT included here — task 03 adds it. |
| `src/components/CatalogFilters.test.tsx` | Vitest render test: asserts each control renders with the right option list and that `current` pre-selects values correctly.                                                                                                                                                                                                                                                                                                                                       |

## Files to change

| Path                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts` | Add the filter type and helpers: `export type CatalogFilter = { search?: string; set?: string; rarity?: string; foil?: boolean; sort?: "name" \| "price-desc" \| "price-asc" \| "newest" \| "available-desc" }`. Change `getPublicCatalog()` to `getPublicCatalog(filter: CatalogFilter = {})`. Apply WHERE clauses for set/rarity/foil; default sort is `asc(cards.name)`. Sorting by price uses the same logic as `suggestedPrice` but in SQL — for v1 it's OK to sort in JS after fetching since the catalog is small (<200 cards); leave a `// TODO: push down once it matters` comment. Newest = `desc(cards.createdAt)`. Available-desc = `desc(count(inventoryCards.id))`. Add `getCatalogFilterOptions(): Promise<{ sets: string[]; rarities: string[] }>` returning distinct, sorted, non-null values from `cards`. |
| `src/app/page.tsx`     | Accept `searchParams: Promise<Record<string, string \| string[] \| undefined>>` (Next 16 promises searchParams). Parse into a `CatalogFilter`; pass to `getPublicCatalog`. Call `getCatalogFilterOptions()` once. Render `<CatalogFilters options={...} current={filter} />` between the heading and the grid.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Acceptance

- `GET /` (no params) → unchanged from today: all unsold cards, alphabetical
- `GET /?set=Sword+%26+Shield&rarity=Rare+Holo+V` → only matching cards
- `GET /?foil=1` → only cards that have at least one unsold foil copy in inventory
- `GET /?sort=price-desc` → sorted by suggested price descending; em-dash-priced cards sort last
- Combining filters works (`?set=...&rarity=...&sort=newest`)
- "Reset" link in the controls bar clears all params (it just links to `/`)
- Empty result preserves filters in the URL and still renders the controls so the user can adjust without retyping
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Name search input — task 03
- Price-range slider — likely never; suggested-price filter is brittle and the catalog is small
- `pg_trgm` / full-text search — overkill until the catalog crosses a few hundred cards
- Pagination — same reason; current grid handles ~200 tiles fine on `md+`
- Persisting filter state in `localStorage` — URL is the source of truth on purpose

## Notes

- The page-level `revalidate = 60` stays. Filtered renders cache separately by full URL (including search params), which is the right behavior for shareable links.
- Parse search params defensively: arrays come through as `string[]`, unknown sort values fall back to `"name"`. Centralize the parsing in one helper at the top of `page.tsx` so the filter object passed downstream is fully typed.
- HeroUI `Select` works inside `<form method="get">` because it renders a real `<select name="...">` underneath. Confirm during implementation; if it doesn't, swap for a plain `<select>` styled with the same tokens — server-first beats library polish here.
- Foil filter is a single checkbox: "foil only" (matches any unsold copy with `is_foil = true`). Reverse-holo is a separate concept on the schema; leave it out of v1 controls — the schema preserves it.

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog` and `CatalogEntry`
- [`src/lib/schema.ts`](../../src/lib/schema.ts) — `cards`, `inventoryCards`, `isFoil`, `createdAt`
- [`src/app/page.tsx`](../../src/app/page.tsx) — current shape; the page stays a Server Component
- Next 16 docs on `searchParams` (now a Promise that must be `await`ed)
