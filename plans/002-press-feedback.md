# 002 — Press feedback on buttons and choice cards

- **Status**: TODO
- **Commit**: ce22532 (plus uncommitted tag redesign in `ui.css`; execute after it is committed)
- **Severity**: LOW
- **Category**: Missed opportunities (Feedback)
- **Estimated scope**: 1 file (`src/client/ui/ui.css`), about 8 lines

## Problem

Buttons and choice cards change colour on hover but don't react when pressed. In Guided, clicking a choice card ("2 legs", "Chain") is the main way staff answer, and the card gives no physical sign it was pressed before the question changes.

```css
/* src/client/ui/ui.css:16 — current */
.ui-btn {
  …
  transition: background var(--dur) ease-out, border-color var(--dur) ease-out, color var(--dur) ease-out;
}
/* src/client/ui/ui.css:74 — current (no transition at all) */
.ui-choice {
  display: flex; flex-direction: column; …; cursor: pointer;
}
```

React Aria buttons (History, the Picker's open button) mark presses with `data-pressed`; `.ui-btn[data-pressed]` is already styled at `ui.css:23`.

## Target

- `.ui-btn` (except `--quiet`, which looks like a text link) scales to `0.97` while pressed.
- `.ui-choice` scales to `0.98` while pressed (they are large; a smaller change reads the same).
- Transition: `transform 160ms var(--ease-out)` where `--ease-out` is `cubic-bezier(0.2, 0.9, 0.25, 1)` (tokens.css).
- Disabled elements never scale.
- Reduced motion: no scale; the existing colour feedback stays.

## Repo conventions to follow

- Easing token `--ease-out` in `src/client/ui/tokens.css`. Existing transitions list properties explicitly (never `transition: all`); keep that.
- Everything on screen sits inside `@media screen { … }` in `ui.css`.

## Steps

1. In `src/client/ui/ui.css`, `.ui-btn` (line 16), change the transition line to:
   ```css
   transition: background var(--dur) ease-out, border-color var(--dur) ease-out, color var(--dur) ease-out, transform 160ms var(--ease-out);
   ```
2. Directly after the `.ui-btn[data-pressed], .ui-btn[aria-expanded="true"]` rule (line 23), add:
   ```css
   .ui-btn:not(.ui-btn--quiet):not(:disabled):active, .ui-btn:not(.ui-btn--quiet)[data-pressed] { transform: scale(0.97); }
   ```
3. In `.ui-choice` (line 74), add a line inside the rule:
   ```css
   transition: background var(--dur) ease-out, border-color var(--dur) ease-out, transform 160ms var(--ease-out);
   ```
   and after the `.ui-choice:hover:not(:disabled)` rule add:
   ```css
   .ui-choice:not(:disabled):active { transform: scale(0.98); }
   ```
4. In the existing `@media (prefers-reduced-motion: reduce)` block in `ui.css`, add:
   ```css
   .ui-btn, .ui-choice { transition-property: background, border-color, color; }
   .ui-btn:active, .ui-btn[data-pressed], .ui-choice:active { transform: none; }
   ```

## Boundaries

- Only `src/client/ui/ui.css`. Do NOT touch `.ui-iconbtn`, `.sling-tab`, `.ui-chip`, inputs or the step rail.
- Do NOT add `:hover` motion.
- If the selectors above have moved or been renamed, STOP and report.

## Verification

- **Mechanical**: `npm run typecheck` and `npm test` pass (CSS only; nothing should change).
- **Feel check** (`npm run dev`):
  - Press and hold Save, Next, Back and a Guided choice card: each shrinks slightly and springs back on release. It should be felt, not seen as a movement.
  - Press and hold "All FWs" (quiet link): no scale.
  - Press a disabled button (Print with unsaved changes): no scale.
  - Click History (React Aria button): scales on press.
  - Animations panel at 10%: scale-down and release both follow the fast-start curve; releasing mid-press reverses smoothly from where it is.
  - Emulate `prefers-reduced-motion: reduce`: no scale, colour change still shows.
- **Done when**: the checks above hold.
