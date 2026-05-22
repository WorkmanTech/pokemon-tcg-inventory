# Claude vision (card identification)

Photos uploaded by the admin are sent to Claude Sonnet 4.6 with a structured-output prompt; the model returns a JSON array of identified cards. The result feeds into a pokemontcg.io lookup for canonical resolution.

Client lives in [`src/lib/claude.ts`](../../src/lib/claude.ts).

## Why Claude vision

- **Multi-card in one shot.** A single photo of 1–9 cards is identified in one API call. The same call also returns a normalized bounding box per card, which the upload form uses to crop one image per card client-side before persisting — so each `inventory_cards` row ends up with its own tight photo.
- **Reads context, not just OCR.** Set symbols, foil patterns, edge-wear (condition hints) — all available to the model without any specialized pipeline.
- **Structured output.** Sonnet 4.6 is reliable at returning strict JSON when the prompt is explicit about the shape.

Alternatives we considered and rejected: Google Cloud Vision OCR (worse at set symbols + holo glare), specialized card-recognition vendors (more expensive, vendor lock-in).

## Model and parameters

|               | Value                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Model         | `claude-sonnet-4-6`                                                                                                         |
| `max_tokens`  | `2048`                                                                                                                      |
| `system`      | The identification prompt below, cache-controlled (`type: "ephemeral"`)                                                     |
| `tools`       | A single `report_identified_cards` tool with `strict: true` and a JSON Schema describing the output shape                   |
| `tool_choice` | `{ type: "tool", name: "report_identified_cards" }` — forces the model to call our tool exactly once                       |
| Temperature   | unset (uses default)                                                                                                        |

The system prompt is sent with `cache_control: { type: "ephemeral" }` so the second and subsequent calls hit Anthropic's prompt cache — important because the prompt is static and the photo URLs change.

## Output shape via tool use

The response shape is enforced by Anthropic, not by client-side parsing. The model is **forced** to call `report_identified_cards` (`tool_choice` + `strict: true`), and Anthropic validates `tool_use.input` against our JSON Schema server-side before returning. The client just reads `block.input` and casts to `IdentifyResult` — no `JSON.parse`, no fence-stripping, no zod.

This replaces the earlier prompt-only approach which asked for free-text JSON and was vulnerable to ` ```json ` fence variations, prose-mixed-with-JSON, and silent shape drift.

**Schema (full source in [`src/lib/claude.ts`](../../src/lib/claude.ts)):**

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
      "confidence": "high",
      "bbox": { "x": 0.05, "y": 0.02, "width": 0.42, "height": 0.96 }
    }
  ]
}
```

| Field                | Type                                    | Notes                                                                                                                                                                          |
| -------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `nameGuess`          | string                                  | Card name as printed (e.g. `Charizard ex`, `Pikachu V`).                                                                                                                       |
| `setHint`            | string \| null                          | Set name or symbol the model can read (e.g. `Obsidian Flames`, `swsh1`). Null if unreadable.                                                                                   |
| `numberGuess`        | string \| null                          | Collector number as printed (e.g. `199/197` or just `199`). Null if unreadable.                                                                                                |
| `isFoilGuess`        | bool                                    | Foil/holo on the artwork.                                                                                                                                                      |
| `isReverseHoloGuess` | bool                                    | Only the background is foil.                                                                                                                                                   |
| `conditionGuess`     | `"NM" \| "LP" \| "MP" \| "HP" \| "DMG"` | Edge / surface / corner wear assessment.                                                                                                                                       |
| `confidence`         | `"high" \| "medium" \| "low"`           | `high` if name + number both clear, `medium` if name sure but number unclear, `low` otherwise.                                                                                 |
| `bbox`               | `{ x, y, width, height }` (numbers)     | Tight rectangle around the card in normalized (0–1) coords. `(x, y)` is the top-left corner; `width`/`height` are positive. Used to crop one image per card on the client side. |

The TypeScript shape is exported as `IdentifyResult` / `IdentifiedCard` from `claude.ts`.

## Response parsing

The response is a `tool_use` content block: `message.content.find(b => b.type === "tool_use" && b.name === "report_identified_cards")`. Its `input` field is the validated payload — cast directly to `IdentifyResult`. If the tool block is missing (which shouldn't happen given `tool_choice` is forced) the client throws.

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

- **Tool block missing.** Should be impossible with forced `tool_choice`, but the client throws defensively if `message.content` has no matching `tool_use` block — surfaces as an "identify failed" UX with retry.
- **Identifies a non-Pokemon photo.** Sonnet may hallucinate plausible cards from non-Pokemon imagery. The tool schema guarantees shape but not factual accuracy. Mitigation: the admin reviews + confirms each card before insert. Don't auto-insert.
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
