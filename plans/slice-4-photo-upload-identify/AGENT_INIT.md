# Slice 4 — Photo upload + identify

You're picking up the fourth slice. Goal: an authenticated admin takes (or uploads) a photo of one or more Pokemon cards on their phone, the app uploads it to Vercel Blob, runs Claude vision to identify each card, resolves each guess to a canonical card from pokemontcg.io, and (after the user confirms the matches) inserts one `inventory_cards` row per physical copy pointing at the Blob URL.

This is the meatiest slice in the roadmap — it's where the app stops being a static catalog and becomes useful. Expect to spend real planning time on the multi-step flow before writing code.

## Status

**🟡 Not yet planned in detail.** Task files don't exist yet. Your first job is to plan the slice into numbered, single-PR tasks under this directory, then execute them.

**Depends on:** Slice 3 (admin auth shell) — every route added here must live under `/admin/(protected)/...`.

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

## Likely shape

Final exact shape is yours to decide during planning — this is the rough sketch.

```
src/app/admin/(protected)/upload/
├── page.tsx                  # Server Component: capture + form to submit
├── UploadForm.tsx            # 'use client': camera input + preview + progress
└── actions.ts                # Server Actions: identify, persist confirmed picks

src/app/api/admin/identify/    # alternative to actions.ts — Route Handler
└── route.ts
```

User flow (rough):

1. `/admin/upload` shows a capture input
2. User picks/snaps a photo → client uploads to Blob (returns a public URL)
3. Server runs `identifyCards(url)` → up to 9 `IdentifiedCard`s
4. For each identified card: server calls `searchCards({ name, setHint, number })` → up to 10 candidates
5. Client renders a per-card picker (candidate card art + name + set + number)
6. User confirms picks (or skips bad ones) and fills in any missing fields the model couldn't guess confidently
7. Server inserts one `inventory_cards` row per confirmed pick (running `getOrFetchCard(id)` first to upsert the canonical `cards` row)
8. Redirect to the inventory list (slice 5) — for slice 4, redirect back to `/admin/upload` with a success indicator

## Open questions to resolve when planning

These don't have right answers yet — decide before writing tasks, capture the decision in the task file.

- **Server Action vs Route Handler** for the identify call. Actions are simpler from a Server Component form; the route handler is needed only if a non-Next.js client is going to call it. Default to Server Action unless you find a reason.
- **Where does condition / foil get finalized?** The model guesses them, but they're not always right. Either (a) the upload-confirm step lets the user override before insert, or (b) insert with the model's guess and let slice 5's edit screen fix it. Pick one — don't build both.
- **Disambiguating matches.** `searchCards` can return multiple candidates (e.g., same card across reprints). Default: show top 3-5 candidates and let the user click the right one. If the model's `confidence: "high"` and exactly one candidate matches name + number + set, auto-pick — but make sure the user can still override.
- **Multi-card photos vs one-photo-per-card.** `identifyCards` already returns up to 9 per shot. Decide whether the UI exposes this (one photo → grid of picks) or quietly only uses the first result. Multi is more useful but harder to design.
- **Image preprocessing.** Compress / resize before Blob upload? Phones produce ~5MB shots. Vercel Blob handles them fine, but smaller images mean cheaper Anthropic vision calls. Probably worth a `canvas`-based resize down to 1600px on the long edge.
- **Failure modes.** What if `identifyCards` returns `cards: []`? What if Anthropic 5xx's mid-flow? What if Blob upload fails partway? Each one needs a UI state — list them when planning so they don't become surprise bugs.

## Next step

Once you've read the above and resolved the open questions, write numbered task files (`01-…md`, `02-…md`, …) following [`plans/README.md`](../README.md) conventions. Each task should be one mergeable PR. Likely 3-5 tasks: Blob client setup, identify-then-search backend, picker UI, persistence, polish.

Then execute them in order, flipping the ROADMAP row to ✅ with merge commits once the slice ships.

## Out of scope for this slice

- Inventory list / edit / delete (slice 5)
- Marking cards sold (slice 6)
- Search & filter on the public catalog (slice 7)
- Creating new inventories (slice 8 stretch)
- Background re-identification of existing photos (we trust the user's confirmation; not worth automating)
- OCR'ing the collector number ourselves — Claude already does this in `identifyCards`
