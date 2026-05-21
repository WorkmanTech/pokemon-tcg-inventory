# Task 03 — Logout

Add the logout Server Action and surface it as a button in the protected admin header. Closes the auth loop.

## Files to change

| Path                                   | Change                                                                                                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/auth-actions.ts`        | Add `logoutAction()`: calls `logout()` from `@/lib/auth`, then `redirect('/')`.                                                                                 |
| `src/app/admin/(protected)/layout.tsx` | Replace the task-01 placeholder slot in the header with a `<form action={logoutAction}>` wrapping a submit button styled to match the catalog header treatment. |

## Files to add

_(none)_

## Acceptance

- Logged in on `/admin`, clicking "Logout" → 302 `/`, cookie cleared
- After logout, `GET /admin` → 302 `/admin/login` (proves the cookie really cleared)
- Button styling is consistent with the rest of the admin header
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Confirmation dialog ("are you sure?") — over-engineering for a single-admin app
- Toast / flash message after logout
- Logout from any page outside `/admin/*`

## Notes

- The logout button is a tiny `<form>` so it works without `"use client"`. No state, no `useTransition`, no `onClick`.
- Server Actions are file-scoped to `"use server"` modules; both `loginAction` and `logoutAction` co-exist in `auth-actions.ts` from this task forward.

## References

- [`src/lib/auth.ts`](../../src/lib/auth.ts) — `logout()`
- Task 01 — protected layout where the button lands
- Task 02 — `auth-actions.ts` was created here
