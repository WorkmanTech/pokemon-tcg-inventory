# Slice 8 — Multi-inventory _(stretch)_

You're picking up the eighth slice. Goal: an admin can create, switch between, and archive multiple `inventories` rows — useful for separating personal-collection vs for-sale vs traded-away buckets.

The schema already supports this — `inventory_cards.inventoryId` is a real FK to `inventories.id`, and the public catalog query joins both. This slice is purely a UI / UX expansion.

## Status

**❓ Stretch — do not start unless there's a concrete second-bucket use case.** A single inventory is fine forever for many users. If the user hasn't asked for it, ask before planning.

**Depends on:** All earlier slices (3-7). Multi-inventory adds a "selected inventory" axis to nearly every admin screen.

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 8 + the "stretch" caveat
2. [`plans/README.md`](../README.md) — task-file conventions
3. [`plans/slice-5-inventory-management/AGENT_INIT.md`](../slice-5-inventory-management/AGENT_INIT.md) — single-inventory UX that this slice generalizes
4. [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventories` and `inventory_cards.inventoryId`
5. [`scripts/seed.ts`](../../scripts/seed.ts) — currently creates one inventory; document how multi changes this
6. [`docs/database/schema.md`](../../docs/database/schema.md) — FK relationships

## Constraints

- **Don't change the public catalog semantics.** `getPublicCatalog()` aggregates across all unsold rows regardless of inventory. Public viewers don't know inventories exist.
- **The selected inventory is per-session, not per-user.** Single-admin app; a cookie or a URL search param is enough. Don't add a "user preference" table.
- **No cascading deletes on `inventories`.** The current schema cascades `inventory_cards` on inventory delete (see `onDelete: "cascade"` in `schema.ts`). For archive, prefer a soft-delete flag — adding an `archivedAt` column may be needed. Plan a migration.
- **Existing rows have a single inventory.** Whatever you do, the migration / backfill must not orphan existing `inventory_cards` rows. The seed script's inventory becomes "Default" and everything stays attached.

## Likely shape

Final shape depends on the actual second use case, so this is speculative.

```
src/app/admin/(protected)/inventories/
├── page.tsx                  # list of inventories with row counts, archive toggle
├── new/
│   └── page.tsx              # create form
└── [id]/
    └── page.tsx              # rename / archive controls

src/app/admin/(protected)/layout.tsx
                              # add inventory switcher in the header — sets a cookie / search param

src/lib/inventory.ts          # add: listInventories(), createInventory(), archiveInventory(), getSelectedId()

drizzle/migrations/...        # add archived_at to inventories (or similar)
```

## Open questions to resolve when planning

- **Concrete use case.** What second bucket is the user actually maintaining? "For sale" vs "personal collection" is the obvious split, but maybe "to grade" or "duplicates" is closer to their workflow. The use case drives UX choices.
- **Where the selected-inventory lives.** Cookie (persists across tabs, requires server reads) vs URL search param (shareable, simpler) vs Next 16 `cookies()` for a session-scoped pref. Default to a cookie.
- **Migration vs no migration.** If you need `archivedAt`, plan a separate migration task that lands first. Verify the worktree-shared-dev-branch policy in [`docs/database/migrations.md`](../../docs/database/migrations.md) before generating.
- **Cross-inventory operations.** Move a card from one inventory to another? Bulk-move? Probably out of scope for v1; document the omission.
- **Public catalog aggregation.** Does the public catalog stay all-inventory? Or does archiving an inventory effectively hide its rows from `/`? Default: archiving hides from public (treat archived rows like sold for display purposes), but spell this out explicitly.

## Next step

**First: confirm with the user that the second-bucket use case exists.** If yes, plan tasks via [`plans/README.md`](../README.md) conventions. If no, leave this directory as documentation of the intent and don't write task files.

## Out of scope for this slice

- Multi-user (different admins per inventory) — single password, single admin
- Sharing inventories publicly under different URLs (interesting but not on the radar)
- Inventory-level pricing rules / discounts
- Bulk move between inventories (consider only if a real need shows up)
