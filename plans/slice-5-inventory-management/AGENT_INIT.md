# Slice 5 — Inventory management

You're picking up the fifth slice. Goal: an authenticated admin can see every `inventory_cards` row (sold and unsold) at `/admin/inventory`, edit any row's mutable fields (condition, foil flags, notes, listed price), and delete a row.

This is plain-Jane CRUD over a single table. The hard part is making the list usable; the easy part is the mutations.

## Status

**🟡 Not yet planned in detail.** Task files don't exist yet. Plan first, then execute.

**Depends on:** Slice 3 (auth — routes live under `/admin/(protected)/`) and Slice 4 (so there's a real way to add inventory; the seed script alone is enough to exercise this slice but the full UX needs slice 4 in place).

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 5
2. [`plans/README.md`](../README.md) — task-file conventions
3. [`plans/slice-3-admin-auth/AGENT_INIT.md`](../slice-3-admin-auth/AGENT_INIT.md) — prototype for the format
4. [`plans/slice-4-photo-upload-identify/AGENT_INIT.md`](../slice-4-photo-upload-identify/AGENT_INIT.md) — context on what populates the inventory
5. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, App Router
6. [`src/lib/schema.ts`](../../src/lib/schema.ts) — full `inventoryCards` columns + the `CardCondition` enum
7. [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — current query layer; you'll add to it
8. [`docs/database/schema.md`](../../docs/database/schema.md) — tables, FKs, indexes, common query patterns

## Constraints

- **Server Actions for every mutation.** No client-side fetch / API routes for edits or deletes — `<form action={updateAction}>` everywhere.
- **Reuse `(protected)` layout from slice 3.** The route lives at `src/app/admin/(protected)/inventory/...`. Don't re-check auth in actions.
- **Sold rows stay in the list.** Mark-sold UX is slice 6; this slice only edits the fields a row was created with. If you accidentally hide sold rows here, slice 6's UI will have nothing to toggle off.
- **Don't break the public catalog.** `getPublicCatalog()` already filters by `soldAt IS NULL`; verify after your changes that `/` still shows the right count.
- **Cascading deletes are off-limits.** Deleting a `inventory_cards` row is fine. Don't delete `cards` rows ever — they're the canonical catalog used by every other inventory row that references them.
- **Listed price is in cents.** `listedPriceCents` is `integer`; the form field should accept dollars and convert on submit. Don't store floats.

## Likely shape

```
src/app/admin/(protected)/inventory/
├── page.tsx                  # list view: table or card-grid of all inventory_cards
├── [id]/
│   └── edit/
│       └── page.tsx          # single-row edit form (or do inline edit — your call)
└── actions.ts                # updateInventoryCardAction, deleteInventoryCardAction

src/lib/inventory.ts          # add: listAllForAdmin(), getById(), update(), remove()
```

UI rough cut: a paginated table with photo thumbnail, card name, set/number, condition, foil flags, listed price, sold state, edit + delete buttons per row. Tailwind only; no DataTable library.

## Open questions to resolve when planning

- **Inline edit vs dedicated `/inventory/[id]/edit` page.** Inline is faster to use but trickier to mark up cleanly with Server Actions on a per-row basis. A dedicated edit page is easier; default to that unless you have a good reason.
- **Filter / sort controls.** Probably overkill for the first cut — start with sort by `createdAt desc` and no filters. Revisit only if the list grows past ~50 rows during use.
- **Pagination strategy.** Cursor or offset? Offset is fine until you cross 500 rows; cursor is sturdier long-term. Pick offset for v1 unless you want the practice.
- **Delete confirmation.** Native `confirm()` (requires `"use client"`) vs a modal vs a two-step "click again to confirm" pattern. The two-step pattern stays Server-Component-only and is probably good enough for a single admin.
- **Bulk operations.** Bulk delete or bulk mark-sold? Out of scope for v1. Note this explicitly in your task files so it doesn't sneak in.
- **Schema additions.** None should be needed — every field this slice touches already exists. If you find one missing, plan a separate migration task that lands before the UI tasks.

## Next step

Write numbered task files following [`plans/README.md`](../README.md) conventions. Likely 2-4 tasks: list view, edit flow, delete flow, maybe a polish task. Execute in order and flip the ROADMAP row when done.

## Out of scope for this slice

- Marking a row sold / unsold (slice 6)
- Public catalog changes — read-only `/` already works
- Bulk operations
- Inventory selection (single inventory only; slice 8 stretch)
- Photo replacement on an existing row (rare; revisit if a real need shows up)
