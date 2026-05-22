# Task 04 — Failure states + polish

Wire UI affordances for the four failure modes the upload + identify flow can hit. Without this PR the happy path works but every off-path leaves the user looking at a spinner or a generic 500.

This is the slice's closing PR — after it lands, flip `ROADMAP.md` row 4 to ✅ with the merge commits.

## Failure modes covered

| Mode                                    | Where                    | UX                                                                                                                                                                                       |
| --------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Blob upload fails                       | Client (during `upload`) | Replace the upload progress with an inline error + a "Retry" button. Preserve any existing selected file so the user doesn't have to re-pick.                                            |
| Anthropic throws (5xx, network, parse)  | `identifyAction` server  | Action returns `{ error: "..." }`. UploadForm renders the error + a "Try again" button that re-runs identify on the *same* Blob URL — no re-upload needed.                              |
| `identifyCards` returns `cards: []`     | `identifyAction` server  | Action returns `{ photoUrl, results: [] }`. UploadForm renders an empty state ("No Pokémon cards detected in this photo") with options to retry identify or upload a different photo.    |
| `searchCards` returns `[]` for one card | Per-row in `CardPicker`  | Render that row as "Couldn't match `{nameGuess}` in the catalog" with skip checked and disabled. No candidates to choose. Submit ignores the row.                                        |

## Files to change

| Path                                              | Change                                                                                                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/admin/(protected)/upload/UploadForm.tsx` | Track upload-error and identify-error state separately; render the corresponding affordance for each. "Retry identify" re-invokes the action with the existing URL — it is not a re-upload.                  |
| `src/app/admin/(protected)/upload/CardPicker.tsx` | For any `result` where `candidates.length === 0`, render the "couldn't match" row, force `skip = true`, and disable the controls. Persist submit excludes it.                                                |
| `src/app/admin/(protected)/upload/actions.ts`     | Wrap `identifyCards` and the `searchCards` `Promise.all` in try/catch. Return `{ error: <human-readable string> }` rather than letting the action throw. Log the raw error server-side via `console.error`.  |

## Acceptance

- Force a Blob upload failure (e.g., DevTools throttle to offline mid-upload) → inline error renders with a "Retry" button; clicking retry re-attempts the upload using the already-selected file
- Force an Anthropic throw (set `ANTHROPIC_API_KEY=invalid` locally) → identify result shows the error message + a "Try again" button; clicking re-runs identify on the same Blob URL with no second upload
- Snap a photo of a blank surface → "No Pokémon cards detected" state; user can retry identify or pick a new photo
- Upload a photo of a card whose `nameGuess` returns no pokemontcg.io match → picker shows that row as "Couldn't match — skipped"; submitting succeeds with the other rows; only the matched rows hit the DB
- All error / empty copy uses HeroUI semantic tokens (`text-danger`, `text-muted`); no raw `red-500` / `gray-500` literals
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- `ROADMAP.md` row 4 flipped to ✅ with the four merge commits

## Out of scope

- Retry with exponential backoff (one manual retry is enough)
- Persisting upload state across reloads (single-session is fine)
- A "report this photo" feedback hook (over-engineering for a single-admin app)
- Optimizing the loading-state animation beyond a HeroUI spinner
- Background re-identification of already-uploaded photos (covered by AGENT_INIT "out of scope")

## Notes

- The "retry identify on the same URL" affordance is the main value-add here: an Anthropic 5xx shouldn't force the user to re-upload several MB of photo data.
- Empty-cards (Claude returned `[]`) is rare in practice but trivial to hit during dev (snap your desk). Worth an explicit state so it doesn't look like a bug.
- The per-row "no candidates" case is the most common real-world miss: Claude reads a misspelled name or a number pokemontcg.io doesn't index. Skipping cleanly is better than blocking the whole submit.
- HeroUI `Spinner` is the loading affordance; use `Button isDisabled isLoading` while either action is in flight.

## References

- [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) → "Failure modes"
- [`docs/services/pokemontcg.md`](../../docs/services/pokemontcg.md) → "Failure modes"
- Task 02 — `identifyAction` was created here; this task adds error handling around its internals
- Task 03 — `CardPicker` was created here; this task adds the per-row no-match path
