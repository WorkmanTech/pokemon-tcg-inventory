# Slice 6 — Sales workflow

You're picking up the sixth slice. Goal: an authenticated admin can mark an `inventory_cards` row as sold (recording the sale price and timestamp), undo a sale, and browse a sold-history view with basic totals (revenue, count, period filters).

Sold rows automatically disappear from the public catalog — `getPublicCatalog()` already filters by `soldAt IS NULL`, so you get that for free.

## Status

**🟡 Not yet planned in detail.** Plan first, then execute.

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

## Open questions to resolve when planning

- **Date-range UI.** Quick presets ("this month", "last 30 days", "all time") vs a custom date picker. Presets stay Server-Component-only via search params; a picker probably needs `"use client"`. Default to presets only for v1.
- **Sale-price units.** Same dollars-vs-cents trap as slice 5 — collect dollars in the form, convert to cents before insert.
- **Profit / margin tracking.** Out of scope unless you also track acquisition cost (we don't — there's no `acquired_price_cents` column). Don't pretend to compute profit; just show revenue.
- **Sold rows in the management list.** Slice 5 keeps them visible. This slice probably wants a "hide sold" toggle on `/admin/inventory` — decide whether that belongs here or as a small polish task on top of slice 5.
- **Re-listing after unmark.** Unmarking should clear `soldAt` + `soldPriceCents` and put the row back in the public catalog automatically (verify with a manual test).
- **Migration?** No new columns needed — `soldAt` + `soldPriceCents` exist. Skip the migration step unless you find a reason.

## Next step

Plan numbered tasks via [`plans/README.md`](../README.md) conventions. Likely 2-3 tasks: mark-sold flow, sales history page, optional polish (hide-sold toggle on inventory list).

## Out of scope for this slice

- Buyer info / contact tracking (this is a personal inventory app, not a Shopify backend)
- Payment processing — sales are recorded manually after the fact
- Tax / fees / shipping breakdown
- Profit calculation (no acquisition-cost column)
- Per-platform tracking (eBay vs in-person) — single column for sale price, no platform tag
