# 005 — History popover grows from its button

- **Status**: TODO
- **Commit**: ce22532 (plus uncommitted tag redesign in `ui.css`; execute after it is committed)
- **Severity**: LOW
- **Category**: Physicality & origin (missed opportunity)
- **Estimated scope**: 1 file (`src/client/ui/ui.css`), about 10 lines

## Problem

The History panel (and the Picker list, used in the UI kit) appears and vanishes instantly, with no link to the button that opened it. The confirm modal already animates in (`ui.css:158`), so the popover is the odd one out.

```tsx
// src/client/ui/aria.tsx:119 — current
<Popover className="ui-popover ui-popover--panel" placement="bottom end" offset={8}>
```

```css
/* src/client/ui/ui.css:143 — current */
.ui-popover { background: var(--cc-card); border-radius: var(--r-card); box-shadow: var(--shadow-pop); outline: none; }
```

React Aria Components (installed version) sets `data-entering` / `data-exiting` on the popover, waits for an exit animation before unmounting, and exposes `--trigger-anchor-point` (the point on the popover nearest its trigger) for `transform-origin`.

## Target

- Enter: from `opacity: 0; transform: scale(0.96)` to settled, **150ms**, `var(--ease-out)` = `cubic-bezier(0.2, 0.9, 0.25, 1)`.
- Exit: to `opacity: 0; transform: scale(0.96)`, **120ms**, `var(--ease-out)`.
- `transform-origin: var(--trigger-anchor-point, top right)` so it grows from the History button.
- Reduced motion: opacity only, same durations.

## Repo conventions to follow

- Existing pattern to imitate, `src/client/ui/ui.css:156–164`:
  ```css
  .ui-overlay[data-entering] { animation: ui-fade var(--dur) ease-out; }
  .ui-modal[data-entering] { animation: ui-rise 0.2s var(--ease-out); }
  @keyframes ui-fade { from { opacity: 0; } }
  @keyframes ui-rise { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
  ```

## Steps

1. In `src/client/ui/ui.css`, change `.ui-popover` (line 143) to:
   ```css
   .ui-popover { background: var(--cc-card); border-radius: var(--r-card); box-shadow: var(--shadow-pop); outline: none; transform-origin: var(--trigger-anchor-point, top right); }
   .ui-popover[data-entering] { animation: ui-pop 150ms var(--ease-out); }
   .ui-popover[data-exiting] { animation: ui-pop-out 120ms var(--ease-out) forwards; }
   ```
2. Next to the existing `@keyframes ui-fade` / `ui-rise` (line 163–164), add:
   ```css
   @keyframes ui-pop { from { opacity: 0; transform: scale(0.96); } }
   @keyframes ui-pop-out { to { opacity: 0; transform: scale(0.96); } }
   @keyframes ui-fade-out { to { opacity: 0; } }
   ```
   (Plan 006 also uses `ui-fade-out`; add it only once.)
3. In the `@media (prefers-reduced-motion: reduce)` block, add:
   ```css
   .ui-popover[data-entering] { animation-name: ui-fade; }
   .ui-popover[data-exiting] { animation-name: ui-fade-out; }
   ```

## Boundaries

- Only `ui.css`. Do NOT change `aria.tsx`, placements or offsets.
- Do NOT use `scale(0)` or start below `0.95`.

## Verification

- **Mechanical**: `npm run typecheck` and `npm test` pass.
- **Feel check** (`npm run dev`, open a saved FW):
  - Click History: the panel grows out of the button's corner (bottom-right of the button), not from the panel's centre.
  - Press Escape or click outside: it shrinks back toward the button and fades, quickly.
  - Click History twice quickly: no stuck half-open panel.
  - Animations panel at 10%: confirm the origin is at the trigger side.
  - Reduced motion: fade only.
  - `/?ui` Picker: its list grows from the input's bottom edge.
- **Done when**: the checks above hold.
