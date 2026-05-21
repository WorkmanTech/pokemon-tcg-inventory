# Slice 3 — Admin auth shell

You're picking up the third slice. Goal: an admin can log in, lands on a placeholder `/admin` dashboard, and can log out. Every future admin slice (`/admin/upload`, `/admin/inventory`, …) slots under this same `/admin/*` tree.

## Before you start

Read in this order:

1. [`ROADMAP.md`](../../ROADMAP.md) — row 3 + the "Slice contents → Slice 3" section
2. [`.claude/rules/architecture.md`](../../.claude/rules/architecture.md) — server-first, App Router only, secrets via env
3. [`src/lib/auth.ts`](../../src/lib/auth.ts) — `checkPassword`, `login`, `logout`, `isAdmin`. The primitives this slice wires into routes; don't re-implement.
4. [`src/lib/CLAUDE.md`](../../src/lib/CLAUDE.md) and [`src/app/CLAUDE.md`](../../src/app/CLAUDE.md) — per-directory invariants

## Constraints

- **Pages are async Server Components.** Server Actions for the form submits; no client-side fetching. `"use client"` only if you have a concrete reason.
- **Login lives at `/admin/login` and is itself unprotected.** Everything else under `/admin/*` is gated. The route-group trick (`src/app/admin/(protected)/`) keeps the URLs clean while letting the guard wrap only protected pages.
- **No public-`/` "Admin" link in this slice.** Don't touch `src/app/page.tsx`. We'll revisit in slice 6 polish.
- **Login form styling matches the catalog header.** Reuse the type scale, neutral zinc palette, and spacing from `src/app/page.tsx` / `src/components/Catalog.tsx` so the login page feels like the same app.
- **Lazy env reads stay lazy.** `src/lib/auth.ts` already reads `ADMIN_PASSWORD` / `COOKIE_SECRET` inside functions, not at top level. Don't add module-top-level env reads anywhere.

## Final shape

```
src/app/admin/
├── layout.tsx                  # pass-through; just establishes the segment
├── (protected)/
│   ├── layout.tsx              # await isAdmin(); redirect('/admin/login') if false; renders header with logout button
│   └── page.tsx                # placeholder dashboard
├── login/
│   └── page.tsx                # form; redirects to /admin if already authenticated
└── auth-actions.ts             # 'use server' — loginAction(formData) + logoutAction()
```

## Tasks

| #   | File                                             | One-line scope                                                      |
| --- | ------------------------------------------------ | ------------------------------------------------------------------- |
| 01  | [`01-protected-shell.md`](01-protected-shell.md) | Route group + guarded layout + placeholder dashboard. No login yet. |
| 02  | [`02-login-flow.md`](02-login-flow.md)           | Login page + `loginAction`. End-to-end happy path works.            |
| 03  | [`03-logout.md`](03-logout.md)                   | `logoutAction` + header button in the protected layout.             |

Tasks are sequential — 02 depends on 01's layout existing; 03 depends on 02's `auth-actions.ts` file.

## Out of scope for this slice

- Rate-limiting on the login form (single admin, low traffic)
- "Remember me" toggle (week-long cookie is the only mode)
- "Admin" link on the public catalog header
- Any actual admin features (upload, inventory list) — those start in slice 4
- Tests for `src/lib/auth.ts` internals (already exercised by being load-bearing in every protected route)

## Acceptance for the slice

When all three tasks are merged:

- `npm run typecheck && npm run lint && npm run test:run && npm run build` are clean
- Manual walk-through in a browser: visit `/admin` while logged out → bounced to `/admin/login` → submit correct password → land on `/admin` → click Logout → bounced to `/` and revisiting `/admin` bounces back to login
- Wrong password re-renders the login form with a visible error
- `ROADMAP.md` row 3 flipped to ✅ with the merge commits
