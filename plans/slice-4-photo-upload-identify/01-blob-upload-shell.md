# Task 01 — Mobile capture + Blob client upload

Set up `/admin/upload` so a logged-in admin can take or pick a photo on their phone and have it land in Vercel Blob with a public URL. No identification or DB writes yet — this task only proves the upload path end-to-end.

After this PR, navigating to `/admin/upload` shows a capture button; tapping it on iOS/Android opens the rear camera; the selected image is resized in the browser, uploaded to Blob, and the resulting public URL is shown on the page as a temporary debug surface (task 02 replaces it with the identify flow).

## Decisions

- **Server-issued upload token, browser-direct upload.** Use `@vercel/blob`'s `handleUpload` pattern: the client calls `upload()` which POSTs to a Route Handler; the handler authenticates the admin and returns a one-shot client token; the browser then PUTs the bytes straight to Blob storage. Keeps multi-MB uploads out of the Next runtime.
- **Client-side resize before upload.** Phone shots are 4-5MB; resize to 1600px on the long edge via `<canvas>` + `toBlob({ type: "image/jpeg", quality: 0.85 })`. Cuts uploads to ~400KB, cuts Anthropic per-image cost, faster mobile UX. Use `createImageBitmap(file, { imageOrientation: "from-image" })` so EXIF rotation is handled by the browser, not by us.
- **`addRandomSuffix: true` (default).** Photos are never re-uploaded with the same filename; we want unguessable URLs so they're effectively read-restricted while still being publicly fetchable by Anthropic.

## Files to add

| Path                                              | Purpose                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/(protected)/upload/page.tsx`       | Server Component. Renders `<UploadForm />` inside the standard page shell. Heading + brief one-line copy ("Take a photo of one or more cards. We'll identify them.").                                                                                                                                                                   |
| `src/app/admin/(protected)/upload/UploadForm.tsx` | `"use client"`. Holds the `<input type="file" accept="image/*" capture="environment">`, the resize routine, the `upload()` call, and progress state. On success, renders the returned public URL in a small debug block (replaced in task 02).                                                                                          |
| `src/app/api/admin/blob-upload-token/route.ts`    | Route Handler. POST only. Calls `await isAdmin()` and returns 401 if false. Otherwise returns `handleUpload({ token, request, onBeforeGenerateToken })` from `@vercel/blob/client`. Reads `BLOB_READ_WRITE_TOKEN` inside the callback, never at module top level. `onBeforeGenerateToken` restricts the upload to `image/*` MIME types. |

## Acceptance

- Visit `/admin/upload` logged out → bounced to `/admin/login` (proves it's under `(protected)`)
- Visit logged in → form renders with a single "Take a photo" affordance
- iOS Safari: tapping the button opens the rear camera; desktop Chrome: opens the file picker (the `capture` attribute is ignored gracefully)
- Selecting a photo → preview appears → resize completes → Blob URL shown in the debug block
- Cancelling the picker leaves the form in its initial state
- The token route returns 401 to an unauthenticated POST
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean
- Manual mobile QA: snap a photo on a phone, open the resulting URL in a new tab, confirm it serves a ≤1600px JPEG

## Out of scope

- Identification (task 02)
- Picker UI + persistence (task 03)
- Error states beyond a generic "upload failed" message (task 04 wires real recovery)
- Drag-and-drop on desktop (not required; the capture input is the primary path)

## Notes

- `@vercel/blob` is already in `package.json`. Import client helpers from `@vercel/blob/client`, server helpers from `@vercel/blob`.
- `BLOB_READ_WRITE_TOKEN` is already in `.env.example`. The token route reads it lazily; don't add a module-top-level `throw` if it's missing.
- The resize routine is straightforward but easy to get wrong on EXIF orientation. `createImageBitmap(file, { imageOrientation: "from-image" })` handles that.
- The "debug block" rendering the Blob URL is throwaway scaffolding — task 02 swaps it for the identify call.
- No new HeroUI components needed beyond `Button` (and maybe a `Card` wrapper for the form). Follow `DESIGN.md` for tokens; no raw color classes.

## References

- [`docs/services/claude-vision.md`](../../docs/services/claude-vision.md) → "Image URL requirements" — why the Blob URL must be public
- [`.env.example`](../../.env.example) — `BLOB_READ_WRITE_TOKEN`
- [Vercel Blob client uploads](https://vercel.com/docs/storage/vercel-blob/client-upload) — `handleUpload` + `upload` pattern
- [`src/lib/auth.ts`](../../src/lib/auth.ts) — `isAdmin()` for the token route
- [`DESIGN.md`](../../DESIGN.md) — HeroUI primitives + semantic tokens
