# Task 03 — Name search + polish

**Shipped:** d6d8615


Add the name search input on `/`, plus the small touches that make the slice feel finished: a richer empty state when filters return nothing, and a "Prices refreshed Nh ago" caption on the detail page so the lazy refresh is user-visible.

After this PR, typing in the search box debounces and updates the URL (and the SSR render) without a submit button.

## Files to add

| Path                                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/SearchInput.tsx`      | `"use client"`. A single text input wired to `useRouter()` + `useSearchParams()`. On every keystroke, debounce 250ms and `router.replace(...)` with the updated `search` param (preserving other params). Renders inside a `<form method="get">` wrapper so users without JS still get a submit-able fallback — the form's `<button type="submit" hidden>` is for keyboard Enter to work without JS. Re-uses the design-system input tokens; no external state library needed.   |
| `src/components/SearchInput.test.tsx` | Vitest: mounts the input with a mocked `next/navigation`, types a value, advances fake timers past the debounce, asserts `router.replace` was called with the expected URL.                                                                                                                                                                                                                                                                                                      |

## Files to change

| Path                                    | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`                  | Honor `filter.search` in `getPublicCatalog`: `ILIKE '%' || $search || '%'` on `cards.name`. Use parameterized values through Drizzle's `ilike` operator — never string-concatenate into the SQL. Empty/whitespace search is treated as unset.                                                                                                                                                                                                            |
| `src/components/CatalogFilters.tsx`     | Slot `<SearchInput />` as the leading control inside the form (visually first, full-width on mobile, growing to fill the row on `md+`).                                                                                                                                                                                                                                                                                                                  |
| `src/components/Catalog.tsx`            | Differentiate the empty state by whether any filter is active (passed as a prop, e.g. `filtersActive: boolean`). When active: "No cards match those filters." + a "Clear filters" link (`href="/"`). When inactive: current "No cards available yet." copy. Update the test accordingly.                                                                                                                                                                |
| `src/app/page.tsx`                      | Pass `filtersActive` to `<Catalog>` (any of `search`/`set`/`rarity`/`foil` set, or `sort` ≠ default).                                                                                                                                                                                                                                                                                                                                                    |
| `src/components/CardDetail.tsx`         | Below the price, render a muted caption: `Prices refreshed <relative-time> ago` derived from `card.pricesUpdatedAt`. Use a small pure helper (e.g. `formatRelativeTime`) — minutes / hours / days, no library. When `pricesUpdatedAt` is null, omit the caption entirely.                                                                                                                                                                              |
| `src/components/CardDetail.test.tsx`    | Add an assertion for the relative-time caption (use a fixture with a fixed `pricesUpdatedAt` and `vi.setSystemTime` to make it deterministic).                                                                                                                                                                                                                                                                                                          |

## Acceptance

- Typing in the search box updates the URL after ~250ms and the catalog re-renders to match
- Submitting the search form by pressing Enter (or with JS disabled) still works — URL updates, page re-renders
- `?search=charizard` is case-insensitive and matches substrings (`Mega Charizard EX` matches `charizard`)
- With any filter active, the empty state shows "No cards match those filters." + a working "Clear filters" link
- Detail page shows `Prices refreshed <N> minutes/hours/days ago` when `pricesUpdatedAt` is set; the value updates after a fresh lazy refresh
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Search-while-typing on the detail page — there's nothing to search there
- Highlighting matched substrings in tile names
- Saved searches / search history
- A scheduled cron to refresh prices in the background (the lazy refresh + this caption replace the cron from the original roadmap)
- Bulk price refresh from the admin UI (reasonable future feature; not for v1)

## Notes

- The debounce lives entirely client-side; the server keeps treating `?search=` as the source of truth. If the user disables JS, the form-GET fallback still works.
- `router.replace` (not `push`) keeps the browser history clean — typing five characters shouldn't put five entries in back-history.
- Preserve other params when rewriting: read `useSearchParams()`, copy into a `URLSearchParams`, set/delete `search`, then `router.replace(`?${params}`)`.
- The relative-time formatter is intentionally tiny: `< 60 min → "N minutes"`, `< 24 h → "N hours"`, else `"N days"`. Don't pull in date-fns or dayjs for this.

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog` now accepts a filter (added in task 02)
- [`src/components/CatalogFilters.tsx`](../../src/components/CatalogFilters.tsx) — host for the new search input
- [`src/components/Catalog.tsx`](../../src/components/Catalog.tsx) — empty-state branching
- Next 16 docs on `useRouter` + `useSearchParams` from `next/navigation` (App Router)
- Task 01 — established `CardDetail.tsx` where the refresh caption lands
- Task 02 — established the filter parsing in `page.tsx` this task extends with `search`
