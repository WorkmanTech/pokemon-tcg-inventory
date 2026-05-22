# Task 03 — Card picker + persistence

Replace the JSON-dump UI from task 02 with a per-card picker the user can confirm. On submit, insert one `inventory_cards` row per confirmed pick and redirect back to the upload page with a success indicator. This task closes the happy path: snap → identify → pick → save.

## Decisions

- **One pick row per identified card.** The flow exposes multi-card photos (up to 9 per shot) — designing for one-card-per-photo would forfeit the main feature of `identifyCards`. Layout: stacked vertical blocks on mobile; on `sm+` the candidate thumbnails wrap horizontally inside each block.
- **Auto-select when `confidence === "high"` AND exactly one candidate matches name+number.** Otherwise the top candidate is pre-highlighted but unselected — the user must tap to confirm. Always allow override (any candidate, or "skip this card").
- **Condition / foil finalized at the pick step.** Pre-fill from `conditionGuess` / `isFoilGuess` / `isReverseHoloGuess`; user-editable in place. Slice 5's edit screen can still correct mistakes after the fact, but doing it here is cheaper than batching corrections later.
- **Single inventory.** Pull the only `inventories` row (`db.select().from(inventories).limit(1)`) and use its id. Multi-inventory is slice 8.
- **`getOrFetchCard(id)` before insert.** Even though the candidate came from `searchCards()` (which returns canonical shape), `inventory_cards.cardId` has a FK constraint on `cards.id` — `getOrFetchCard` upserts the canonical row so the FK is always satisfied without us pre-loading the catalog.
- **Insert is inlined in the Server Action, not a lib helper.** Slice 5 will introduce CRUD helpers when it needs them — extracting now would be speculative.

## Files to add

| Path                                              | Purpose                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/upload/CardPicker.tsx` | `"use client"`. Props: `{ photoUrl, results }`. Renders one block per identified card with candidate thumbnails (small image + name + set + number), condition `<select>`, foil + reverse-holo checkboxes, and a "skip" toggle. Confidence chip on each block. Submit button posts the picks to the persist action. |

## Files to change

| Path                                              | Change                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/upload/actions.ts`     | Add `persistAction(picks: ConfirmedPick[]): Promise<void>`. `isAdmin()` gate. For each pick: `getOrFetchCard(cardId)`, then `db.insert(inventoryCards).values(...)`. Looks up the single inventory id once. On success, `redirect('/admin/upload?saved=N')`. Define `ConfirmedPick = { cardId, condition, isFoil, isReverseHolo, photoUrl }`.                                                                                       |
| `src/app/admin/(protected)/upload/UploadForm.tsx` | Replace the `<pre>` JSON dump with `<CardPicker photoUrl={...} results={...} />` once the identify action returns results. Read `?saved=N` via `searchParams` in the parent page (`page.tsx` — pass down as a prop) and render a HeroUI `Chip color="success" variant="soft"` for "Saved N cards" near the top of the form. The chip persists until the next upload starts.                                                          |
| `src/app/admin/(protected)/upload/page.tsx`       | Accept `searchParams` and forward `saved` to `UploadForm` so it can render the success chip.                                                                                                                                                                                                                                                                                                                                       |

## Acceptance

- Snap a photo of 2-3 known cards → identify completes → picker renders 2-3 stacked blocks with thumbnail candidates
- Each block: the candidate matching Claude's name+number is highlighted; tapping a different one moves the selection
- Auto-select fires when `confidence === "high"` and exactly one candidate matches name+number; otherwise no selection until user taps
- Condition pre-fills from `conditionGuess`; foil / reverse-holo checkboxes pre-fill from guesses; all editable
- Submitting → server inserts N `inventory_cards` rows; page redirects to `/admin/upload?saved=N` with a green chip visible
- Skipped cards do not produce rows
- DB verification: a fresh upload of a known card produces a row with the correct `cardId`, `condition`, `isFoil`, `isReverseHolo`, `photoUrl`, and a non-null `acquiredAt`
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Per-row "no candidates found" UX (task 04)
- Inline error / loading feedback during persist (task 04)
- Editing notes / `listedPriceCents` at upload time (slice 5)
- Creating a new inventory (slice 8 stretch)
- A "snap another" flow without leaving the page — visiting `/admin/upload` again after the success chip is enough

## Notes

- `<CardPicker>` is `"use client"` because it has selection / condition / foil / skip state per card. The parent `UploadForm` is already a client component, so the boundary is already drawn.
- Use HeroUI primitives: `Card` for each pick block, `Button` for actions, `Chip` for confidence badges. Follow `src/components/CardTile.tsx` for the candidate thumbnail style. No raw `zinc` / `gray` / `red` classes; semantic tokens only.
- The `?saved=N` param is slice 4's success indicator; slice 5 will replace it with a redirect to the inventory list.
- `persistAction` redirects on success → it must run after all inserts complete and outside any try/catch that would swallow `redirect()`'s thrown signal.
- Don't validate `picks` with zod — it's already typed and originates from the same trusted action's output. Defense in depth lives at the auth layer.

## References

- [`src/lib/schema.ts`](../../src/lib/schema.ts) → `inventoryCards` (required fields: `inventoryId`, `cardId`, `condition`, `isFoil`, `isReverseHolo`, `photoUrl`)
- [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) → `getOrFetchCard` (upserts the FK target)
- [`DESIGN.md`](../../DESIGN.md) — HeroUI primitives, semantic tokens, mobile-first patterns
- [`src/components/CardTile.tsx`](../../src/components/CardTile.tsx) — candidate thumbnail reference
- Task 02 — `actions.ts` was created here; this task adds `persistAction` alongside `identifyAction`
