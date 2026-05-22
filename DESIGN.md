# Design system

This app uses **HeroUI v3** on top of **Tailwind CSS v4**. The goal is a clean, mobile-first, modern look that doesn't compete with the card art it's displaying. This document is the source of truth for future agents and contributors — read before adding UI.

## The contract in one sentence

Compose existing HeroUI components and the tokens below; reach for raw Tailwind utilities only for layout, never for color or radius.

---

## Stack

- **HeroUI v3** — component library. Headless primitives via `react-aria-components`, styled via `@heroui/styles` (a Tailwind v4-native stylesheet, not a plugin).
- **Tailwind v4** — utility CSS. Tokens are exposed as CSS variables on `:root` / `.dark` and surfaced as utilities through the `@theme` block in `@heroui/styles`.
- **next-themes** — controls the `.dark` class on `<html>` and powers the theme switcher. Default theme is `system`.
- **lucide-react** — icon library. The only icon library in use; do not add another.

Install footprint (don't redo these — just for reference):

```bash
npm i @heroui/react @heroui/styles next-themes lucide-react
```

`globals.css` is two imports:

```css
@import "tailwindcss";
@import "@heroui/styles";
```

Providers live in `src/app/providers.tsx` and wrap the app inside `RootLayout`. They're a client component because `next-themes` is.

---

## Tokens — use these names

HeroUI exposes a semantic palette through Tailwind utilities. **Always prefer the semantic token to a literal color.** Tokens flip automatically in dark mode.

### Color

| Utility                                   | Use for                                                     |
| ----------------------------------------- | ----------------------------------------------------------- |
| `bg-background` / `text-foreground`       | Page background and primary body text                       |
| `bg-surface` / `text-surface-foreground`  | Cards, sheets — anything elevated above the background      |
| `bg-surface-secondary`                    | Slightly more recessed surfaces (image wells, inset blocks) |
| `bg-overlay`                              | Modals, popovers, tooltips                                  |
| `text-muted`                              | Secondary text (descriptions, captions, counts)             |
| `bg-accent` / `text-accent-foreground`    | Brand accent and primary CTAs                               |
| `bg-accent-soft`                          | Subdued accent backgrounds (chips, hover hints)             |
| `bg-success` / `bg-warning` / `bg-danger` | Status — and their `*-soft` variants for chips              |
| `border-separator`                        | Dividers between sections                                   |
| `border-border`                           | Default borders on cards/inputs                             |

Do **not** write `text-zinc-500`, `bg-white`, `dark:bg-zinc-900`, etc. They bypass the theme.

### Radius

`rounded-sm` `rounded-md` `rounded-lg` `rounded-xl` `rounded-2xl` `rounded-3xl` — all derived from `--radius` (default `0.5rem`). Bumping that one variable rescales everything.

### Typography

- Default body: `var(--font-sans)` (Geist Sans, loaded by `next/font`).
- Mono: `var(--font-mono)` (Geist Mono).
- No additional font families. If you need a third font, propose it first.

---

## Components — what's allowed

Reach for HeroUI primitives. The ones already in use:

- `Card` (with `Card.Header`, `Card.Title`, `Card.Description`, `Card.Content`, `Card.Footer`) — variants: `default | secondary | tertiary | transparent`.
- `Chip` — colors: `accent | default | success | warning | danger`; variants: `primary | secondary | soft | tertiary`; sizes: `sm | md | lg`. Use `variant="soft"` for status badges (counts, availability), `variant="primary"` for emphasis.
- `Button` — props: `variant` (`primary | secondary | ghost | outline`), `size`, `isIconOnly`, `isDisabled`. Use `isIconOnly` + `aria-label` for icon-only buttons.

For new components, check `node_modules/@heroui/react/dist/components/` first. HeroUI v3 ships ~40 components (accordion, autocomplete, calendar, drawer, dropdown, form, modal, etc.). If something exists in HeroUI, do not build it from scratch.

There is **no `HeroUIProvider`** in v3 (unlike v2). Components work directly via React Aria.

---

## Layout rules

- **Mobile-first.** Default classes target the smallest viewport; `sm:` `md:` `lg:` add wider variants. No `max-` breakpoints.
- **Page shell.** `mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-10` is the canonical container — keep it consistent across routes.
- **Sticky glass header.** `SiteHeader` (in `src/components/`) is the chrome for every route — public and admin alike. `bg-background/70 backdrop-blur-md` over a `border-b border-separator/60`. Don't reinvent or fork — extend it.
- **Grid for collections.** `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4` is the catalog grid. Reuse for any card-grid view.

---

## Navigation

`SiteHeader` is the single source of nav chrome. It takes two props:

- `isAdmin` — show admin-only controls (nav links + Logout).
- `adminArea` — append ` · Admin` to the brand text when the user is inside `/admin/**`.

The header is structurally identical on every page; only those two flags change. Public catalog, admin dashboard, and admin upload all share the same logo, brand link, and theme toggle. Do not create a second header for an admin area or for any future surface.

### Nav items (admin)

Admin nav links live in `src/components/AdminNav.tsx` — a small client component that reads `usePathname()` to mark the active link with `aria-current="page"`. Add new admin sections by appending to the `ITEMS` array, not by handwriting more `<Link>`s in the header.

Visual treatment:

| State    | Classes                                                       |
| -------- | ------------------------------------------------------------- |
| Inactive | `text-muted hover:bg-surface-secondary hover:text-foreground` |
| Active   | `bg-surface-secondary text-foreground`                        |

All nav links share the same shape — `rounded-lg px-3 py-1.5 text-sm font-medium` — so switching between active and inactive never shifts layout. Don't reach for `Button variant="primary"` for nav items; primary is reserved for action CTAs (e.g., submitting a form), not navigation. Actions like Logout sit on the right side of the header, separated from the left-aligned nav cluster.

### Active-state rule

A nav item is "active" when:

- For the section root (`/admin`): `pathname === href` (exact match).
- For deeper sections: `pathname === href` OR `pathname.startsWith(href + "/")`.

This avoids the dashboard link looking active on every subpage. Mirror this rule when adding new sections.

### Mobile collapse

Below the `sm` breakpoint (640px), the inline nav cluster and the Logout button collapse into a right-side **Drawer** (`src/components/MobileNav.tsx`). Rules:

- The hamburger trigger (`Menu` icon, `isIconOnly` ghost Button) only renders for admin sessions and is hidden at `sm:` and up.
- The inline `<AdminNav />` and inline `<form action={logoutAction}>` are wrapped in `hidden sm:flex` / `hidden sm:block` so exactly one set is visible at any width.
- The drawer uses HeroUI's `Drawer` primitive with `placement="right"`, width `w-72 max-w-[80vw]`, and contains the same `ITEMS` list as `AdminNav` plus Logout in the footer. Active-state styling matches the desktop nav so the user's location reads identically in both layouts.
- The drawer auto-closes on route change (a `useEffect` watching `usePathname()` calls `state.close()`).
- The `ThemeToggle` stays visible at every viewport — it's not a nav item and doesn't belong in the drawer.

Don't build a second mobile menu somewhere else. New admin sections automatically inherit the mobile behavior by being added to `ADMIN_NAV_ITEMS` in `src/components/admin-nav-items.ts` — both `AdminNav.tsx` and `MobileNav.tsx` read from that list.

---

## Interaction

- **Hover lifts on cards.** `hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200`. Subtle, not bouncy.
- **Image zoom on parent hover.** Use `group` on the card; image gets `group-hover:scale-105 transition-transform duration-300`.
- **Focus rings are automatic.** HeroUI components ship with `--ring-offset-width` + `--color-focus` already configured. Don't override `focus:ring-*` unless you have a specific reason.
- **Motion-safe by default.** HeroUI respects `prefers-reduced-motion` automatically; don't add `motion-safe:` guards manually.

---

## Dark mode

- **Class strategy**, not media query. `<html>` gets `.dark` from `next-themes`.
- **System default.** First-time visitors get their OS preference. Toggle persists per browser.
- **Never write `dark:` overrides for colors.** Semantic tokens already flip. The only legitimate `dark:` use is for non-themable things like the icon swap in `ThemeToggle.tsx`.
- **Test both themes.** Any PR that adds UI must look right in both light and dark. Use the toggle in the header — don't rely on devtools-forced themes.

---

## Iconography

- **Source:** `lucide-react`. ~1,500 outline icons, tree-shakeable.
- **Size:** `h-4 w-4` for in-button icons, `h-5 w-5` for standalone affordances. Never larger than `h-6` in the chrome.
- **Color:** inherits via `currentColor`. Set `text-*` on the parent.
- **Accessibility:** if an icon is the entire affordance, the parent needs `aria-label`. If it's decorative beside text, mark the icon `aria-hidden`.

---

## Do / don't

**Do**

- Use semantic tokens (`bg-surface`, `text-muted`) everywhere.
- Compose HeroUI primitives instead of building custom equivalents.
- Keep the grid container in `Catalog.tsx` — it's the canonical responsive pattern.
- Add `"use client"` only on the leaf that actually needs it (e.g., `ThemeToggle.tsx`), never on the page.

**Don't**

- Hardcode `zinc`/`gray`/`slate` color classes.
- Add a second icon library, animation library, or component library.
- Wrap children in extra divs to apply theme styles — the tokens flip on their own.
- Use `dark:bg-*` for color overrides; only use `dark:` for non-color visual swaps (e.g., a sun vs. moon icon).

---

## Files in this system

- `src/app/globals.css` — Tailwind + HeroUI imports.
- `src/app/providers.tsx` — `ThemeProvider` (client).
- `src/app/layout.tsx` — root layout; mounts `Providers`, applies `bg-background text-foreground`.
- `src/components/SiteHeader.tsx` — sticky glass header (server component); takes `isAdmin` + `adminArea` props.
- `src/components/AdminNav.tsx` — admin nav links with active-state styling (client; uses `usePathname`).
- `src/components/MobileNav.tsx` — hamburger + right-side `Drawer` for admin nav under `sm` (client).
- `src/components/ThemeToggle.tsx` — light/dark switch (client; uses `next-themes`).
- `src/components/CardTile.tsx` — single card cell. Reference implementation of the Card + Chip pattern.
- `src/components/Catalog.tsx` — grid container + empty state.

When in doubt, mirror these files' patterns rather than introducing a new one.
