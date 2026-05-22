# Task 02 — Edit a row

Build the dedicated edit form at `/admin/inventory/[id]/edit` and the Server Action that persists changes. After this PR, clicking "Edit" on a list-page row opens a form pre-populated with the row's current values; submitting saves and redirects back to the list.

The edit page covers exactly the fields AGENT_INIT names as mutable:

- `condition` (enum `NM | LP | MP | HP | DMG`)
- `isFoil` (checkbox)
- `isReverseHolo` (checkbox)
- `notes` (textarea, nullable)
- `listedPriceCents` (entered in dollars, stored as cents; nullable)

Everything else — `cardId`, `photoUrl`, `inventoryId`, `acquiredAt`, `soldAt`, `soldPriceCents` — stays read-only or untouched. Sold-state toggles ship in slice 6.

## Decisions

- **Dedicated `/inventory/[id]/edit` page.** Cleaner with Server Actions, easier on mobile, and reading-then-editing-one-row is the realistic shape of admin use.
- **HeroUI form primitives.** Compose with `Card` (form container), `Select` (condition), `Checkbox` (foil + reverse-holo), `Textarea` (notes), `NumberField` (listed price — `formatOptions={{ style: "currency", currency: "USD" }}` so the user types dollars and the UI handles the formatting), `Button` (`variant="primary"` for save, `variant="ghost"` for cancel). HeroUI `Alert` for the `?error=price` re-render. No raw HTML inputs except hidden ones.
- **`update()` helper in `src/lib/inventory.ts`.** Takes the row id and a `Partial<UpdatableFields>`; bumps `updatedAt` (the schema has no trigger). Returns nothing — the action `redirect()`s on success.
- **Dollars → cents parsed in the action**, not in client JS. The form posts a string (`NumberField`'s underlying input value); the action runs `parseListedPrice(raw)` → `number | null` (rounded). Invalid → `redirect('/admin/inventory/[id]/edit?error=price')`.
- **Read-only context panel above the form.** A small HeroUI `Card variant="secondary"` showing the card thumbnail + name + set/number + a Sold `Chip` if applicable, so the user keeps orientation while editing. Anchors the page without being editable.
- **No client component.** Standard HTML `<form action={updateInventoryCardAction}>` wrapping HeroUI form primitives. They render real `<input>`/`<select>`/`<textarea>` elements that FormData picks up via the `name` prop.
- **Submit row pinned to the bottom of the form Card.** Cancel + Save side-by-side on `sm:+`, stacked full-width on mobile. Primary button on the right per platform convention.

## Files to add

| Path                                                     | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/inventory/[id]/edit/page.tsx` | Async Server Component. Params: `{ id: string }`. SearchParams: `{ error?: string }`. Calls `getById(id)` (task 01); `notFound()` on miss. Renders a page header ("Edit copy"), the read-only context Card (thumbnail + identity), then the form Card with all fields. Cancel button links back to `/admin/inventory`. If `error === "price"`, renders a HeroUI `Alert color="danger"` above the form: "Enter a valid dollar amount (e.g. 12.34)." The page shell is narrow: `max-w-2xl` centered. |
| `src/app/admin/(protected)/inventory/actions.ts`         | `"use server"`. Exports `updateInventoryCardAction(formData: FormData): Promise<void>`. `isAdmin()` gate. Pulls `id`, `condition`, `isFoil` (via `formData.has`), `isReverseHolo` (via `formData.has`), `notes` (empty string → null), `listedPrice` (dollars string). Parses price → cents (`parseListedPrice`); on parse failure `redirect('/admin/inventory/' + id + '/edit?error=price')`. On success, `update(id, patch)` + `redirect('/admin/inventory')`. |

## Files to change

| Path                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/inventory.ts` | Add `update(id: string, patch: { condition?: CardCondition; isFoil?: boolean; isReverseHolo?: boolean; notes?: string \| null; listedPriceCents?: number \| null }): Promise<void>`. `db.update(inventoryCards).set({ ...patch, updatedAt: new Date() }).where(eq(inventoryCards.id, id))`. Set `updatedAt` even when the patch is otherwise empty — the action always passes a full patch and the timestamp signals "touched". |

## Acceptance

- `/admin/inventory/<unknown-id>/edit` → 404
- `/admin/inventory/<valid-id>/edit` → renders:
  - Page header "Edit copy"
  - Read-only context Card: thumbnail (the `photoUrl`), name, `setName · #number`, Sold chip if applicable
  - Form Card with condition `Select` pre-selected to current value; `Checkbox`es pre-checked from current state; `Textarea` pre-filled from current notes; `NumberField` pre-filled with `listedPriceCents / 100` (or empty when null), formatted as USD
  - Submit row: "Cancel" (`variant="ghost"`, links to `/admin/inventory`) + "Save changes" (`variant="primary"`, `type="submit"`)
- Submit unchanged → row's `updatedAt` bumps; redirect to `/admin/inventory`
- Change condition `NM → LP`, save → list shows `LP`
- Toggle foil on, save → list shows the foil chip; DB row has `isFoil = true`
- Clear listed price (delete the field's value), save → DB has `listedPriceCents = NULL`; list shows "—"
- Enter `12.34` → DB has `1234` cents; list shows `$12.34`
- Enter a non-numeric value → redirected back to the edit page with `?error=price`; HeroUI `Alert` renders the error message; current DB values still show in the form (we re-fetch — the user retypes)
- "Cancel" returns to `/admin/inventory` without saving
- Mobile: form fields full-width, submit row stacked
- Light + dark mode both look right; HeroUI primitives flip via tokens
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- Public catalog at `/` reflects the mutation (foil toggle affects the foil filter; condition change doesn't affect counts)

## Out of scope

- Editing `photoUrl` (slice explicitly excludes photo replacement)
- Editing `acquiredAt` (rare; defer)
- Editing `soldAt` / `soldPriceCents` (slice 6)
- Editing `cardId` or `inventoryId` (changing identity is out of scope)
- Preserving the user's typed-but-invalid input across the error redirect (acceptable to retype on `?error=price`)
- Optimistic UI / pending states / `useFormStatus`
- A confirmation prompt on save
- A "save and continue editing" button — saving redirects to the list

## Notes

- HeroUI `NumberField` (`node_modules/@heroui/react/dist/components/number-field/`) wraps a React Aria `NumberField`. Pass `name="listedPrice"`, `defaultValue={cents / 100}` (or omit when null), and `formatOptions={{ style: "currency", currency: "USD", maximumFractionDigits: 2 }}`. The underlying input renders with the formatted value but FormData picks up the plain numeric string — verify on the action side that the parse handles either form. If `NumberField`'s submitted value turns out to be a localized string ("$12.34"), strip currency / commas in `parseListedPrice` before `parseFloat`.
- Unchecked HeroUI `Checkbox` does *not* send the key in FormData (same as a native checkbox). Read with `formData.has("isFoil")`.
- `redirect()` from `next/navigation` throws — don't wrap it in a try/catch that would swallow the signal.
- Use HeroUI `Form` if it composes cleanly with the Server Action (`<Form action={updateInventoryCardAction}>`); otherwise a plain `<form>` is fine. HeroUI `Form` adds aria announcements + native validation styling, so prefer it.
- Sold rows render the same form. Editing condition or notes on a sold row is legitimate — corrections happen after the sale too. Mark the Sold chip "Sold" so the user knows.
- Page width: `max-w-2xl mx-auto` for the form column. Header + context Card share that column so the layout reads top-to-bottom.
- Light + dark testing: open the page, flip via the header `ThemeToggle`, confirm Card borders, Chip colors, Alert tones flip via semantic tokens.

## References

- [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventoryCards` columns, `CardCondition` enum
- [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — extend; same Drizzle patterns as `getPublicCatalog`
- [`src/app/admin/auth-actions.ts`](../../src/app/admin/auth-actions.ts) — Server Action style reference
- [`src/app/admin/login/page.tsx`](../../src/app/admin/login/page.tsx) — form layout reference
- HeroUI v3 components under `node_modules/@heroui/react/dist/components/` — `form`, `select`, `checkbox`, `textarea`, `number-field`, `alert`, `card`, `button`
- [`DESIGN.md`](../../DESIGN.md) — semantic tokens, button variants, form composition
- Task 01 — `getById` was added there
