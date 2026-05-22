# Task 03 — Hide-sold toggle + delete-sold guard

Two small follow-ups that close out the slice: a `?hideSold=1` filter on the inventory list so the management view stops drowning in sold copies, and a delete-sold guard so the slice-5 Delete action can no longer wipe historical sale records. After this PR, flip `ROADMAP.md` row 6 to ✅.

Both changes are deliberately scoped to wrap up loose ends from tasks 01 + 02. Anything bigger gets its own slice.

## Decisions

- **`?hideSold=1` search param drives the filter.** Stays Server-Component-only. The list page reads the param, threads `hideSold` into `listAllForAdmin`, and renders a toggle in the header. When `hideSold` is on, the URL becomes `/admin/inventory?hideSold=1` (plus `page` if non-default); toggling off drops the param entirely.
- **Toggle is a `<Link>`-styled HeroUI `Button`.** Placed in the page header beside the title/subtitle. Off: `Hide sold` (`variant="ghost"`). On: `Show sold` (`variant="primary"`, prefix with a small Lucide `EyeOff` icon to telegraph the current state — optional). Just two states; no client component.
- **Toggle resets pagination.** Toggling either direction navigates to page 1 (drop the `page` param). Reason: with a different filter the offset is no longer meaningful. Cheaper than persisting the cursor.
- **Server-side guard on delete.** `deleteInventoryCardAction` loads the row first (via `getById`); if `row.soldAt != null`, `redirect('/admin/inventory?error=sold-delete')` and skip the `remove(id)` call. The list page renders an `Alert` when the error param is present (auto-dismisses on next navigation). Defense-in-depth — the row UI hides the Delete button on sold rows, but the action layer is the truth.
- **No Delete button on sold rows.** `InventoryRow` already swapped Delete for Unmark on sold rows in task 01; this task just confirms the contract and adds the error-page alert.
- **Counts respect the filter.** When `hideSold=1`, `listAllForAdmin`'s `total` query also filters by `isNull(soldAt)`. The subtitle line and pagination math both read from the filtered total.
- **The Sales page already covers "where did the sold rows go?".** With the toggle on, sold copies disappear from `/admin/inventory` but remain reachable via `/admin/sales`. That's the navigation story; no extra UI affordance needed inside the inventory list.

## Files to add

_(none)_

## Files to change

| Path                                                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`                                 | Extend `listAllForAdmin({ limit, offset, hideSold }: { limit: number; offset: number; hideSold?: boolean }): Promise<{ rows: AdminInventoryRow[]; total: number }>`. When `hideSold === true`, add `isNull(inventoryCards.soldAt)` to the page query *and* the `count()` query (don't compute total from the unfiltered table — the counts must match). When `hideSold` is `undefined` or `false`, behavior is unchanged from slice 5. |
| `src/app/admin/(protected)/inventory/page.tsx`         | Accept `hideSold?: string` and `error?: string` from `searchParams`. Parse `hideSold` (`"1"` → `true`, anything else → `false`). Pass into `listAllForAdmin`. Render a `<Link>`-styled `Button` in the header acting as the toggle: off → `Hide sold` linking to `/admin/inventory?hideSold=1` (drops `page`); on → `Show sold` linking to `/admin/inventory` (drops both `hideSold` and `page`). When `error === "sold-delete"`, render a HeroUI `Alert status="warning"` above the list: "Sold copies are historical record — unmark before deleting if you really need to."                                                                                                                                                                                                                                                          |
| `src/app/admin/(protected)/inventory/InventoryRow.tsx` | No structural change — task 01 already removed the Delete button from sold rows. Audit: the `armed` branch must not render for `row.soldAt != null` (a stale `?confirmDelete=<id>` against a sold row should fall through to the normal sold-row rendering). Confirm and add a small test note in the file if not already obvious from the conditional.                                                                                                                                                                                                                                                                                                                                              |
| `src/app/admin/(protected)/inventory/actions.ts`       | Update `deleteInventoryCardAction`: after the `id` check, call `getById(id)` (already exported from `@/lib/inventory`); if `entry?.row.soldAt != null`, `redirect('/admin/inventory?error=sold-delete' + (pageParam ? `&page=${pageParam}` : ''))` and return without calling `remove(id)`. Preserve the `page` param through the redirect so the user lands back on the same page they were on.                                                                                                                                                                                                                                                                                                                                                  |
| `ROADMAP.md`                                           | Flip row 6 from 🟡 to ✅ with the merge commit(s). Update the cell to match the slice-5 format: `✅ shipped — \`<merge-sha>\` <one-line summary>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

## Acceptance

- `/admin/inventory` (no params) → renders unchanged from slice 5: all rows, sold + unsold; toggle reads "Hide sold"
- Clicking "Hide sold" → URL becomes `/admin/inventory?hideSold=1`; only unsold rows in the list; subtitle count reflects unsold-only; pagination math reflects unsold-only; toggle now reads "Show sold"
- Clicking "Show sold" → URL drops `hideSold`; all rows visible again
- `/admin/inventory?hideSold=1&page=2` → renders page 2 of the unsold-only list; toggling off drops `page`, lands on page 1
- Page 2 of an unsold-only list with fewer than 50 unsold rows → renders empty page (consistent with slice 5's last-page behavior); Prev link still works
- Sold rows in the list (when `hideSold=0`) → no Delete button visible (task 01 already enforces this)
- Directly POSTing to `deleteInventoryCardAction` with a sold row's id (via crafted URL or `?confirmDelete=<id>` on a stale URL) → server action redirects to `/admin/inventory?error=sold-delete` with no DB write; Alert renders above the list; refresh / next click clears it
- Crafted `?confirmDelete=<sold-id>&page=N` on `/admin/inventory` → list renders normally; the row stays in its sold-row layout (no danger banner / no armed visual) because `InventoryRow` skips the `armed` branch when `soldAt != null`
- Public catalog `/` unaffected by all of the above
- Light + dark mode pass; toggle button and warning Alert flip via semantic tokens
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- `ROADMAP.md` row 6 flipped to ✅ with the merge commit hashes from tasks 01 + 02 + 03

## Out of scope

- Per-user toggle persistence (cookie / localStorage) — URL param is enough
- Toggle for "only sold" — that's `/admin/sales`; don't duplicate it on the inventory list
- A confirmation dialog asking "delete this sold copy anyway?" — the guard refuses, full stop. If a real need shows up, add an admin-only "Force delete" later.
- Hiding the Sold chip when `hideSold=1` — the chip is informative even on unsold rows that *were* sold (impossible today but might be useful with future history)
- Combining `hideSold` with filters / search — slice 5 deliberately ships without filters
- Reflecting the filter in the page subtitle text ("3 unsold rows" vs "8 rows total") — defer; the count alone is fine for v1
- A bulk Unmark action

## Notes

- `parsePage(params.page)` should run *after* `hideSold` is resolved — when toggling, we navigate to page 1, but the URL still carries `?page=2` until the navigation completes. Defensive: when total `< (page-1) * 50`, just render an empty list and let the user click Prev. Don't auto-redirect — easy to loop.
- The `Alert` for `?error=sold-delete` lives above the list, not in the row. Reason: by the time the user sees it, the armed row may not be visible (e.g. it was on a different page). A page-level Alert is the right scope.
- `redirect()` from `next/navigation` throws — the early return in `deleteInventoryCardAction` is satisfied by the `redirect`. Don't add `return` after `redirect`.
- `Alert` status mapping: `status="warning"` for "sold-delete" (the user did something we refused, not an error per se). Slice 5's `?error=price` on the edit page uses `status="danger"` — different feel for different cause.
- The InventoryRow audit isn't a code change if task 01 already does the right thing. Read `armed && row.soldAt == null` in the conditional; if the existing code only checks `armed`, add the soldAt guard. Either way verify with a manual test: visit `/admin/inventory?confirmDelete=<sold-id>` and confirm no danger UI renders.
- Don't bake `revalidatePath` into the delete-sold-guard path. The redirect already triggers a fresh render of the list.
- "Sold-delete" error wording: deliberately blame the state, not the user. "Sold copies are historical record — unmark before deleting if you really need to." Path forward is named (Unmark) so the admin isn't stuck.
- HeroUI `Button` with `as={Link}` is fine for the toggle, but `<Link className={buttonVariants(...)}>` matches the existing pagination pattern in slice 5; use whichever the surrounding code uses.

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — extend `listAllForAdmin`
- [`src/app/admin/(protected)/inventory/page.tsx`](../../src/app/admin/(protected)/inventory/page.tsx) — list page + header (toggle slot, alert slot)
- [`src/app/admin/(protected)/inventory/actions.ts`](../../src/app/admin/(protected)/inventory/actions.ts) — `deleteInventoryCardAction` — add the guard before `remove(id)`
- [`src/app/admin/(protected)/inventory/InventoryRow.tsx`](../../src/app/admin/(protected)/inventory/InventoryRow.tsx) — verify sold rows can't be armed
- Task 01 — added the row-level Delete-vs-Unmark swap; this task layers in the server-side guard + URL-level filter
- Task 02 — `/admin/sales` is where the hidden sold rows go; the two views complement each other
- [`DESIGN.md`](../../DESIGN.md) — Alert status tones, Button variants
- HeroUI v3 components under `node_modules/@heroui/react/dist/components/` — `alert`, `button`
