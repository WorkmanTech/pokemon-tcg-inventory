# Task 03 — Delete a row

Add the delete Server Action and the two-step confirm UI on the list page. After this PR, the "Delete" link on a row arms that row visually; confirming submits the delete and the row disappears from the list. This closes the slice — flip `ROADMAP.md` row 5 to ✅ after merge.

## Decisions

- **Two-step `?confirmDelete=<id>` server pattern**, as chosen during planning. Clicking "Delete" navigates the list to `/admin/inventory?confirmDelete=<id>&page=N`; that one row arms — a danger-toned banner with "Permanently delete this copy?" prompt + Cancel + "Confirm delete" submit. No client component.
- **Armed-row visual style.** Don't replace the row's content — keep thumbnail + identity visible so the user remembers which copy they're armed against. Apply danger-toned styling: `border-danger` on the Card (replacing `border-border`), a `bg-danger-soft text-danger-foreground` inline banner inside the Card explaining the action, and replace the Edit + Delete action cell with Cancel + Confirm buttons. Confirm uses HeroUI `Button` styled with danger tokens (`bg-danger text-danger-foreground hover:bg-danger/90`) since `Button`'s variant prop is `primary | secondary | ghost | outline` (no `color` slot). Cancel is `variant="ghost"`.
- **`remove()` in `src/lib/inventory.ts`.** Single `db.delete(inventoryCards).where(eq(inventoryCards.id, id))`. No cascade considerations — the `cards` FK is `ON DELETE NO ACTION` from the other direction.
- **One armed row at a time.** `?confirmDelete=<id>` is a single string. If the user navigates a second confirm, the first dismisses. Good enough for a single admin.
- **Redirect preserves the page.** `deleteInventoryCardAction` reads a hidden `page` input and redirects to `/admin/inventory?page=<page>`. If the deletion empties the current page, the user clicks "Prev" — not auto-corrected.
- **`revalidatePath` not needed.** The Server Action `redirect` causes Next 16 to re-render the destination — the list reloads with the deleted row gone.
- **Focus management.** When the page renders with `confirmDelete=<id>`, the Cancel button gets `autoFocus` so a misclick can be undone by hitting Enter. (Confirm is the destructive default; we don't autofocus it.)

## Files to add

_(none)_

## Files to change

| Path                                                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts`                                 | Add `remove(id: string): Promise<void>`. `db.delete(inventoryCards).where(eq(inventoryCards.id, id))`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/app/admin/(protected)/inventory/actions.ts`       | Add `deleteInventoryCardAction(formData: FormData): Promise<void>`. `isAdmin()` gate. Pulls `id` and `page` (defaults to "1"). `remove(id)`. `redirect('/admin/inventory?page=' + page)`.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/app/admin/(protected)/inventory/page.tsx`         | Accept `confirmDelete?: string` from `searchParams`. Pass `armed = (confirmDelete === row.id)` and `currentPage` to each `<InventoryRow>`. If `confirmDelete` matches none of the visible rows, ignore it (e.g. stale URL).                                                                                                                                                                                                                                                                                                                                                                                                     |
| `src/app/admin/(protected)/inventory/InventoryRow.tsx` | Add `armed: boolean` prop. Default state unchanged from task 01. When `armed === true`: swap the Card's `border-border` for `border-danger`; insert a danger-toned banner (`Alert` or inline `<div className="bg-danger-soft text-danger-foreground ...">`) reading "Permanently delete this copy? This can't be undone."; replace the Edit + Delete actions with a `<form action={deleteInventoryCardAction}>` containing hidden `id` + `page` inputs, a "Cancel" `<Link>` (`variant="ghost"`, `autoFocus`) back to `/admin/inventory?page=<page>`, and a "Confirm delete" `<Button type="submit">` styled with danger tokens. |

## Acceptance

- Click "Delete" on row X → URL becomes `/admin/inventory?confirmDelete=<X>&page=<n>` → only row X arms: danger border, banner, Cancel + Confirm in the action cell. Every other row still shows Edit + Delete normally.
- The armed row keeps its thumbnail, name, set/number, and chips visible — only the right side and the border change.
- Cancel (autofocused) on the armed row → returns to `/admin/inventory?page=<n>` with no mutation
- Pressing Enter on the armed row (with Cancel autofocused) → dismisses, no delete
- Click "Confirm delete" → row removed from the DB → redirect to `/admin/inventory?page=<n>` → row gone
- Pagination preserved across the confirm flow: armed on page 2 → cancel keeps us on page 2; confirm lands on page 2
- Deleting the last row on page N (N > 1): table renders empty; user clicks "Prev" (not auto-corrected)
- Deleting a sold row works (sold rows are just rows)
- Public catalog at `/` reflects the deletion: if the deleted row was the only unsold copy of a card, that card disappears
- A stale `?confirmDelete=<id>` (no matching row on the current page) renders the list normally with no armed row and no error
- Light + dark mode: danger tokens flip cleanly via `bg-danger-soft` / `text-danger-foreground` (no `dark:` overrides)
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- `ROADMAP.md` row 5 flipped to ✅ with this task's merge commit (plus tasks 01 + 02)

## Out of scope

- Undo / restore — sold rows already serve as historical record; deletes are intentional
- Bulk delete — AGENT_INIT calls it out as out of scope
- An audit log of who deleted what (single admin)
- Soft-delete via a `deletedAt` column
- A keyboard shortcut on the list page to arm the focused row's delete
- A toast confirmation after delete — the visual disappearance is enough

## Notes

- The hidden `id` in the form is the _only_ identifier we trust — don't rely on the URL param at the action layer. The URL param drives arming, the form's hidden input drives the mutation.
- `deleteInventoryCardAction` and `updateInventoryCardAction` both live in `actions.ts` under a single `"use server"` directive at the top.
- The armed state is in the URL on purpose: refresh preserves the prompt, dismiss is a navigation. Stateless.
- Server Actions are POST. A misconfigured `<Link>` won't accidentally delete — `<Link>` is GET. Keep the Confirm as a `<button type="submit">` inside the form.
- HeroUI `Button`'s variant prop is `primary | secondary | ghost | outline` (per `DESIGN.md`). There's no `color` prop. To get danger styling, use `variant="primary"` and a `className` override with semantic tokens: `bg-danger text-danger-foreground hover:bg-danger/90`. **Do not** reach for `red-500` or `bg-red-*` literals.
- `Alert` from HeroUI is appropriate for the inline banner inside the armed Card — `Alert color="danger" variant="soft"` (check exact API in `node_modules/@heroui/react/dist/components/alert/`).
- The danger Confirm should still respect focus-visible rings (HeroUI handles this) so keyboard users can see where focus is.
- Re-test mobile width: the armed row has more controls than the calm row; let them wrap (`flex-wrap`) instead of squeezing. Tap targets remain ≥ 44px (HeroUI `Button` size defaults satisfy this).

## References

- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — extend
- Task 01 — list page + `InventoryRow` were created here; this task augments them
- Task 02 — `actions.ts` was created here; this task adds the second action
- [`docs/database/schema.md`](../../docs/database/schema.md) → "Cascading deletes" — deleting an `inventory_cards` row doesn't touch `cards`
- HeroUI v3 components under `node_modules/@heroui/react/dist/components/` — `alert`, `card`, `button`
- [`DESIGN.md`](../../DESIGN.md) — semantic tokens (`bg-danger`, `text-danger-foreground`), Button composition, do/don't list
