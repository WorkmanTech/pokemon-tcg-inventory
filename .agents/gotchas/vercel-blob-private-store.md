---
topic: vercel-blob-private-store
last_verified: 2026-05-21
source: observation during slice 4 photo upload setup
related:
  - .claude/rules/architecture.md
  - docs/services/claude-vision.md
---

# Vercel Blob: public vs private store access

Three closely-related failure modes that surface during local Blob upload setup. All three present as opaque browser-console errors that point away from the real cause.

## Gotchas

### "CORS Missing Allow Origin" usually means a private store

When `@vercel/blob/client`'s `upload({ access: "public", ... })` hits a Vercel Blob store that was created with **private** access, the PUT to `https://vercel.com/api/blob/?pathname=...` returns HTTP 400 with **no CORS headers**. The browser surfaces this as:

> Cross-Origin Request Blocked: ... (Reason: CORS header 'Access-Control-Allow-Origin' missing). Status code: 400.

That's a misdirection — there is no CORS bug. Vercel rejects the request at the edge before CORS headers are attached. The Network tab's Response body for the failed PUT contains the real error:

```json
{
  "error": {
    "code": "bad_request",
    "message": "Cannot use public access on a private store. The store is configured with private access."
  }
}
```

**Fix:** create the store as **public** in the Vercel dashboard. Public is required for this app because Anthropic's vision API fetches the image by URL (see `docs/services/claude-vision.md` → "Image URL requirements"). Public blob URLs use an unguessable random suffix so they're effectively read-restricted.

### `store_not_found` after recreating the store

Deleting and recreating a Blob store mints a new `BLOB_READ_WRITE_TOKEN`. The old token in `.env.local` will now hit a non-existent store:

```json
{ "error": { "code": "store_not_found", "message": "Store not found" } }
```

**Fix:** re-copy the token from the new store's `.env` tab. Then **restart `npm run dev`** — Next loads `.env.local` once at startup; mid-run edits aren't picked up.

### The token endpoint succeeding doesn't mean the upload will

When debugging "upload failed" reports, a 200 from `/api/admin/blob-upload-token` with a clean `clientToken` is necessary but not sufficient. The actual failure usually happens on the subsequent PUT to `vercel.com/api/blob/...`. Always inspect the PUT request's Response tab — the browser console's CORS error is masking a structured JSON error body there.

## Key references

- `src/app/api/admin/blob-upload-token/route.ts` — token issuer; `access` mode is determined by the store, not by this route
- `src/app/admin/(protected)/upload/UploadForm.tsx` → `upload(..., { access: "public", ... })` — client call
- `.env.example` → `BLOB_READ_WRITE_TOKEN` — store binding
- `docs/services/claude-vision.md` → "Image URL requirements" — why we need a public store
