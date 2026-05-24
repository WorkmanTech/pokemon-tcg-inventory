# Task 02 — Identify cards + resolve candidates

Once the photo lives in Blob, run Claude vision to identify the cards, then resolve each guess against pokemontcg.io to fetch up to 10 candidate matches per card.

After this PR, the upload page snaps → uploads → identifies → renders a JSON dump of the identified cards and their candidates. The picker UI comes in task 03; real failure UX in task 04.

## Decisions

- **Server Action, not Route Handler.** The caller is the upload page's own client component — a Server Action is simpler (no separate URL, no JSON marshalling boilerplate) and keeps `identifyCards()` server-side. The AGENT_INIT default applies.
- **One `searchCards` call per identified card, parallelized.** Up to 9 cards × one search = 9 round-trips. Latency budget is already 5-10s for Claude; +9 short pokemontcg.io fetches don't change perceived UX. Use `Promise.all`.
- **Typed result, not thrown errors.** Server Actions can throw, but a discriminated `{ photoUrl, results } | { error }` shape is easier for the client to render. Re-throwing forces an error boundary which is overkill here.
- **Defense-in-depth `isAdmin()` check.** The `(protected)` layout already guards the page, but Server Actions are reachable directly via POST regardless of UI — re-check inside the action.

## Files to add

| Path                                          | Purpose                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/upload/actions.ts` | `"use server"`. Exports `identifyAction(blobUrl: string): Promise<IdentifyActionResult>`. Calls `isAdmin()` (returns `{ error: "unauthorized" }` if not). Calls `identifyCards(blobUrl)`. `Promise.all`'s `searchCards()` per identified card. Returns `{ photoUrl, results: Array<{ guess: IdentifiedCard, candidates: PokemonTcgApiCard[] }> }`. Also exports the result type alias. |

## Files to change

| Path                                              | Change                                                                                                                                                                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/upload/UploadForm.tsx` | After a successful Blob upload, call `identifyAction(url)`. Show a loading state ("Identifying…") while it runs. Render the result as `<pre>{JSON.stringify(result, null, 2)}</pre>` for now (replaced by `<CardPicker>` in task 03). |

## Acceptance

- Upload a photo of a known Pokemon card → within ~10s, the page shows the identified card's name, set hint, number, and a JSON array of pokemontcg.io candidates
- Upload a photo of 3 cards in one shot → the page shows 3 result entries with their own candidates
- Upload a photo of something Claude won't identify (e.g., empty desk) → the page shows `{"photoUrl":"...","results":[]}` (the empty-state UX is task 04)
- The loading state is visible during the identify call; no double-clicks possible
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Picker UI / candidate selection (task 03)
- Persistence (task 03)
- Dedicated error / empty / retry UX (task 04)
- Caching the identify result across reloads (single-session is enough)

## Notes

- `searchCards` already AND's its inputs together. Pass `name`, `setHint`, and `number` when present; the q-string builder handles nulls.
- Use `Promise.all` (not `Promise.allSettled`). A single search failure should fail the whole identify so the user can retry — granular per-card error handling is task 04's per-row "no candidates" case, not "search threw."
- The action doesn't need `server-only` (the directive `"use server"` already ensures server execution); but importing `identifyCards` from `@/lib/claude` pulls in the `server-only` marker transitively, which is fine.
- Don't `redirect()` from this action — it returns data the client renders. Only the persist action in task 03 redirects.

## References

- [`src/lib/claude.ts`](../../src/lib/claude.ts) — `identifyCards`, `IdentifiedCard`, `IdentifyResult`
- [`src/lib/pokemontcg.ts`](../../src/lib/pokemontcg.ts) — `searchCards`, `PokemonTcgApiCard`
- [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) — prompt contract + output shape
- [`src/app/CLAUDE.md`](../../src/app/CLAUDE.md) → "Authorization lives in route code"
- Task 01 — `UploadForm.tsx` was created here; this task extends it
