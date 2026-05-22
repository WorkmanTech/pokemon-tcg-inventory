# `src/components/` — Shared UI

Sync React components consumed by `src/app/` pages. None are client components today.

## Conventions

- **Sync, no data fetching.** Components here receive their data via props from a Server Component parent. This keeps them trivially testable with `@testing-library/react` + vitest — fixtures live in the test file rather than mocking the async page.
- **Mobile-first Tailwind.** Default styles target the smallest viewport; `sm:` / `md:` / `lg:` add wider-screen variants. Use `next/image` for remote photos; add the host to `next.config.ts` `images.remotePatterns` (currently `images.pokemontcg.io` + `*.public.blob.vercel-storage.com`).
- **HeroUI v3 + semantic tokens.** Reach for HeroUI primitives (`Card`, `Chip`, `Button`, …) over hand-rolled equivalents, and use the semantic tokens (`bg-surface`, `text-muted`, `bg-accent`, …) rather than literal palette classes. The full system, tokens, and do/don't list is in [`../../DESIGN.md`](../../DESIGN.md) — read it before adding UI.
- **Dark mode via the `.dark` class.** `next-themes` toggles it on `<html>`; tokens flip automatically. Don't write `dark:bg-*` for color overrides — the only legitimate `dark:` use is for non-color swaps (e.g., the sun/moon icon in `ThemeToggle`).

## Map

- `Catalog.tsx` — grid container; renders an empty state when no entries.
- `CardTile.tsx` — single card display built on HeroUI `Card` + `Chip`: image, name, set + number, suggested price, copy-count chip.
- `SiteHeader.tsx` — sticky glassmorphism header with brand mark + `ThemeToggle`. Server component.
- `ThemeToggle.tsx` — client component; light/dark switch via `next-themes`. Lucide `Sun`/`Moon` icons swapped with `dark:hidden` / `hidden dark:block` (no JS hydration guard needed).

## See also

- [`../../DESIGN.md`](../../DESIGN.md) — design system: tokens, components, do/don't
- [`../../.agents/gotchas/heroui-drawer-composition.md`](../../.agents/gotchas/heroui-drawer-composition.md) — HeroUI Drawer / React Aria overlay nesting + sizing rules (transfers to future Modal/Popover work)
- `src/app/CLAUDE.md` — the pages that consume these components
- `src/lib/CLAUDE.md` — server-only data-fetching helpers and pricing utilities
