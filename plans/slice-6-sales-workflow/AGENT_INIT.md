# Slice 6 — Sales workflow

You're picking up the sixth slice. Goal: an authenticated admin can mark an `inventory_cards` row as sold (recording the sale price and timestamp), undo a sale, and browse a sold-history view with basic totals (revenue, count, period filters).

Sold rows automatically disappear from the public catalog — `getPublicCatalog()` already filters by `soldAt IS NULL`, so you get that for free.

## Status

**🟡 Planned, ready to execute.** Open questions resolved, task files written. Execute in order; flip ROADMAP row 6 to ✅ after task 03 ships.

**Depends on:** Slice 5 (inventory management UI). Sales actions live on top of the list view from slice 5; without that, you'd be reinventing a row picker.

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 6
2. [`plans/README.md`](../README.md) — task-file conventions
3. [`plans/slice-5-inventory-management/AGENT_INIT.md`](../slice-5-inventory-management/AGENT_INIT.md) — the list/edit surface you'll extend
4. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, App Router
5. [`src/lib/schema.ts`](../../src/lib/schema.ts) — `soldAt`, `soldPriceCents` columns + the `inventory_cards_available_idx` index on `(inventoryId, soldAt)`
6. [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog()` already filters sold rows; add sold-specific queries here
7. [`src/lib/pricing.ts`](../../src/lib/pricing.ts) — `suggestedPrice()` for default sale-price prefill
8. [`docs/database/schema.md`](../../docs/database/schema.md) — full schema reference

## Constraints

- **Server Actions for mark-sold / unmark.** Two-step UI (confirm sale price → submit). Tiny `<form>`s, no `"use client"`.
- **`soldAt` and `soldPriceCents` are tied.** When `soldAt` is non-null, `soldPriceCents` must also be set. When unmarking, clear both in the same statement.
- **Default the sale price.** When the admin clicks "mark sold," prefill the form with `listedPriceCents` if present, otherwise the `suggestedPrice()` for the card. Save them keystrokes.
- **Totals are computed in SQL.** `sum(sold_price_cents)` + `count(*)` filtered by date range — don't pull every row into Node to add them up.
- **Times are UTC in the DB.** All timestamps are `withTimezone: true`. Display in the user's local time on the client; store / query in UTC.
- **No deleting sold rows.** They're historical record. The delete action from slice 5 either skips sold rows or warns loudly.

## Likely shape

```
src/app/admin/(protected)/inventory/
├── [id]/
│   ├── sell/
│   │   └── page.tsx          # form to confirm sale price, then submit
│   └── unsell/               # probably just a Server Action — no page needed
└── actions.ts                # markSoldAction, unmarkSoldAction (additions)

src/app/admin/(protected)/sales/
├── page.tsx                  # history view: list of sold rows, totals header, date filter

src/lib/inventory.ts          # add: getSoldHistory(filter), getSalesTotals(filter)
```

UI rough cut for `/admin/sales`: header with total revenue + count for the selected period, then a sortable list of sold rows (card name + sold date + sold price + the difference vs the listed price if both are present).

## Decisions made during planning

- **Date-range UI: presets only for v1.** Four presets — `this-month` (default), `last-30d`, `this-year`, `all` — driven by `?period=<preset>`. Stays Server-Component-only. Custom `?from=`/`?to=` ranges and a client date picker are a future task.
- **Sale-price default cascade.** Form pre-fills with `listedPriceCents` if set; else `suggestedPrice(card)` when source is `tcgplayer` (USD); else empty. Cardmarket EUR suggestions are ignored as defaults — converting EUR→USD without a rate is worse than no prefill.
- **Dollars-in / cents-out, shared parser.** Extract `parseDollarsToCents(raw, { required })` from the existing `parseListedPrice` and reuse for both the listed-price (optional, blank = clear) and sold-price (required) inputs.
- **Profit / margin: out of scope.** No `acquired_price_cents` column; surfacing fake profit would be a foot-gun. Sales page shows revenue + count, nothing more.
- **Unmark is a single-click action, no confirm.** Unmarking is reversible (re-sell at any time). Lives on the edit page in a "Sale" Card, and on the list row as a small `<form>` button replacing Delete on sold rows.
- **Delete-sold guard: refuse + hide.** Server action loads the row and rejects when `soldAt != null` (redirects with `?error=sold-delete`). UI hides the Delete button on sold rows. Defense-in-depth — both layers enforce.
- **`?hideSold=1` toggle ships in this slice.** Without it, the management list drowns in sold rows once mark-sold exists. Lives in the inventory page header; toggling resets to page 1.
- **No migration.** `soldAt` + `soldPriceCents` already exist; the `(inventoryId, soldAt)` index covers the queries this slice introduces.
- **Local-time rendering via a tiny client component.** `src/components/LocalDateTime.tsx` renders sale timestamps in the browser's locale post-hydration, falling back to UTC during SSR. Storage stays UTC.

## Likely shape

```
src/app/admin/(protected)/inventory/
├── [id]/
│   └── sell/
│       └── page.tsx          # sale-price form (task 01)
├── actions.ts                # add markSoldAction, unmarkSoldAction (task 01)
├── page.tsx                  # add ?hideSold=1 toggle + ?error=sold-delete alert (task 03)
├── InventoryRow.tsx          # Sell / Unmark affordances; sold rows hide Delete (tasks 01 + 03)
└── [id]/edit/page.tsx        # Sale Card + Unmark button on sold rows (task 01)

src/app/admin/(protected)/sales/
└── page.tsx                  # /admin/sales — totals, preset filter, sold-row list (task 02)

src/lib/inventory.ts          # add: markSold, unmarkSold, getSoldHistory, getSalesTotals; extend listAllForAdmin with hideSold
src/components/LocalDateTime.tsx  # client component for locale-aware sale timestamps (task 02)
src/components/admin-nav-items.ts # append { label: "Sales", href: "/admin/sales" } (task 02)
```

## Tasks

| #   | File                                                 | One-line scope                                                                                                                                                                                                                                                                                                |
| --- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | [`01-mark-sold.md`](01-mark-sold.md)                 | `markSold` + `unmarkSold` in `src/lib/inventory.ts`; `/admin/inventory/[id]/sell` page + `markSoldAction`; row-level Sell link + Unmark form; edit page's Sale Card with Unmark button.                                                                                                                       |
| 02  | [`02-sales-history.md`](02-sales-history.md)         | `getSoldHistory` + `getSalesTotals` in `src/lib/inventory.ts`; `/admin/sales` page with preset filter + SQL-aggregated totals + sold-row list; `<LocalDateTime>` client component; "Sales" admin nav link.                                                                                                                                                                               |
| 03  | [`03-polish.md`](03-polish.md)                       | `?hideSold=1` toggle on `/admin/inventory` (extends `listAllForAdmin`); server-side delete-sold guard in `deleteInventoryCardAction` + page-level Alert. Closes the slice; flip ROADMAP row 6 to ✅.                                                                                                          |

Tasks are sequential — 02 depends on 01's `soldPriceCents` invariant (every sold row has a price); 03 depends on 01's row-level Delete→Unmark swap and 02's `/admin/sales` providing the navigation story for the hidden sold rows.

## Acceptance for the slice

When all three tasks are merged:

- `npm run typecheck && npm run lint && npm run test:run && npm run build` are clean
- Manual walk-through: visit `/admin/inventory` → click Sell on an unsold row → confirm sale price → return to list and see the Sold chip + Unmark button → click Unmark → row returns to available → visit `/admin/sales` → see the sale in this-month totals → toggle to `last-30d` and back → toggle "Hide sold" on the inventory list → confirm sold rows disappear → manually craft `?confirmDelete=<sold-id>` → confirm no Delete affordance and crafted POSTs are refused
- Public catalog `/` reflects every mark-sold and every unmark (sold copies disappear; unmarked copies reappear within the 60s revalidate window)
- `ROADMAP.md` row 6 flipped to ✅ with the merge commits

## Next step

Execute the task files in order, starting with [`01-mark-sold.md`](01-mark-sold.md).

## Out of scope for this slice

- Buyer info / contact tracking (this is a personal inventory app, not a Shopify backend)
- Payment processing — sales are recorded manually after the fact
- Tax / fees / shipping breakdown
- Profit calculation (no acquisition-cost column)
- Per-platform tracking (eBay vs in-person) — single column for sale price, no platform tag
