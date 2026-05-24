# Slice 9 — Admin photo management

You're picking up the ninth slice. Goal: an admin can re-crop and rotate the photo on any `inventory_cards` row after the initial upload, and the public catalog detail page shows the admin's photo(s) alongside the pokemontcg.io stock image via a carousel.

This is a polish slice on top of slice 4 (photo upload + identify) and slice 7 (catalog polish). The upload flow now auto-crops each card from Claude's bbox, but the boxes are estimates — sometimes a card edge gets clipped, sometimes there's wood-table in the corner. This slice lets the admin fix that without re-uploading the source photo. The detail-page carousel is the natural payoff: now that we have a tight per-card photo, surface it next to the catalog image.

## Status

**⏳ Planned, not yet broken into task files.** Two tasks expected; write `01-…` and `02-…` when starting.

**Depends on:**

- Slice 4 — produces the initial `inventory_cards.photo_url` per row that this slice edits
- Slice 5 — `/admin/inventory/[id]/edit` is the natural entry point for the photo editor
- Slice 7 — `/card/[id]` detail page is where the carousel lands

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 9
2. [`plans/README.md`](../README.md) — task-file conventions
3. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, library-compat policy (verify React 19 + Next 16 support for any new dep)
4. [`DESIGN.md`](../../DESIGN.md) — tokens, allowed primitives, do/don't list — required before adding any new UI
5. [`src/app/admin/(protected)/inventory/[id]/edit/page.tsx`](<../../src/app/admin/(protected)/inventory/[id]/edit/page.tsx>) — entry point for the editor
6. [`src/app/admin/(protected)/upload/UploadForm.tsx`](<../../src/app/admin/(protected)/upload/UploadForm.tsx>) — existing canvas-resize + crop pipeline + `upload()` to Blob the editor can mirror
7. [`src/components/CardDetail.tsx`](../../src/components/CardDetail.tsx) — where the carousel lands
8. [`src/lib/inventory.ts`](../../src/lib/inventory.ts) — `getCardDetail()` is the join point for surfacing admin photos to the detail page
9. [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) — context on the bbox-driven crop the editor refines
10. [`.agents/gotchas/vercel-blob-private-store.md`](../../.agents/gotchas/vercel-blob-private-store.md) — public Blob URL behavior the editor reuses

## Constraints

- **Public Blob URLs only.** Reuploaded photos must hit `/api/admin/blob-upload-token` and stay world-readable — anonymous viewers on `/card/[id]` read them directly. No signed URLs, no private store.
- **Orphaned blobs are out of scope.** The slice-4 upload already orphans the source-photo blob; the editor will orphan each previous crop. Don't add `del()` plumbing here — defer to a dedicated cleanup slice so the diff stays focused.
- **One photo per row.** `inventory_cards.photo_url` is a single `text` column. The editor edits one row's photo. Multi-photo per row (front/back, multiple angles) is not in scope and would require a schema change.
- **Multiple rows per card_id is normal.** Two or more `inventory_cards` rows can point at the same card_id, each with its own `photo_url`. The carousel sources from the unsold rows for that card — decide cap + ordering during planning.
- **Mobile-first interaction.** Crop drag handles and rotation gestures must work on touch. Test the editor at a 390px viewport, not just desktop.
- **Carousel respects `sold_at IS NULL`.** Sold copies are removed from `/card/[id]` already (see `getCardDetail()`); their photos must not appear in the carousel either.
- **No schema change.** Everything fits in existing columns. If a task wants `archivedAt` or a `photo_edits` table, push back — that's a separate slice.

## Likely shape

```
src/app/admin/(protected)/inventory/[id]/photo/
└── page.tsx                  # photo editor: crop + rotate, reuses upload() to Blob

src/app/admin/(protected)/inventory/[id]/edit/page.tsx
                              # add "Edit photo" link/button pointing at /photo

src/app/admin/(protected)/inventory/actions.ts
                              # add updatePhotoAction(id, newPhotoUrl)

src/lib/inventory.ts          # getCardDetail() augments CatalogEntry with adminPhotos: string[]
                              # (URLs from photo_url of unsold rows for this card_id)

src/components/CardDetail.tsx
                              # render <CardCarousel images={[card.imageLarge, ...adminPhotos]} />

src/components/CardCarousel.tsx (new)
                              # touch-friendly carousel; CSS scroll-snap unless a HeroUI
                              # primitive lands or scroll-snap ergonomics fall short
```

## Open questions to resolve when planning

- **Crop / rotate library.** Vetted candidates: `react-easy-crop` (MIT, ~30KB, supports both interactions, outputs canvas). Confirm React 19 + Next 16 compatibility per architecture rule before picking. DIY with native canvas + pointer events is also viable for crop alone — rotation is the harder bit.
- **Carousel library vs DIY.** Lightest path is CSS `scroll-snap-type: x mandatory` + dot indicators + a few keyboard handlers (~30 LOC, no dep). Alternatives: `embla-carousel-react` (touch, keyboard, dots out of the box). Default to scroll-snap; reach for a dep only if accessibility / touch ergonomics fall short.
- **Replace vs versioned history.** Default: the new crop replaces `photo_url` outright; previous crop is orphaned. Storing history would need a new table for marginal value. Confirm with the user before doing anything else.
- **Aspect-ratio lock in editor.** Pokemon cards are ~5:7. Lock crop aspect to 5:7 by default with an "unlock" toggle? Yes by default — keeps the carousel visually consistent.
- **Dedup + ordering of admin photos in the carousel.** If three `inventory_cards` rows for the same card_id each have their own (nearly identical) crop, the carousel could become noisy. Decisions to make: cap (suggest 3), order (newest first), and whether to dedupe identical URLs (cheap; do it).
- **Editor entry point.** "Edit photo" button on `/admin/inventory/[id]/edit` is the obvious one. Also consider a per-row "Edit photo" affordance on the inventory list — but defer unless the list-page workflow demands it.
- **Loading state on the carousel.** Stock image is from `images.pokemontcg.io`, admin photos from `*.public.blob.vercel-storage.com`. Both hosts are already in `next.config.ts` `images.remotePatterns`. Confirm `next/image` handles per-slide priority correctly.

## Suggested task split

- `01-photo-editor.md` — `/admin/inventory/[id]/photo` page with crop + rotate; `updatePhotoAction`; link from the Edit copy page. One PR.
- `02-detail-carousel.md` — `getCardDetail()` returns `adminPhotos`; new `CardCarousel` component; `CardDetail.tsx` consumes it. One PR.

Tasks are independent — task 02 can ship first against the slice-4 photos already in the DB. Suggested order is editor first so the carousel has tightened photos to show off.

## Acceptance for the slice

When both tasks are merged:

- `npm run typecheck && npm run lint && npm run test:run && npm run build` are clean
- Manual walk-through (admin): visit `/admin/inventory/[id]/edit` → click "Edit photo" → adjust crop, rotate 90°, save → return to Edit copy and confirm the thumbnail updated → re-edit and revert to confirm the flow is non-destructive (modulo blob orphaning, which is documented as expected)
- Manual walk-through (public): visit `/card/[id]` for a card with one or more unsold copies → carousel shows the pokemontcg.io stock image and each unsold copy's admin photo → swipe / arrow-key works on touch and keyboard → sold copies' photos don't appear
- `ROADMAP.md` row 9 flipped to ✅ with the merge commit(s)

## Out of scope for this slice

- Deleting orphaned Vercel Blob objects (separate cleanup slice)
- Multiple photos per `inventory_cards` row (would need a schema change — `photos` table or jsonb array)
- Front / back photos of a card
- Photo galleries on the admin side (per card_id, not per row)
- Filters / effects (brightness, contrast, white balance) — crop and rotate only
- Re-running Claude vision against the edited crop to re-identify the card (an edited crop is assumed to still be the same card; no re-identify)
- Bulk photo edit (apply the same crop to all rows of a card_id)
