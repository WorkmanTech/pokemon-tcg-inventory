# `src/components/` — Shared UI

Sync React components consumed by `src/app/` pages. None are client components today.

## Conventions

- **Sync, no data fetching.** Components here receive their data via props from a Server Component parent. This keeps them trivially testable with `@testing-library/react` + vitest — fixtures live in the test file rather than mocking the async page.
- **Mobile-first Tailwind.** Default styles target the smallest viewport; `sm:` / `md:` / `lg:` add wider-screen variants. Use `next/image` for remote photos; add the host to `next.config.ts` `images.remotePatterns` (currently `images.pokemontcg.io` + `*.public.blob.vercel-storage.com`).
- **Dark mode via `dark:` classes.** No theme provider — Tailwind reads `prefers-color-scheme` automatically.

## Map

- `Catalog.tsx` — grid container; renders an empty state when no entries.
- `CardTile.tsx` — single card display: image, name, set + number, copy count, suggested price (`formatPrice` from `@/lib/pricing`).

## See also

- `src/app/CLAUDE.md` — the pages that consume these components
- `src/lib/CLAUDE.md` — server-only data-fetching helpers and pricing utilities
