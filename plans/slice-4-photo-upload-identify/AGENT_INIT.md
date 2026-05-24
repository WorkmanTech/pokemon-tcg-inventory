# Slice 4 — Photo upload + identify

You're picking up the fourth slice. Goal: an authenticated admin takes (or uploads) a photo of one or more Pokemon cards on their phone, the app uploads it to Vercel Blob, runs Claude vision to identify each card, resolves each guess to a canonical card from pokemontcg.io, and (after the user confirms the matches) inserts one `inventory_cards` row per physical copy pointing at the Blob URL.

This is the meatiest slice in the roadmap — it's where the app stops being a static catalog and becomes useful. Expect to spend real planning time on the multi-step flow before writing code.

## Status

**🟡 Planned, ready to execute.** Decisions captured below; numbered task files describe one PR each. Execute in order; flip ROADMAP row 4 to ✅ after task 04 ships.

**Depends on:** Slice 3 (admin auth shell) — every route added here lives under `/admin/(protected)/...`.

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 4 + the "Slice contents → Slice 4" paragraph
2. [`plans/README.md`](../README.md) — conventions for task files (you'll be writing them)
3. [`plans/slice-3-admin-auth/AGENT_INIT.md`](../slice-3-admin-auth/AGENT_INIT.md) — prototype for the AGENT_INIT + task format
4. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, App Router, secrets via env
5. [`src/lib/claude.ts`](../../src/lib/claude.ts) — `identifyCards(imageUrl)` returns `{ cards: IdentifiedCard[] }`. Reads the image by public URL — Blob URLs qualify.
6. [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) — `searchCards({ name, setHint, number })` returns up to 10 candidates; `getOrFetchCard(id)` upserts the canonical row used by `inventory_cards.cardId`.
7. [`src/lib/schema.ts`](../../src/lib/schema.ts) — `inventory_cards` requires `inventoryId`, `cardId`, `condition`, `isFoil`, `isReverseHolo`, `photoUrl`; optional `notes`, `listedPriceCents`.
8. [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) — prompt contract + output shape
9. [`docs/services/pokemontcg.md`](../../docs/services/pokemontcg.md) — endpoints, response shape, cache window
10. [`src/app/CLAUDE.md`](../../src/app/CLAUDE.md) and [`src/lib/CLAUDE.md`](../../src/lib/CLAUDE.md) — per-dir invariants

## Constraints

- **Mobile-first capture.** The primary input is a phone camera — use `<input type="file" accept="image/*" capture="environment">` so iOS/Android opens the camera. Drag-and-drop / file-picker on desktop is a bonus, not the focus.
- **Blob upload from the client.** The `photoUrl` field is required on every `inventory_cards` row; the URL has to be publicly fetchable so Anthropic can pull it. Use `@vercel/blob` client uploads with a server-issued token. The `BLOB_READ_WRITE_TOKEN` env var is already wired (see `.env.example`).
- **Identify runs server-side.** Whether it's a Route Handler (`api/admin/identify`) or a Server Action, the call to `identifyCards()` happens on the server — `src/lib/claude.ts` is `server-only`.
- **One inventory exists.** There's currently no UI to create inventories; the seed script creates one. Reuse it. Multi-inventory is slice 8 (stretch).
- **Don't bypass `auth-actions.ts`.** Reuse the `(protected)` layout from slice 3; don't re-implement an auth check inside the upload action.
- **Lazy env reads stay lazy.** Don't `throw` on missing envs at module top level.

## Final shape

```
src/app/admin/(protected)/upload/
├── page.tsx                  # Server Component: forwards ?saved=N to UploadForm
├── UploadForm.tsx            # 'use client': camera input + resize + upload + identify result
├── CardPicker.tsx            # 'use client': per-card candidate picker + condition/foil edits
└── actions.ts                # 'use server': identifyAction + persistAction

src/app/api/admin/blob-upload-token/
└── route.ts                  # @vercel/blob handleUpload: gated by isAdmin()
```

User flow:

1. `/admin/upload` shows a capture button
2. User snaps a photo → browser resizes to ≤1600px long edge → uploads direct-to-Blob (server-issued one-shot token)
3. Server runs `identifyCards(url)` → up to 9 `IdentifiedCard`s
4. For each identified card: server calls `searchCards({ name, setHint, number })` → up to 10 candidates (`Promise.all`)
5. Client renders a per-card picker (candidate thumbnails + name + set + number + condition / foil overrides + skip)
6. User confirms picks; auto-selected when `confidence:"high"` + unique name+number match, otherwise manual
7. Server runs `getOrFetchCard(id)` then inserts one `inventory_cards` row per confirmed pick
8. Redirect to `/admin/upload?saved=N` with a HeroUI success chip (slice 5 swaps this for a redirect to the inventory list)

## Decisions made during planning

- **Server Action over Route Handler** for identify + persist (caller is our own client component; no non-Next.js consumer). A Route Handler is used only for the `@vercel/blob` upload-token endpoint, where the library's `handleUpload` requires a POST URL.
- **Expose multi-card photos** in the picker UI — one block per `IdentifiedCard`. Designing for single-card would forfeit `identifyCards`'s main feature.
- **Condition / foil finalized at the pick step**, pre-filled from the model's guesses. Slice 5's edit screen can still correct mistakes after the fact.
- **Auto-select when `confidence === "high"` AND exactly one candidate matches name+number.** Otherwise the top candidate is highlighted but unselected. User can always override.
- **Client-side resize to 1600px long edge** before Blob upload (`<canvas>` + `toBlob`). Big mobile-UX and Anthropic-cost win.
- **Failure modes split into a dedicated task (04)** so the happy-path PRs stay reviewable. Four modes covered: Blob upload failure, Anthropic throw, empty identify result, per-card "no candidates."
- **Single inventory** — pull the seed-created `inventories` row at insert time. Multi-inventory is slice 8.

## Tasks

| #   | File                                                       | One-line scope                                                                                     |
| --- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 01  | [`01-blob-upload-shell.md`](01-blob-upload-shell.md)       | `/admin/upload` page + camera input + client-side resize + Blob upload via server-issued token.    |
| 02  | [`02-identify-and-resolve.md`](02-identify-and-resolve.md) | `identifyAction` Server Action: `identifyCards` + per-card `searchCards`. Result rendered as JSON. |
| 03  | [`03-picker-and-persist.md`](03-picker-and-persist.md)     | `CardPicker` UI + `persistAction`: insert one `inventory_cards` row per confirmed pick.            |
| 04  | [`04-failure-states.md`](04-failure-states.md)             | Failure / empty / retry UX across upload + identify + picker. Closes the slice.                    |

Tasks are sequential — each builds on the previous PR's files.

## Next step

Execute the task files in order. Flip `ROADMAP.md` row 4 to ✅ with the four merge commits once task 04 ships.

## Out of scope for this slice

- Inventory list / edit / delete (slice 5)
- Marking cards sold (slice 6)
- Search & filter on the public catalog (slice 7)
- Creating new inventories (slice 8 stretch)
- Background re-identification of existing photos (we trust the user's confirmation; not worth automating)
- OCR'ing the collector number ourselves — Claude already does this in `identifyCards`
