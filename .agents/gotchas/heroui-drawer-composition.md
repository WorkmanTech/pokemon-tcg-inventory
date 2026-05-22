---
topic: heroui-drawer-composition
last_verified: 2026-05-21
source: observation during slice 4 mobile-nav drawer work
related:
  - DESIGN.md
  - src/components/MobileNav.tsx
---

# HeroUI Drawer: three failure modes from one nesting mistake

HeroUI v3's `Drawer` is a thin wrapper over React Aria's `ModalOverlay → Modal`
overlay model. Getting the composition or sizing wrong produces three
seemingly-unrelated bugs that all trace back to the same root.

## Gotchas

### Backdrop must WRAP Content, not sit beside Dialog

`Drawer.Backdrop` renders React Aria's `ModalOverlay`; `Drawer.Content` renders
`Modal`. React Aria requires `Modal` to be a child of `ModalOverlay` —
otherwise the overlay context never reaches the modal and three things break
silently: click-outside-to-dismiss, the enter animation slot, and the
`data-exiting` lifecycle that drives the slide-out CSS transition.

Wrong:

```tsx
<Drawer.Content placement="right">
  <Drawer.Backdrop />
  <Drawer.Dialog>...</Drawer.Dialog>
</Drawer.Content>
```

Right:

```tsx
<Drawer.Backdrop>
  <Drawer.Content placement="right">
    <Drawer.Dialog>...</Drawer.Dialog>
  </Drawer.Content>
</Drawer.Backdrop>
```

### Don't set `w-*` on `Drawer.Content`

`Drawer.Content` is the **full-screen positioning wrapper** — `fixed inset-0
flex`, with `justify-end` on right placement. The actual panel is
`Drawer.Dialog`, which already gets `w-80 max-w-[85vw] sm:w-96` from the
placement variant CSS.

Adding `className="w-72 max-w-[80vw]"` (or similar) to `Drawer.Content`
shrinks the positioning area to a narrow strip — the dialog ends up "stuck"
on the left of the viewport even with `placement="right"`. Leave Content's
width alone; if you must override the panel size, target `Drawer.Dialog`.

### `Drawer.CloseTrigger` IS the close button

`Drawer.CloseTrigger` renders HeroUI's `CloseButton` (its own X icon and
`aria-label`). Passing an `<X />` child renders a duplicate icon. Use it
self-closing: `<Drawer.CloseTrigger aria-label="Close menu" />`.

### The trigger must live INSIDE `<Drawer>` — and prefer plain `<Button>` over `<Drawer.Trigger>`

`Drawer` renders React Aria's `DialogTrigger`, which expects a Pressable
(`react-aria-components/Button`) child for its internal `PressResponder`.
If you keep state in a `useOverlayState()` and open the drawer from an
external button calling `state.open()`, the `PressResponder` has no child
to bind to and React Aria warns:

> A PressResponder was rendered without a pressable child. Either call the
> usePress hook, or wrap your DOM node with `<Pressable>`.

The fix is to put the trigger inside the `Drawer` tree. Any HeroUI Pressable
works — HeroUI's `<Button>` already renders `react-aria-components/Button`
under the hood, so `DialogTrigger` binds to it. **Use `<Button>` directly,
not `<Drawer.Trigger>`:** `Drawer.Trigger` applies a `.drawer__trigger`
slot class whose `display: inline-block` collides with `.button`'s
`display: inline-flex`. Depending on CSS load order, that breaks
`isIconOnly` centering — the icon ends up left-aligned inside an
elongated hit box.

```tsx
<Drawer state={state}>
  <Button variant="ghost" size="sm" isIconOnly aria-label="Open menu">
    <Menu className="h-5 w-5" />
  </Button>
  <Drawer.Backdrop>...</Drawer.Backdrop>
</Drawer>
```

External `state` from `useOverlayState()` still works — `Drawer` forwards
`isOpen` / `onOpenChange` to `DialogTrigger`, so you can keep using
`state.close()` from a `useEffect` (e.g. to close on route change). Don't
add `onPress={state.open}` to the Button; `DialogTrigger` wires the press
event itself.

## Reference composition

```tsx
<Drawer state={state}>
  <Drawer.Backdrop>
    <Drawer.Content placement="right">
      <Drawer.Dialog>
        <Drawer.Header>
          <Drawer.Heading>Menu</Drawer.Heading>
          <Drawer.CloseTrigger aria-label="Close menu" />
        </Drawer.Header>
        <Drawer.Body>...</Drawer.Body>
        <Drawer.Footer>...</Drawer.Footer>
      </Drawer.Dialog>
    </Drawer.Content>
  </Drawer.Backdrop>
</Drawer>
```

The same overlay rules apply to other HeroUI overlays built on React Aria
(`Modal`, `Popover`, `AlertDialog`) — they share the `Overlay → Content →
Dialog` shape, and the "don't size the positioning wrapper" rule transfers
verbatim.

## Key references

- `src/components/MobileNav.tsx` — canonical drawer use in this app
- `node_modules/@heroui/styles/dist/components/drawer.css` — `.drawer__content`
  is `fixed inset-0 flex`; `.drawer__dialog` carries the width and the
  enter/exit `translate` transitions keyed off `data-entering` / `data-exiting`
- `node_modules/@heroui/react/dist/components/drawer/drawer.js` — `DrawerBackdrop`
  renders `ModalOverlay`, `DrawerContent` renders `Modal`, `DrawerCloseTrigger`
  renders `CloseButton`
- `DESIGN.md` → "Mobile collapse" — where the drawer pattern is documented
