# Task 01 — Mark sold + unmark

Wire the mark-sold / unmark-sold mutations onto the inventory list and edit surfaces from slice 5. After this PR, an admin can click "Sell" on an unsold row, land on a sale-price form pre-filled with a sensible default, submit it, and see the row go from available → sold. Sold rows expose a single-click "Unmark sold" affordance on the edit page that clears both `soldAt` and `soldPriceCents`, putting the copy back in the public catalog.

This is the meat of the slice. Tasks 02 and 03 build on the queries and DB invariants that land here.

## Decisions

- **Dedicated `/inventory/[id]/sell` page**, mirroring the `[id]/edit` pattern from slice 5. One field (sale price in dollars) plus a confirm button — but giving it its own route lets the page show a read-only context Card (thumbnail, name, set/number, listed-price suggestion) so the admin isn't typing blind. Cleaner with Server Actions than an inline form on the list row.
- **Single-click unmark, no confirm.** Unmarking is reversible (re-sell at any time), so the foot-gun risk is low. The Unmark action lives on the edit page in a "Sale" Card, rendered only when `row.soldAt != null`. No `?confirmUnsell=<id>` arming pattern. List row also surfaces a small "Unmark" form button alongside the Sold chip so common case is one click.
- **`soldAt` + `soldPriceCents` are tied.** Both helpers write/clear both columns in a single `db.update(...).set(...)` so the convention from `docs/database/schema.md` ("`sold_price_cents` non-null when `sold_at` set") is never violated transiently. Bump `updatedAt` in the same statement.
- **Sale-price default cascade.** Form `defaultValue` is `listedPriceCents / 100` (formatted to 2dp) when set; otherwise `suggestedPrice(card)` in USD (`amount.toFixed(2)`) when source is `tcgplayer`; otherwise empty. Cardmarket EUR suggestions are ignored as defaults — converting EUR→USD without a rate is worse than no prefill. The page renders the suggested-price label either way ("TCGPlayer suggests $12.34") so the admin can copy it if they want.
- **Reuse the dollars→cents parser.** Extract `parseListedPrice` from `actions.ts` into a top-level `parseDollarsToCents` helper (still in `actions.ts`, still module-private) and use it for both `listedPrice` and `soldPrice`. Same regex, same `Math.round(dollars * 100)`. Empty input on the sell form is _invalid_ (sold rows must have a price); empty on edit is still allowed (cleared override).
- **Row affordances.** On the unsold row's action cluster (today: `Edit` + `Delete`), insert `Sell` as a `<Link>` between them — `variant="primary"` (the primary admin action when looking at an unsold copy). On sold rows, replace `Delete` with `Unmark` (a tiny `<form action={unmarkSoldAction}>` button styled `variant="ghost"` with a muted tone). Slice 5's `armed` delete-confirm UI keeps working on unsold rows; sold rows can't be armed (delete affordance is gone — task 03 lands the action-side guard).
- **`isAdmin()` gate inside each action.** Same pattern as `updateInventoryCardAction` / `deleteInventoryCardAction`. No client component.
- **No `revalidatePath`.** `redirect()` after the mutation triggers a fresh render of the destination, same as slice 5.

## Files to add

| Path                                                     | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/inventory/[id]/sell/page.tsx` | Async Server Component. Params: `{ id: string }`. SearchParams: `{ error?: string }`. Calls `getById(id)`; `notFound()` on miss. If `row.soldAt != null`, `redirect('/admin/inventory/' + id + '/edit')` (the sold-state UI lives on the edit page). Renders header ("Mark sold"), the read-only context Card (thumbnail + name + `setName · #number` + listed-price line / suggested-price line), an optional `Alert` for `?error=price`, then the form Card with one labeled `<input>` for sale price (USD, dollar-prefix, `inputMode="decimal"`) and a submit row (`Cancel` ghost link → `/admin/inventory`, `Mark sold` primary). Page shell `max-w-2xl mx-auto`. |

## Files to change

| Path                                                     | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`                                   | Add `markSold(id: string, soldPriceCents: number): Promise<void>` and `unmarkSold(id: string): Promise<void>`. Both set `updatedAt: new Date()` in the same statement. `markSold` sets `soldAt: new Date()` + `soldPriceCents`. `unmarkSold` sets `soldAt: null` + `soldPriceCents: null`. Both `where(eq(inventoryCards.id, id))`. Callers handle auth. No business-logic guard against re-marking a sold row in `markSold` — that's a route concern (the page redirects).                                                                                                                                                                                                                                                                                     |
| `src/app/admin/(protected)/inventory/actions.ts`         | Extract `parseListedPrice` into a private `parseDollarsToCents(raw: string, { required }: { required: boolean }): number \| null` helper (required=true throws on empty). Update `updateInventoryCardAction` to call it with `required: false`. Add `markSoldAction(formData: FormData): Promise<void>` — `isAdmin()` gate; pulls `id`, `soldPrice` (required dollars string); parses → cents; on parse failure `redirect('/admin/inventory/' + id + '/sell?error=price')`; on success `markSold(id, cents)` + `redirect('/admin/inventory')`. Add `unmarkSoldAction(formData: FormData): Promise<void>` — `isAdmin()` gate; pulls `id`; `unmarkSold(id)`; `redirect('/admin/inventory')` (no page param — unmark from the edit page returns to the list root). |
| `src/app/admin/(protected)/inventory/InventoryRow.tsx`   | Wire the sell / unmark affordances. Add a `Sell` `<Link>` (`variant="primary"`, size `sm`) at `/admin/inventory/${row.id}/sell` between Edit and Delete on unsold rows. On sold rows, replace Delete with an inline `<form action={unmarkSoldAction}>` containing hidden `id` and a `<Button type="submit" variant="ghost" size="sm">Unmark</Button>`. The `armed` (delete-confirm) branch only runs when `row.soldAt == null` — sold rows skip it entirely. Mobile: let the cluster `flex-wrap` if a third button doesn't fit.                                                                                                                                                                                                                                 |
| `src/app/admin/(protected)/inventory/[id]/edit/page.tsx` | Below the existing form Card, render a "Sale" Card when `row.soldAt != null`: shows the recorded sold date (UTC server-formatted for now — local-time hydration is task 02's concern), the sold price (`$X.YZ`), and an `<form action={unmarkSoldAction}>` with hidden `id` and an `Unmark sold` button (`variant="ghost"`, danger-toned text). When unsold, render a `<Link>` to `/admin/inventory/${id}/sell` styled as a secondary CTA in the same slot. Pure presentational — no client component.                                                                                                                                                                                                                                                          |

## Acceptance

- `/admin/inventory/<unsold-id>/sell` renders: header "Mark sold", context Card (thumbnail + name + `setName · #number` + listed-price + suggested-price line), price input prefilled per the cascade (listed → tcgplayer USD → empty), Cancel + "Mark sold" buttons
- `/admin/inventory/<sold-id>/sell` → redirects to `/admin/inventory/<sold-id>/edit`
- `/admin/inventory/<unknown-id>/sell` → 404
- Submitting valid price `12.34` → `inventory_cards` row updated: `soldAt ≈ now()`, `soldPriceCents = 1234`, `updatedAt ≈ now()`; redirect to `/admin/inventory`; row now renders the Sold chip + Unmark button (no Delete)
- Submitting `0.00` → accepted (free / promo sale); row sold with `soldPriceCents = 0`
- Submitting empty string → redirect to `…/sell?error=price`; Alert renders; row unchanged
- Submitting non-numeric (`abc`, `$12.3.4`) → redirect to `…/sell?error=price`; Alert renders; row unchanged
- On the edit page for a sold row, the "Sale" Card shows date + price + Unmark button; clicking Unmark posts the form → `soldAt` and `soldPriceCents` both become null → redirect to list → row no longer shows the Sold chip; Delete button comes back
- After mark-sold, public catalog `/` shows the unsold count decrement (one fewer copy of that card; card disappears if it was the only copy)
- After unmark, public catalog `/` reflects the row coming back
- Light + dark modes: form, Sale Card, danger-toned Unmark button all flip via semantic tokens (no `dark:` overrides)
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- No new client components

## Out of scope

- Sales history view at `/admin/sales` (task 02)
- Date-range filtering, totals, period presets (task 02)
- `?hideSold=1` toggle on the inventory list (task 03)
- Delete guard for sold rows (task 03)
- Bulk mark-sold
- Editing `soldAt` / `soldPriceCents` after the fact via the edit form — corrections happen via Unmark + re-sell
- Cardmarket EUR → USD price prefill — leave the field empty when only EUR data exists
- Sale-channel tag (eBay vs in-person) — explicitly out of scope per AGENT_INIT
- `revalidatePath` calls — `redirect` already triggers re-render

## Notes

- `parseDollarsToCents`: same regex as the existing `parseListedPrice` (`/^\d+(\.\d{1,2})?$/` after stripping `$` and `,`). With `required: true`, an empty trimmed string throws (so the sell form rejects it); with `required: false`, an empty trimmed string returns `null` (so the edit form clears the override). Reject negative numbers.
- The sell form's price `<input>` uses the same dollar-prefix pattern as the edit page's listed-price input (`relative` wrapper, absolutely-positioned `$`, `pl-7` on the input). Reuse the markup; don't extract a shared component yet — slice ships faster without the abstraction.
- `Mark sold` button copy: "Mark sold" (verb + adjective). Avoid "Sell" / "Sold" alone — ambiguous between state and action.
- The `Sell` action on the list row uses `<Link>`, not a form — it's a navigation, not a mutation. Server Action lives on the sell page.
- The `Unmark` action on both the list row and the edit page uses `<form action={unmarkSoldAction}>` with hidden `id` — Server Actions only run on POST, so a `<Link>` would be a no-op.
- Don't `revalidatePath('/')` after mark/unmark. The catalog at `/` is `revalidate = 60` (page-level); a 1-minute stale window for the unsold count is acceptable for v1. Slice 7's lazy-refresh pattern is the model — don't over-invalidate.
- Sold-date display on the edit page's Sale Card can use a server-rendered `Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })` for now and append `" UTC"` — task 02 introduces local-time hydration when it matters more (sales list).
- HeroUI `Button` lacks a `color` prop; danger tone for Unmark uses `variant="ghost"` with `className="text-danger hover:bg-danger-soft"` (same trick as slice 5's Delete link).
- The sell-page `redirect` on already-sold rows prevents double-submits: e.g. opening `/sell` in two tabs, marking sold in tab A, then submitting in tab B — tab B's GET would 404 if we deleted, but here we'd accidentally overwrite `soldAt` and `soldPriceCents`. The pre-render redirect catches the second tab's GET; the action itself doesn't need a guard for v1 (single admin, low concurrency).

## References

- [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventoryCards` columns; the `(inventoryId, soldAt)` index helps the queries in task 02
- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — extend; mirror `update` / `remove` style
- [`src/lib/pricing.ts`](../../src/lib/pricing.ts) — `suggestedPrice(card)` returns `{ amount, currency, source }`; use it for the USD prefill cascade
- [`src/app/admin/(protected)/inventory/actions.ts`](<../../src/app/admin/(protected)/inventory/actions.ts>) — `parseListedPrice` is the pattern to extract; auth + redirect style to mirror
- [`src/app/admin/(protected)/inventory/[id]/edit/page.tsx`](<../../src/app/admin/(protected)/inventory/[id]/edit/page.tsx>) — page layout reference (header + context Card + form + submit row)
- [`docs/database/schema.md`](../../docs/database/schema.md) → "Marking a card sold" — canonical query shape; "Lifecycle" — the sold-state transitions
- [`DESIGN.md`](../../DESIGN.md) — semantic tokens, mobile-first contracts
