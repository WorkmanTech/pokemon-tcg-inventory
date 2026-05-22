---
topic: react-19-transition-view-transition-toast
last_verified: 2026-05-21
source: observation while adding save-toast to slice 4 CardPicker
related:
  - src/app/admin/(protected)/upload/CardPicker.tsx
  - src/app/providers.tsx
---

# React 19 `startTransition` + HeroUI Toast → `InvalidStateError: Skipped ViewTransition due to document being hidden`

React 19 wraps re-renders triggered inside a transition (via `useTransition`
or `startTransition`, including its async-callback variant) in
`<ViewTransition>`. If a state update inside that transition causes
HeroUI's `Toast.Provider` to re-render in order to mount a queued toast,
React attempts `document.startViewTransition` against the dev overlay's
visibility state — and the dev overlay flickering visibility is enough to
trigger:

```
Runtime InvalidStateError
Skipped ViewTransition due to document being hidden
  at CardPicker/onSubmit/<
  Toast.toast.success(...)
```

In production the message is logged-and-skipped (the toast still appears,
just without an animated transition). In dev the Next.js error overlay
surfaces it as a runtime crash, which is what bites you.

## Fix: don't queue toasts from inside a transition

Manage pending state by hand with `useState`. The `Toast.toast.*` call then
happens outside React's transition machinery, so no view transition is
attempted around the toast mount.

Wrong:

```tsx
const [pending, startTransition] = useTransition();

startTransition(async () => {
  const result = await persistAction(picks);
  Toast.toast.success(`Saved ${result.saved}`); // crashes in dev
});
```

Right:

```tsx
const [pending, setPending] = useState(false);

async function onSubmit() {
  setPending(true);
  try {
    const result = await persistAction(picks);
    Toast.toast.success(`Saved ${result.saved}`);
  } finally {
    setPending(false);
  }
}
```

This loses the "stays-interactive-during-transition" guarantee of
`useTransition`, but for a form submit that ends in a toast + state reset
that's not a meaningful loss. If you specifically need the transition
semantics for the in-flight UI, push the toast call into a microtask
(`queueMicrotask` / `setTimeout(0)`) to escape the transition frame.

## Scope

The same combination will bite **any** HeroUI overlay that re-renders inside
a transition — `Toast`, `Modal`, `Drawer`, `Popover` — because they all
participate in the React 19 view-transition path. Reach for manual `useState`
pending tracking whenever the body of a transition also mounts/unmounts a
HeroUI overlay.

## Key references

- `src/app/admin/(protected)/upload/CardPicker.tsx` — `onSubmit` uses manual
  `pending` state; the prior `useTransition` version triggered this error
- `src/app/providers.tsx` — `Toast.Provider` mount point
- React 19 changelog → View Transitions API integration
