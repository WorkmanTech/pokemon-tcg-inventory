# Task 01 — Inventory list view

Stand up `/admin/inventory` as a read-only paginated list of every `inventory_cards` row (sold + unsold). No mutations yet — this PR proves the listing query and lays the page structure that tasks 02 and 03 will mutate against.

After this PR: the admin nav has an "Inventory" link, that link lands on a mobile-first list sorted newest-first showing photo, card identity, condition, foil chips, listed price, and sold state, with per-row "Edit" and "Delete" affordances. Edit and Delete don't act yet — tasks 02 and 03 wire them up — but they render with the right destinations.

## Decisions

- **Card-list layout, not a `<table>`.** Per `DESIGN.md`'s mobile-first contract, a `<table>` collapses badly under 640px. Render one HeroUI `Card` per inventory row, stacked vertically at every width: thumbnail on the left, identity + chips in the middle, action buttons on the right. The same layout reads cleanly on a phone (thumb tap targets the right size) and on desktop (Card width caps via the page shell). Hover-lift on the row matches `CardTile`.
- **Two helpers, one module.** Add `listAllForAdmin({ limit, offset })` returning `{ rows, total }` and `getById(id)` returning a single joined row, both in `src/lib/inventory.ts`. Same `innerJoin(cards, ...)` shape as `getPublicCatalog` but without the `isNull(soldAt)` filter and without aggregation — admin needs one entry per copy, not one per card.
- **`{ row, card }` shape.** Each returned entry is `{ row: InventoryCard; card: Card }` so the page has thumbnail, name, set, number without a second query. Mirrors `CardTile`'s prop shape.
- **Offset pagination, 50/page.** `?page=N` (1-indexed) drives `offset = (page - 1) * 50`. Render with HeroUI's `Pagination` primitive composed with `next/link` for Prev/Next + a `Pagination.Summary` ("Showing 1–50 of 132"). Skip numbered page buttons for v1 — Prev/Next + summary is enough until the inventory gets large enough to warrant jumping.
- **`InventoryRow.tsx` is a Server Component.** No interactivity here. It composes the Card; tasks 02 + 03 hand it its `<form>` and `armed` props.
- **"Inventory" nav link.** Append to `ADMIN_NAV_ITEMS`; `isAdminNavActive` already handles `/admin/inventory/...` deeper-section matching, and `MobileNav` picks it up via the same source.
- **HeroUI primitives only.** `Card`, `Chip`, `Button`, `Pagination`, `EmptyState`. Use semantic tokens (`bg-surface`, `text-muted`, `border-separator`, `bg-danger-soft`, `text-success`) per `DESIGN.md`. No raw `zinc`/`gray`/`red`.

## Files to add

| Path                                                   | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/inventory/page.tsx`         | Async Server Component. `searchParams: Promise<{ page?: string }>`. Calls `listAllForAdmin({ limit: 50, offset })`. Renders a section header ("Inventory" + a muted count subtitle), a `<ul>` of `<InventoryRow>` items inside a `Card variant="default"` container (or as standalone Cards stacked with `gap-3`), a HeroUI `Pagination` block at the bottom, and a HeroUI `EmptyState` when `total === 0` linking to `/admin/upload`.                                                                                                                                                                                                               |
| `src/app/admin/(protected)/inventory/InventoryRow.tsx` | Server Component. Props: `{ row: InventoryCard; card: Card; basePage: number }`. Renders a single `Card` row: thumbnail (`next/image`, `aspect-[5/7] w-16 sm:w-20` against `bg-surface-secondary`), name (`text-foreground text-sm sm:text-base font-semibold`), set + number (`text-muted text-xs`), chip cluster (condition + foil + reverse-holo + sold), listed-price column (right-aligned, tabular-nums), and action column (Edit `<Link>` + Delete `<Link>` as small HeroUI `Button`s; Edit `variant="secondary"`, Delete `variant="ghost"` with `text-danger`). Hover: `hover:-translate-y-0.5 hover:shadow-md transition-all duration-200`. |

## Files to change

| Path                                | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`              | Add `listAllForAdmin({ limit, offset }: { limit: number; offset: number }): Promise<{ rows: AdminInventoryRow[]; total: number }>` and `getById(id: string): Promise<AdminInventoryRow \| null>`. Export `type AdminInventoryRow = { row: InventoryCard; card: Card }`. Use `innerJoin(cards, eq(inventoryCards.cardId, cards.id))`; order by `desc(inventoryCards.createdAt)`. Run the slice query and the total `count()` either in parallel via `Promise.all` or as two sequential calls — the table is small, either is fine. |
| `src/components/admin-nav-items.ts` | Append `{ label: "Inventory", href: "/admin/inventory" }` to `ADMIN_NAV_ITEMS`. `AdminNav` + `MobileNav` pick it up automatically.                                                                                                                                                                                                                                                                                                                                                                                                |

## Acceptance

- Visit `/admin/inventory` logged out → bounced to `/admin/login`
- Logged in with seed data: the list renders one Card per `inventory_cards` row, newest first, every breakpoint laid out cleanly (mobile = single column; desktop = same column, denser margins)
- Each Card has: thumbnail (the `inventory_cards.photoUrl`), card name, `setName · #number`, condition Chip, foil + reverse-holo Chips when set, listed price (USD with `tabular-nums`, "—" when null), sold Chip when `soldAt != null`, Edit + Delete action buttons
- `?page=2` paginates correctly: 75 seed rows → page 1 shows 1–50, page 2 shows 51–75; `Pagination.Summary` reads "Showing 51–75 of 75"; Prev/Next links disable visually on the endpoints
- Empty state ("No inventory yet — upload some cards to get started") renders via HeroUI `EmptyState` with a primary `Button` linking to `/admin/upload`
- "Inventory" appears in the admin nav (desktop) and admin drawer (mobile), marking active when the URL is `/admin/inventory` or `/admin/inventory/...`
- Public catalog at `/` still renders correctly (no regression from the lib change)
- Light + dark mode both look right — chips and the thumbnail well flip via semantic tokens, not via `dark:` overrides
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- No new client components introduced

## Out of scope

- Edit form behavior (task 02)
- Delete confirmation behavior (task 03)
- Filtering / search / sort controls beyond `createdAt desc`
- Bulk selection
- Per-row inline edit
- Showing `notes` in the list — only in the edit form. Long notes would force the row to grow.
- Numbered page buttons in `Pagination` — only Prev/Next + summary for v1

## Notes

- Thumbnails come from `inventory_cards.photoUrl` (Vercel Blob), not the catalog `image_small`. `*.public.blob.vercel-storage.com` is already in `next.config.ts` per slice 4.
- Chip styling: condition uses `variant="soft"` with `color` derived from condition severity (`success` for `NM`/`LP`, `warning` for `MP`, `danger` for `HP`/`DMG`) — gives a quick visual on the row. Foil uses `color="accent" variant="soft"`. Reverse holo uses `color="default" variant="soft"`. Sold uses `color="default" variant="primary"` so it reads as the most assertive chip on the row (it's the most important state).
- Listed-price format: `new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100)`. Don't reach for `formatPrice` from `pricing.ts` — that expects a `SuggestedPrice` object from the JSONB.
- The Delete link's href is `/admin/inventory?confirmDelete=<id>&page=<basePage>` so task 03 can preserve pagination through the confirm step. Compute the href in `InventoryRow` from props; don't read `searchParams` inside the row component.
- Use `next/link` for Edit and Delete, not raw `<a>`. Style with HeroUI `Button` props or compose a `Button` with `as={Link}` — either is fine.
- The whole row Card should _not_ be a `<Link>` (unlike `CardTile`) — having two click targets (Edit + Delete) inside a Card makes the whole-card click confusing.
- The `Pagination` primitive (in `node_modules/@heroui/react/dist/components/pagination/`) is a compound: `Pagination`, `Pagination.Summary`, `Pagination.Content`, `Pagination.Item`, `Pagination.Previous`, `Pagination.Next`, `Pagination.Link`. Compose Prev/Next as items wrapping `next/link`. Hide Prev on `page === 1` and Next on the last page — pass `aria-disabled` and `tabIndex={-1}` rather than removing the element, so layout doesn't shift.
- Hover lift is `hover:-translate-y-0.5 hover:shadow-md transition-all duration-200` — match the `CardTile` interaction model from `DESIGN.md`.

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getPublicCatalog` is the closest existing query; mirror its `innerJoin` shape
- [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventoryCards` columns, `Card` / `InventoryCard` types
- [`src/components/CardTile.tsx`](../../src/components/CardTile.tsx) — Card / Chip composition + hover-lift reference
- [`src/components/admin-nav-items.ts`](../../src/components/admin-nav-items.ts) — nav source of truth
- [`DESIGN.md`](../../DESIGN.md) — semantic tokens, mobile-first patterns, do/don't
- HeroUI v3 components under `node_modules/@heroui/react/dist/components/` — `pagination`, `empty-state`, `card`, `chip`, `button`
