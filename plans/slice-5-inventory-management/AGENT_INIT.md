# Slice 5 — Inventory management

You're picking up the fifth slice. Goal: an authenticated admin can see every `inventory_cards` row (sold and unsold) at `/admin/inventory`, edit any row's mutable fields (condition, foil flags, notes, listed price), and delete a row.

This is plain-Jane CRUD over a single table. The hard part is making the list usable; the easy part is the mutations.

## Status

**🟡 Planned, ready to execute.** Open questions resolved, task files written. Execute in order; flip ROADMAP row 5 to ✅ after task 03 ships.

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
- **Reuse `(protected)` layout from slice 3.** The route lives at `src/app/admin/(protected)/inventory/...`. Don't re-check auth in actions beyond the `isAdmin()` guard each Server Action already runs.
- **Sold rows stay in the list.** Mark-sold UX is slice 6; this slice only edits the fields a row was created with. If you accidentally hide sold rows here, slice 6's UI will have nothing to toggle off.
- **Don't break the public catalog.** `getPublicCatalog()` already filters by `soldAt IS NULL`; verify after your changes that `/` still shows the right count.
- **Cascading deletes are off-limits.** Deleting an `inventory_cards` row is fine. Don't delete `cards` rows ever — they're the canonical catalog used by every other inventory row that references them.
- **Listed price is in cents.** `listedPriceCents` is `integer`; the form field should accept dollars and convert on submit. Don't store floats.
- **Don't touch slice 4's success UX.** `persistAction` still returns `{ saved }` and `CardPicker` still renders the Toast. We considered redirecting to `/admin/inventory` after save but kept slice 4 alone — slice 5's scope ends at `/admin/inventory/**`.

## Decisions made during planning

- **Dedicated `/inventory/[id]/edit` page** rather than inline edit. Per-row Server Action forms get verbose in a table, and the dedicated form composes more cleanly with `redirect()` back to the list.
- **Two-step `?confirmDelete=<id>` server pattern** for delete confirmation. Stays Server-Component-only; one click to arm the row, one click to commit. Avoids spinning up a `"use client"` island just for `window.confirm`.
- **Offset pagination, 50 rows/page.** Cursor is sturdier long-term but offset is fine until we cross several hundred rows. Trivial to swap later.
- **Sort by `createdAt desc` (newest first), no filters.** Revisit only if the list gets unwieldy during real use. Filters are speculative now.
- **Listed-price input is dollars (string).** The form field accepts `"12.34"` and the action parses to cents (round to nearest int). Empty string → null (clears the override).
- **Single CRUD module.** All admin-only query helpers (`listAllForAdmin`, `getById`, `update`, `remove`) go in `src/lib/inventory.ts` alongside the existing public helpers. No `src/lib/admin/` split; the auth boundary lives in the route handlers and Server Actions.

## Likely shape

```
src/app/admin/(protected)/inventory/
├── page.tsx                  # list view: paginated table of all inventory_cards
├── InventoryRow.tsx          # one <tr> + the two-step delete form
├── [id]/
│   └── edit/
│       └── page.tsx          # dedicated edit form
└── actions.ts                # updateInventoryCardAction, deleteInventoryCardAction

src/lib/inventory.ts          # add: listAllForAdmin(), getById(), update(), remove()
src/components/admin-nav-items.ts  # append { label: "Inventory", href: "/admin/inventory" }
```

UI rough cut: a table with photo thumbnail, card name, set/number, condition, foil chips, listed price (or "—"), sold chip if applicable, Edit link + Delete button per row. Below the table, prev/next pagination. Tailwind only; no DataTable library.

## Tasks

| #   | File                                       | One-line scope                                                                                                                                                                                       |
| --- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | [`01-list-view.md`](01-list-view.md)       | `listAllForAdmin()` + `getById()` in `src/lib/inventory.ts`; `/admin/inventory` page with paginated read-only table; "Inventory" admin nav link.                                                     |
| 02  | [`02-edit-row.md`](02-edit-row.md)         | `update()` in `src/lib/inventory.ts`; `/admin/inventory/[id]/edit` page + `updateInventoryCardAction`. Form covers condition, foil flags, notes, listed price (dollars).                              |
| 03  | [`03-delete-row.md`](03-delete-row.md)     | `remove()` in `src/lib/inventory.ts`; `deleteInventoryCardAction`; two-step `?confirmDelete=<id>` UI on the list page. Closes the slice; flip ROADMAP row 5 to ✅. |

Tasks are sequential — 02 depends on 01's list page + `getById`; 03 depends on 02's `actions.ts` file.

## Out of scope for this slice

- Marking a row sold / unsold (slice 6)
- Public catalog changes — read-only `/` already works
- Bulk operations (bulk delete, bulk mark-sold)
- Filter / sort controls beyond the default `createdAt desc`
- Inventory selection (single inventory only; slice 8 stretch)
- Photo replacement on an existing row (rare; revisit if a real need shows up)
- Redirecting the upload flow to `/admin/inventory` after save — slice 4 keeps its Toast

## Acceptance for the slice

When all three tasks are merged:

- `npm run typecheck && npm run lint && npm run test:run && npm run build` are clean
- Manual walk-through: visit `/admin/inventory` → see every row (sold + unsold) with thumbnails and per-row Edit + Delete → edit one row's condition + listed price → return to list and see the new values → click Delete on a row → see "Confirm delete" → click Confirm → row disappears
- Public catalog `/` still shows the correct unsold count for any card whose inventory you mutated
- `ROADMAP.md` row 5 flipped to ✅ with the merge commits

## Next step

Execute the task files in order, starting with [`01-list-view.md`](01-list-view.md).
