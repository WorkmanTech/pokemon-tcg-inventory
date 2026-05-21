# Task 02 — Login page + `loginAction`

Build `/admin/login` and the Server Action that handles the form. After this PR, a user can submit the admin password and land on the dashboard from task 01.

## Files to add

| Path                                | Purpose                                                                                                                                                                                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/admin/login/page.tsx`      | Server Component. If `await isAdmin()` is already true, `redirect('/admin')` immediately. Otherwise renders a centered card with a single password input, submit button, and (when an error is in the URL or via a search param) a visible error message. |
| `src/app/admin/auth-actions.ts`     | `"use server"`. Exports `loginAction(formData: FormData)`: pulls `password`, calls `checkPassword`, on success calls `login()` then `redirect('/admin')`, on failure `redirect('/admin/login?error=1')`.                                                  |
| `src/app/admin/login/page.test.tsx` | Vitest render test: the sync form markup has a password input + submit button + (when `searchParams.error === '1'`) the error text.                                                                                                                       |

## Acceptance

- `GET /admin/login` while logged out → form renders
- `GET /admin/login` while logged in → 302 `/admin`
- Submit correct password → 302 `/admin`, cookie set
- Submit wrong / empty password → 302 `/admin/login?error=1`, form re-renders with visible error
- Form styling reuses zinc palette, font scale, and spacing tokens from `src/app/page.tsx` so the page feels like the same app
- `npm run typecheck && npm run lint && npm run test:run && npm run build` clean

## Out of scope

- Logout (task 03)
- Rate-limiting, CAPTCHA, "remember me"
- Returning structured errors via `useActionState` — the simpler search-param approach is enough for a single-admin form

## Notes

- `loginAction` is a Server Action; the `<form>` uses `action={loginAction}` directly. No client component needed for the form itself.
- `redirect()` from `next/navigation` throws, so it must run after `login()` (which mutates the cookie store) and outside any try/catch that would swallow the redirect.
- Don't read `process.env.ADMIN_PASSWORD` in the action — call `checkPassword(input)` from `@/lib/auth`. Keeps the password handling in one place.

## References

- [`src/lib/auth.ts`](../../src/lib/auth.ts) — `checkPassword`, `login`, `isAdmin`
- [`src/app/page.tsx`](../../src/app/page.tsx) and [`src/components/Catalog.tsx`](../../src/components/Catalog.tsx) — palette + spacing reference
- Task 01 — established `(protected)` layout that this redirect lands in
