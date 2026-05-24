# Task 02 — Sales history page

Stand up `/admin/sales` as the historical view of sold copies, with a period filter (presets only — no client date picker), an aggregated revenue + count header, and a chronological list of sold rows. After this PR, the admin can answer "what did I sell this month, and for how much?" without writing SQL.

Depends on task 01's `markSold` writing both `soldAt` and `soldPriceCents` in lockstep — every sold row has a non-null `soldPriceCents` by convention, and the sum query treats it as `number` accordingly.

## Decisions

- **Period presets only, no custom date picker.** AGENT_INIT calls this out as the v1 default. The picker would force a `"use client"` island; presets stay Server-Component-only via `?period=<preset>`. Four presets: `this-month` (default), `last-30d`, `this-year`, `all`. Future task can add `custom` with `?from=`/`?to=` if the need shows up.
- **`from` / `to` resolved in Node, queried as a Postgres range.** `getSoldHistory({ preset })` converts the preset to a `{ from: Date | null; to: Date | null }` pair and adds `gte(soldAt, from)` / `lt(soldAt, to)` clauses when bounded. `all` skips bounds (just `isNotNull(soldAt)`). Dates are constructed in UTC (`new Date(Date.UTC(...))`) — sales pulled into the same calendar bucket regardless of the server's locale.
- **Totals computed in SQL.** Per AGENT_INIT: `getSalesTotals({ preset })` returns `{ revenueCents: number; count: number }` via a single `select({ revenue: sum(soldPriceCents), count: count() })` filtered by the same range. Drizzle's `sum()` returns the Postgres numeric as a `string | null`; coerce with `Number(row.revenue ?? 0)`. `count()` is already typed `number`.
- **No pagination for v1.** Personal inventory app; sold count grows slowly. Cap the rendered list at 200 rows with a "Showing the most recent 200 sales" footnote when more exist (computed by comparing `rows.length` to the `count` from totals). Pagination is a follow-up if the cap ever actually fires.
- **`getSoldHistory` returns the same `{ row, card }` shape as `listAllForAdmin`.** Reuses the inner-join pattern, ordered `desc(soldAt)`. A new export type isn't necessary — the existing `AdminInventoryRow` is the right shape; just add an alias `SoldHistoryRow = AdminInventoryRow` if the call sites read clearer with the rename. Skip the alias if it doesn't.
- **Local-time rendering via a tiny client component.** Sales are timestamps the admin reads — UTC + a `" UTC"` suffix is too disrespectful here. Add `src/components/LocalDateTime.tsx` (`"use client"`, ~12 lines) that takes an ISO string and renders via `Intl.DateTimeFormat(undefined, ...)` on hydration. SSR fallback is the same string formatted with `timeZone: "UTC"` so the markup matches on first paint; React swaps it after hydration. Drop a `suppressHydrationWarning` on the `<time>` to silence the inevitable mismatch warning.
- **Filter UI as a row of `<Link>`-styled toggle buttons.** No `"use client"` — pure navigation. Active preset reads `aria-current="page"` and `variant="primary"`; the rest are `variant="ghost"`. Lives inline below the page header. Buttons share a `flex flex-wrap gap-2` row so mobile gets a clean wrap.
- **Card-list layout reusing `InventoryRow` patterns.** Same Card-row shape as `/admin/inventory` but read-only: thumbnail, name, set/number, condition chip, foil chips, sold date (right column), sold price (right column), diff vs listed (`+$2.34` green / `-$1.00` red) when both prices exist. Don't render the Sold chip (it's redundant on the sales page). No Edit / Delete / Unmark on the row — the edit page handles corrections and is one click away from `/admin/inventory`.
- **Empty state per preset.** "No sales this month yet" / "No sales in the last 30 days yet" / "No sales this year yet" / "No sales recorded yet" — copy varies per preset so the empty state reads as a coherent answer to the implicit question. Each links to `/admin/inventory` ("Mark one sold to get started" when `all`).

## Files to add

| Path                                       | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/admin/(protected)/sales/page.tsx` | Async Server Component. `searchParams: Promise<{ period?: string }>`. Validates `period` against the preset list (default `this-month` on invalid/missing). Calls `getSoldHistory({ preset })` and `getSalesTotals({ preset })` in parallel via `Promise.all`. Renders header ("Sales") + totals strip ("$1,234.56 across 9 sales this month") + preset filter row + Card-row list (or empty state). Caps list at 200 rows; renders a muted "Showing the most recent 200 of N sales" line when capped. |
| `src/components/LocalDateTime.tsx`         | `"use client"` component. Props: `{ iso: string; format?: "date" \| "datetime" }`. Default `datetime`. Renders `<time dateTime={iso} suppressHydrationWarning>{formatted}</time>` where `formatted` uses `Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })` (or `dateStyle: "medium"` only when `format === "date"`). On the server, falls back to formatting with `timeZone: "UTC"` so the SSR markup is deterministic.                                                    |

## Files to change

| Path                                                     | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`                                   | Export `type SalesPeriod = "this-month" \| "last-30d" \| "this-year" \| "all"`. Add `getSoldHistory({ preset, limit }: { preset: SalesPeriod; limit?: number }): Promise<AdminInventoryRow[]>` — `innerJoin(cards)`, where clause = `isNotNull(soldAt)` plus optional `gte/lt` from `resolveSalesRange(preset)`, `orderBy(desc(soldAt))`, `limit(limit ?? 200)`. Add `getSalesTotals({ preset }: { preset: SalesPeriod }): Promise<{ revenueCents: number; count: number }>` — single aggregate select; `revenueCents = Number(row.revenue ?? 0)`, `count = Number(row.count ?? 0)`. Add a private `resolveSalesRange(preset)` helper returning `{ from: Date \| null; to: Date \| null }` in UTC. |
| `src/components/admin-nav-items.ts`                      | Append `{ label: "Sales", href: "/admin/sales" }` to `ADMIN_NAV_ITEMS`. `isAdminNavActive` already handles deeper-section matching. `AdminNav` + `MobileNav` pick it up automatically.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/app/admin/(protected)/inventory/[id]/edit/page.tsx` | Swap the task-01 server-rendered "Sale" Card date for the new `<LocalDateTime iso={row.soldAt.toISOString()} />`. Drop the `" UTC"` suffix in favor of locale-aware rendering.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Acceptance

- `/admin/sales` (no params) → renders with `this-month` selected; header "Sales"; totals strip ("$X.XX across N sales this month" — singular "1 sale" when N=1); preset filter row with `This month` highlighted; list of sold rows ordered newest-first, each showing thumbnail + name + set/number + condition chip + foil chips + sold date (local time via `<LocalDateTime>`) + sold price (USD, tabular-nums) + price diff vs listed
- `/admin/sales?period=last-30d` → `from = now - 30 days`, totals + list reflect that window
- `/admin/sales?period=this-year` → `from = Jan 1 UTC of current year`, totals + list reflect that window
- `/admin/sales?period=all` → no time bounds; totals reflect every sold row
- `/admin/sales?period=garbage` → falls back to `this-month` (no error)
- Clicking another preset link updates the URL and re-renders server-side with the new bounds
- Totals: revenue formatted as `$1,234.56` (always 2dp), count as `N sales` / `1 sale` / `0 sales`
- Price diff: when both `listedPriceCents` and `soldPriceCents` exist, render `+$2.34` (`text-success`) or `-$1.00` (`text-danger`) or `= $X.XX` when equal; omit entirely if `listedPriceCents` is null
- Empty state: when count is 0, render a centered HeroUI EmptyState with preset-aware copy ("No sales this month yet" / "No sales in the last 30 days yet" / "No sales this year yet" / "No sales recorded yet") and a primary link to `/admin/inventory`
- Cap behavior: with > 200 sold rows in the selected period, render only the first 200 and a muted "Showing the most recent 200 of <count> sales" line below the list (count comes from `getSalesTotals`)
- "Sales" link appears in the admin nav (desktop + mobile drawer) and marks active when on `/admin/sales`
- Local-time rendering: `<LocalDateTime>` renders the SSR'd UTC value first, then swaps to the browser's local format after hydration with no layout shift
- Public catalog `/` unaffected — read-only view
- Light + dark mode pass; semantic tokens; no `dark:` color overrides
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Custom date picker / `?from=`/`?to=` ranges (deferred; presets cover v1)
- Per-platform breakdown (eBay vs in-person) — AGENT_INIT explicit non-goal
- Profit / margin calculation — no `acquired_price_cents` column
- Tax / fees / shipping breakdown
- Pagination on the sold list (cap at 200; revisit if it fires)
- CSV / JSON export
- Charts or trend graphs
- Test coverage for `<LocalDateTime>` — it's thin and JSDOM's `Intl` is sufficient for a manual smoke test
- Editing a sold row's `soldAt` or `soldPriceCents` from this page — corrections via the edit page (Unmark + re-sell) from task 01

## Notes

- `resolveSalesRange(preset)` returns `from` (inclusive) and `to` (exclusive). For `this-month`: `from = new Date(Date.UTC(y, m, 1))`, `to = new Date(Date.UTC(y, m+1, 1))`. For `last-30d`: `from = new Date(now - 30 * 24h)`, `to = null`. For `this-year`: `from = new Date(Date.UTC(y, 0, 1))`, `to = new Date(Date.UTC(y+1, 0, 1))`. For `all`: both null.
- Build the where clause with `and(isNotNull(soldAt), gte(soldAt, from), lt(soldAt, to))` — `gte`/`lt` are skipped when null. Keep the SQL builder uniform: helper returns the array of clauses, page composes with `and(...)`.
- `Number(sum_result)` on a Postgres numeric of total cents: at the scale of personal sales (< $1M lifetime), the IEEE 754 conversion is exact. Don't worry about precision in JS for v1.
- `sum()` from `drizzle-orm/pg-core` returns the `numeric` type; type-wise Drizzle types it `string`. Apply `as unknown as string | null` if TS complains, but typically Drizzle's `sum()` is already typed. Coerce to `Number(...)` for math + format.
- `Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })` formats the totals; reuse the existing `priceFormatter` from `InventoryRow.tsx` (or instantiate a new module-local one in the page — formatters are cheap).
- The preset filter row is `<nav aria-label="Period filter">` containing four `<Link>`s. Each link's `href` is `/admin/sales?period=<preset>` (drop the param for the default `this-month` — clean URL when on the default).
- The diff display: `cents - listed` → format with sign. `Intl.NumberFormat("en-US", { style: "currency", currency: "USD", signDisplay: "exceptZero" })` is the cleanest path. Wrap in a `Chip` with `color="success"` / `color="danger"` / `color="default"` and `variant="soft"`.
- `<LocalDateTime>`: the SSR-vs-CSR mismatch is intentional. Wrap the formatted text in a `<time dateTime={iso} suppressHydrationWarning>` so React doesn't warn. Initialize state with the UTC-formatted string; in `useEffect`, replace state with the locale-formatted string. The empty deps array means it runs once per mount, post-hydration. Don't try to detect SSR via `typeof window` and condition the format — React will still warn.
- Don't `revalidatePath('/admin/sales')` from `markSoldAction` in task 01 — it'd reach across slices unnecessarily. The Server Action `redirect` after mark-sold goes to `/admin/inventory`; navigating from there to `/admin/sales` fetches fresh data.
- The list cap (200) is also a soft DOS guard — a runaway delete loop on the dev DB shouldn't render 10k Cards.

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — extend; `listAllForAdmin` is the closest pattern
- [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventoryCards` columns; `(inventoryId, soldAt)` index used by these queries
- [`docs/database/schema.md`](../../docs/database/schema.md) → "Marking a card sold" — confirms `sold_price_cents` non-null when `sold_at` set; "Indexes" section names the index this query benefits from
- [`src/app/admin/(protected)/inventory/page.tsx`](<../../src/app/admin/(protected)/inventory/page.tsx>) — list page layout reference (header, list, empty state, summary line)
- [`src/app/admin/(protected)/inventory/InventoryRow.tsx`](<../../src/app/admin/(protected)/inventory/InventoryRow.tsx>) — Card-row composition reference
- [`src/components/admin-nav-items.ts`](../../src/components/admin-nav-items.ts) — nav source of truth
- [`DESIGN.md`](../../DESIGN.md) — semantic tokens, Card/Chip/Button composition
- HeroUI v3 components under `node_modules/@heroui/react/dist/components/` — `card`, `chip`, `button`, `empty-state`
