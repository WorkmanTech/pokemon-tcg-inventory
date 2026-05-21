# Task 01 — Protected `/admin` shell

Establish the route group and the auth guard. After this PR, hitting `/admin` while logged out redirects to `/admin/login` (which is still a 404 — task 02 builds it). Logged-in users see a placeholder dashboard.

This task is mergeable on its own as infrastructure scaffolding: the redirect target doesn't exist yet, but nothing in the app is broken — `/admin` was never reachable before.

## Files to add

| Path                                   | Purpose                                                                                                                                                                                                     |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/layout.tsx`             | Pass-through Server Component layout for the `/admin` segment. No guard, no chrome — just `{children}`.                                                                                                     |
| `src/app/admin/(protected)/layout.tsx` | Guard: `await isAdmin()` from `@/lib/auth`; if false, `redirect('/admin/login')` from `next/navigation`. Renders a small header (app title + placeholder slot for a future logout button) and `{children}`. |
| `src/app/admin/(protected)/page.tsx`   | Placeholder dashboard. Heading "Admin" + a short paragraph naming the slices that will fill it in (upload, inventory, sales). Styled to match `src/app/page.tsx`'s neutral zinc palette.                    |

## Files to change

_(none)_

## Acceptance

- Logged out, `GET /admin` → 302 `/admin/login` (the target 404s — expected at this point)
- Logged in (via manually-set cookie during dev), `GET /admin` → renders the placeholder dashboard
- `npm run typecheck && npm run lint && npm run build` clean
- No new client components introduced

## Out of scope

- The login page (task 02)
- The logout button — leave a comment in the protected layout marking where it goes; task 03 wires it in
- Any styling beyond matching the existing palette

## References

- [`src/lib/auth.ts`](../../src/lib/auth.ts) — `isAdmin()`
- Next 16 docs on route groups: `node_modules/next/dist/docs/...` (route groups use `(name)` folders that don't affect URLs)
