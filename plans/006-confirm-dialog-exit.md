# 006 — Confirm dialog leaves the way it came

- **Status**: TODO
- **Commit**: ce22532 (plus uncommitted tag redesign in `ui.css`; execute after it is committed)
- **Severity**: LOW
- **Category**: Missed opportunities (Preventing a jarring change)
- **Estimated scope**: 2 files (`src/client/ui/aria.tsx`, `src/client/ui/ui.css`), about 15 lines

## Problem

The confirm dialog (Remove sling, Revert, Change answers) rises in over 200ms but disappears instantly when answered.

```css
/* src/client/ui/ui.css:156–158 — current */
.ui-overlay[data-entering] { animation: ui-fade var(--dur) ease-out; }
.ui-modal[data-entering] { animation: ui-rise 0.2s var(--ease-out); }
```

Adding an exit animation alone isn't enough. The dialog content is rendered from `opts`, which is set to null the moment it closes, so during an exit the box would shrink to an empty card:

```tsx
// src/client/ui/aria.tsx:83–93 — current
const [opts, setOpts] = useState<ConfirmOpts | null>(null);
…
const close = (ok: boolean) => { resolver.current?.(ok); setOpts(null); };
…
<ModalOverlay className="ui-overlay" isOpen={!!opts} … isDismissable>
  <Modal className="ui-modal">
    <Dialog className="ui-dialog" role="alertdialog">
      {opts && <>
```

React Aria sets `data-exiting` on `ModalOverlay` and `Modal` and waits for their exit animations before unmounting.

## Target

- Modal exit: to `opacity: 0; transform: translateY(4px) scale(0.98)`, **150ms**, `var(--ease-out)` = `cubic-bezier(0.2, 0.9, 0.25, 1)`.
- Overlay exit: to `opacity: 0`, **150ms**, `ease-out`.
- The dialog keeps its last title, body and buttons while it leaves.
- The buttons can't be clicked a second time during the exit.
- Reduced motion: overlay and modal fade only (no movement), 150ms.

## Repo conventions to follow

- Existing entrance keyframes in `ui.css:163–164` (`ui-fade`, `ui-rise`). Follow the same naming.

## Steps

1. In `src/client/ui/aria.tsx`, inside `ConfirmProvider`, after the `useState` line add:
   ```tsx
   /** The last dialog shown, kept so its words stay on screen while it animates out. */
   const last = useRef<ConfirmOpts | null>(null);
   if (opts) last.current = opts;
   const shown = opts ?? last.current;
   ```
   Then change `{opts && <>` to `{shown && <>` and every `opts.` inside that fragment (`opts.title`, `opts.body` ×2, `opts.cancel`, `opts.danger`, `opts.confirm`) to `shown.`. Keep `isOpen={!!opts}` as it is.
2. In `src/client/ui/ui.css`, after `.ui-modal[data-entering]` (line 158), add:
   ```css
   .ui-overlay[data-exiting] { animation: ui-fade-out 150ms ease-out forwards; pointer-events: none; }
   .ui-modal[data-exiting] { animation: ui-sink 150ms var(--ease-out) forwards; }
   ```
3. Next to the other keyframes add (skip `ui-fade-out` if plan 005 already added it):
   ```css
   @keyframes ui-fade-out { to { opacity: 0; } }
   @keyframes ui-sink { to { opacity: 0; transform: translateY(4px) scale(0.98); } }
   ```
4. In the `@media (prefers-reduced-motion: reduce)` block add:
   ```css
   .ui-modal[data-exiting] { animation-name: ui-fade-out; }
   ```
   (The overlay already only fades.)

## Boundaries

- Do NOT change the dialog's entrance, copy, button order or `autoFocus`.
- Do NOT change how `confirm()` resolves (it still resolves at the click, not after the animation).

## Verification

- **Mechanical**: `npm run typecheck` and `npm test` pass.
- **Feel check** (`npm run dev`):
  - Open an FW with two slings, draw something on Sling B, click "Remove sling B" → Cancel: the dialog sinks slightly and fades with its text intact; the backdrop fades together.
  - Same with "Remove sling": the sling is removed as the dialog leaves (no wait).
  - Double-click Cancel quickly: nothing breaks; no second dialog.
  - Press Escape: same exit.
  - Animations panel at 10%: no frame shows an empty white box.
  - Reduced motion: fade only.
- **Done when**: the checks above hold.
