# Claude vision (card identification)

Photos uploaded by the admin are sent to Claude Sonnet 4.6 with a structured-output prompt; the model returns a JSON array of identified cards. The result feeds into a pokemontcg.io lookup for canonical resolution.

Client lives in [`src/lib/claude.ts`](../../src/lib/claude.ts).

## Why Claude vision

- **Multi-card in one shot.** A single photo of 1–9 cards is handled in one API call; no per-card cropping required.
- **Reads context, not just OCR.** Set symbols, foil patterns, edge-wear (condition hints) — all available to the model without any specialized pipeline.
- **Structured output.** Sonnet 4.6 is reliable at returning strict JSON when the prompt is explicit about the shape.

Alternatives we considered and rejected: Google Cloud Vision OCR (worse at set symbols + holo glare), specialized card-recognition vendors (more expensive, vendor lock-in).

## Model and parameters

|              | Value                                                                   |
| ------------ | ----------------------------------------------------------------------- |
| Model        | `claude-sonnet-4-6`                                                     |
| `max_tokens` | `2048`                                                                  |
| `system`     | The identification prompt below, cache-controlled (`type: "ephemeral"`) |
| Temperature  | unset (uses default)                                                    |

The system prompt is sent with `cache_control: { type: "ephemeral" }` so the second and subsequent calls hit Anthropic's prompt cache — important because the prompt is static and the photo URLs change.

## Prompt contract

The exact prompt is in [`src/lib/claude.ts`](../../src/lib/claude.ts). Summary:

**Input.** One image (URL) plus a tiny user-message instruction ("Identify the Pokemon cards in this photo. Respond with JSON only.").

**Required output.** A JSON object with a single `cards` array, ordered left-to-right, top-to-bottom from the photo:

```json
{
  "cards": [
    {
      "nameGuess": "Charizard ex",
      "setHint": "Obsidian Flames",
      "numberGuess": "199/197",
      "isFoilGuess": true,
      "isReverseHoloGuess": false,
      "conditionGuess": "NM",
      "confidence": "high"
    }
  ]
}
```

| Field                | Type                                    | Notes                                                                                          |
| -------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `nameGuess`          | string                                  | Card name as printed (e.g. `Charizard ex`, `Pikachu V`).                                       |
| `setHint`            | string \| null                          | Set name or symbol the model can read (e.g. `Obsidian Flames`, `swsh1`). Null if unreadable.   |
| `numberGuess`        | string \| null                          | Collector number as printed (e.g. `199/197` or just `199`). Null if unreadable.                |
| `isFoilGuess`        | bool                                    | Foil/holo on the artwork.                                                                      |
| `isReverseHoloGuess` | bool                                    | Only the background is foil.                                                                   |
| `conditionGuess`     | `"NM" \| "LP" \| "MP" \| "HP" \| "DMG"` | Edge / surface / corner wear assessment.                                                       |
| `confidence`         | `"high" \| "medium" \| "low"`           | `high` if name + number both clear, `medium` if name sure but number unclear, `low` otherwise. |

The TypeScript shape is exported as `IdentifyResult` / `IdentifiedCard` from `claude.ts`.

## Response parsing

The client strips ` ```json ` fences (Claude sometimes wraps JSON in fences) and `JSON.parse`s the result. There's no zod / runtime schema validation today — if Claude returns unexpected shape we'd throw at use site. **Worth adding** before the identify flow is wired into production.

## Cost shape

Approximate per-photo cost as of 2026-05 pricing (verify before any cost-sensitive scaling):

| Component     | ~Tokens                    | ~Cost (Sonnet 4.6)                |
| ------------- | -------------------------- | --------------------------------- |
| Image         | 1500 / image (≈ 1024×1024) | factored into input cost          |
| System prompt | 300                        | cached after first call → 90% off |
| User message  | 30                         | full cost                         |
| Output        | 200 / card                 | full cost                         |

Order of magnitude: **a couple of cents per multi-card photo**. Personal-use volume is fine; if this ever serves multiple users, batch the prompt or move to a cheaper extraction path.

Prompt caching saves the bulk of the per-call system prompt cost — make sure the system prompt is sent verbatim every call. Don't interpolate values into it.

## Failure modes

- **Malformed JSON.** Claude wraps output in ` ```json ` fences inconsistently. The client strips them with a regex; if the model returns prose, `JSON.parse` throws. Surface to the admin with the raw response so they can retry.
- **Identifies a non-Pokemon photo.** Sonnet may hallucinate. Mitigation: the admin reviews + confirms each card before insert. Don't auto-insert.
- **Wrong set hint.** Set symbols are small and similar across older sets — `setHint` is a hint, not gospel. The pokemontcg.io resolution step does the actual disambiguation.
- **Image URL unreachable.** Anthropic fetches the image from the URL we send. If we send a Vercel Blob URL with restricted access, the call fails. Always use public blob URLs (the default `put()` behavior).

## Image URL requirements

Anthropic's servers must be able to fetch the image. Today's flow:

1. Admin's browser uploads to Vercel Blob with `addRandomSuffix: true` (planned in slice 4).
2. Vercel Blob returns a public URL on `*.public.blob.vercel-storage.com`.
3. That URL is sent in the `image` content block.

Public blob URLs are unguessable in practice but technically world-readable. If photos are ever sensitive, we'd swap to base64-inlined data URLs (heavier) or a short-lived signed URL.

## Environment

| Variable            | Required | Where it comes from          |
| ------------------- | -------- | ---------------------------- |
| `ANTHROPIC_API_KEY` | yes      | Anthropic console → API keys |

Read lazily — the client is constructed on first call, not at module load, so missing-env builds don't crash. `src/lib/claude.ts` has the `server-only` marker so the key can't accidentally leak to a client bundle.

## See also

- [`src/lib/claude.ts`](../../src/lib/claude.ts) — implementation
- [`services/pokemontcg.md`](pokemontcg.md) — the canonical-resolution step the identify result feeds into
- [Anthropic Claude API docs](https://docs.anthropic.com/) — vision + prompt caching
