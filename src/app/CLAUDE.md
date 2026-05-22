# `src/app/` — App Router routes

Route segments, page components, layouts, and (eventually) route handlers.

## Conventions specific to this dir

- **Pages are async Server Components.** Data fetching happens via `await` directly in the page function — no `useEffect`, no client-side fetching, no SWR. Add `"use client"` only when there's genuine browser-only interaction (form handlers, the photo capture input, drag-drop). Even then, keep the client component a leaf and let a Server Component parent pass it data.
- **Authorization lives in route code, not in lib helpers.** A `/admin/**` route handler will call `await isAdmin()` from `@/lib/auth` and redirect/401 on its own. Lib functions trust their callers.
- **Revalidation by export.** Public routes use `export const revalidate = N` for the page-level cache TTL — don't sprinkle `fetch(..., { next: { revalidate } })` per call when the page-level setting works.

## Map

- `page.tsx` — public catalog at `/`. Async Server Component; calls `getPublicCatalog()` from `@/lib/inventory`; `revalidate = 60`.
- `layout.tsx` — root layout, Geist fonts, page metadata.
- `globals.css` — Tailwind v4 entry + CSS custom properties for light/dark.
- `page.test.tsx` — vitest. Tests the sync `<Catalog>` component (not the async page) with synthetic fixtures — see `src/components/CLAUDE.md`.

## Planned routes (not yet implemented)

- `admin/login` — sets the signed admin cookie via `@/lib/auth`
- `admin/upload` — mobile-first photo capture → Vercel Blob → `/api/admin/identify`
- `admin/inventory` — manage rows: edit condition, override price, mark sold
- `api/admin/identify` — Route Handler that runs `identifyCards()` from `@/lib/claude` and resolves against pokemontcg.io
- `api/cron/refresh-prices` — Vercel cron daily refresh of cached card prices

## See also

- `src/lib/CLAUDE.md` — what's importable and which modules carry `server-only`
- `src/components/CLAUDE.md` — sync render components consumed by pages here
- [`../../.agents/gotchas/react-19-transition-view-transition-toast.md`](../../.agents/gotchas/react-19-transition-view-transition-toast.md) — don't queue HeroUI toasts from inside React 19 `startTransition` / `useTransition` — the view-transition wrap throws `InvalidStateError` in dev
