---
topic: anthropic-tool-strict-schema
last_verified: 2026-05-21
source: observation while wiring slice 4 identify flow (400 from messages.create)
related:
  - docs/services/claude-vision.md
  - src/lib/claude.ts
---

# Anthropic `tools[].strict: true` requires `additionalProperties: false` on every nested `object`

When a tool definition opts into strict schema validation (`strict: true` on
the `Tool` object), the Anthropic API enforces JSON-Schema-2020 strict-object
rules at request-validation time. Every `type: "object"` schema anywhere in
the tool's `input_schema` — top level, array items, nested properties —
**must** include `additionalProperties: false`. Without it the API rejects
the request with HTTP 400:

```json
{
  "type": "error",
  "error": {
    "type": "invalid_request_error",
    "message": "tools.0.custom: For 'object' type, 'additionalProperties' must be explicitly set to false"
  }
}
```

The error path (`tools.0.custom`) points at the **failing tool**, not the
failing object inside it. If the schema has nested objects (e.g. `items` of
an array), each one needs the flag separately.

## Right shape (mirrors `src/lib/claude.ts`)

```ts
const IDENTIFY_TOOL: Anthropic.Tool = {
  name: "report_identified_cards",
  description: "...",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false, // outer object
    required: ["cards"],
    properties: {
      cards: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false, // <-- each array item too
          required: [...],
          properties: { /* ... */ },
        },
      },
    },
  },
};
```

## Why bother with `strict: true`

Strict mode gives you server-side validation that the model's `tool_use` reply
conforms to the schema (so callers can cast `toolUse.input as IdentifyResult`
without a runtime parser). Without `strict`, the model is free to omit
required fields or add extras, and the SDK won't warn. The tradeoff is that
the up-front schema is more constrained — `additionalProperties: false` on
every object is the price of admission.

If you're tempted to drop `strict: true` to dodge the constraint, prefer
adding the flag — losing the model-output guarantee is a worse trade than
typing two extra characters per object.

## Key references

- `src/lib/claude.ts:48-78` — `IDENTIFY_TOOL` definition, the working pattern
- `docs/services/claude-vision.md` — prompt + tool contract
- Anthropic tool-use docs: https://docs.anthropic.com/en/docs/build-with-claude/tool-use
