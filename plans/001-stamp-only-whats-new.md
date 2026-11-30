# 001 — Stamp only what's new on the sling tag (and stamp DRAWN)

- **Status**: DONE (26 Nov 2026, uncommitted)
- **Commit**: ce22532 (plus the uncommitted tag redesign in the working tree on 25 Nov 2026: `ui.css`, `controls.tsx`, `App.tsx`, `tokens.css`, `DESIGN.md`. Execute after that work is committed.)
- **Severity**: HIGH
- **Category**: Purpose & frequency, Interruptibility (+ one missed opportunity: the DRAWN pill)
- **Estimated scope**: 1 new file (`src/client/ui/motion.ts`), edits to `controls.tsx`, `SlingEditor.tsx`, `UiKit.tsx`, `ui.css`, `DESIGN.md`. About 60 lines.

## Problem

The tag's stamp animation (scale 1.4 → 0.96 → 1 with a 2px blur clearing, 340ms) is meant to play once when an answer is stamped onto the tag. It replays far more often than that:

1. **Every keystroke in Length or Qty.** Stamps are keyed by their own text, so `2 m` → `2.5 m` or `Qty 2 lengths` → `Qty 20 lengths` is a new React key, a remount and a replay.

   ```tsx
   // src/client/ui/controls.tsx:103 — current
   : <ul className="ui-tag__specs" aria-label={`${label} so far`}>{stamps.map((s) => <li key={s} className="ui-tag__stamp">{s}</li>)}</ul>}
   ```

2. **Every sling tab switch.** Hidden slings use `.sling--off { display: none; }` (`src/client/ui/ui.css`, sling switcher block). CSS animations restart when an element goes from `display: none` to shown, so clicking Sling B re-stamps every stamp on it.
3. **Every time a saved FW is opened.** All stamps animate on first mount, though nothing was just answered.

The stamp CSS today:

```css
/* src/client/ui/ui.css:117 — current */
.ui-tag__stamp {
  font-size: var(--t-control); font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; font-variant-numeric: tabular-nums;
  animation: ui-stamp 0.34s var(--ease-out) backwards;
}
/* src/client/ui/ui.css:130 — current */
@keyframes ui-stamp {
  0% { transform: scale(1.4); opacity: 0; filter: blur(2px); }
  55% { transform: scale(0.96); opacity: 1; filter: blur(0); }
  100% { transform: scale(1); }
}
/* src/client/ui/ui.css:166 — current */
@media (prefers-reduced-motion: reduce) {
  .ui-tag__stamp, .ui-overlay[data-entering], .ui-modal[data-entering] { animation: none; }
}
```

And the green DRAWN pill (`controls.tsx:104`) appears flat when a sling is finished, though it's the natural last stamp.

Typing and tab switching happen tens of times a day. A blur-and-scale on each keystroke makes the header flicker while staff type.

## Target

- A stamp animates **only when its slot first appears** (size, legs, length, qty), never when its text changes, never on tab switch, never on first mount of the tag.
- The DRAWN pill plays the same stamp when `done` goes from false to true (not on first mount).
- Reduced motion: no stamp animation at all (as DESIGN.md already says).
- Done with the Web Animations API (`element.animate`), because a JS-started animation does not replay when `display: none` is lifted.
- Same keyframes and timing as today: 340ms, easing `var(--ease-out)` = `cubic-bezier(0.2, 0.9, 0.25, 1)`.

## Repo conventions to follow

- Motion tokens live in `src/client/ui/tokens.css`: `--ease-out: cubic-bezier(0.2, 0.9, 0.25, 1); --dur: 0.15s;`. Read the curve from the CSS variable; don't invent a second curve.
- Simple controls are plain React (`src/client/ui/controls.tsx`, see the header comment and ADR 0002). No new dependencies.
- Tests run in jsdom, which has no `Element.prototype.animate`. Every call must be guarded.

## Steps

1. **Create `src/client/ui/motion.ts`** with exactly this:

   ```ts
   // One-shot entrance animations via the Web Animations API.
   // Unlike a CSS animation, an animation started here does not replay when a hidden sling tab (display: none) is shown again.

   const FALLBACK_EASE = "cubic-bezier(0.2, 0.9, 0.25, 1)"; // mirrors --ease-out in tokens.css

   function easeOut(): string {
     if (typeof document === "undefined") return FALLBACK_EASE;
     return getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || FALLBACK_EASE;
   }

   export function reducedMotion(): boolean {
     return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
   }

   /**
    * Play an entrance once on `el`. With reduced motion, plays `reduced` instead, or nothing when `reduced` is omitted.
    * Safe to call with null and in jsdom (no Element.animate).
    */
   export function enter(el: Element | null | undefined, frames: Keyframe[], ms: number, reduced?: { frames: Keyframe[]; ms: number }) {
     if (!el || typeof el.animate !== "function") return;
     const use = reducedMotion() ? reduced : { frames, ms };
     if (!use) return;
     el.animate(use.frames, { duration: use.ms, easing: easeOut() });
   }

   /** The rubber-stamp: lands a little big and blurred, settles. Used for tag stamps and the DRAWN pill. */
   export const STAMP: Keyframe[] = [
     { transform: "scale(1.4)", opacity: 0, filter: "blur(2px)", offset: 0 },
     { transform: "scale(0.96)", opacity: 1, filter: "blur(0)", offset: 0.55 },
     { transform: "scale(1)", opacity: 1, filter: "blur(0)", offset: 1 },
   ];
   export const STAMP_MS = 340;
   ```

2. **Change the `SlingTag` stamps prop to keyed stamps** in `src/client/ui/controls.tsx`:
   - Import: `import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";` and `import { enter, STAMP, STAMP_MS } from "./motion";`.
   - Export a type: `export type Stamp = { key: string; text: string };`
   - Prop `stamps: string[]` becomes `stamps: Stamp[]`.
   - Inside `SlingTag`, before `return`, add:

     ```tsx
     const specsRef = useRef<HTMLUListElement>(null);
     const doneRef = useRef<HTMLSpanElement>(null);
     /** Stamp keys and done flag from the previous render; null until the tag has rendered once, so nothing animates on load. */
     const seen = useRef<{ keys: Set<string>; done: boolean } | null>(null);
     useLayoutEffect(() => {
       const prev = seen.current;
       if (prev) {
         for (const s of stamps) {
           if (!prev.keys.has(s.key)) enter(specsRef.current?.querySelector(`[data-stamp="${s.key}"]`), STAMP, STAMP_MS);
         }
         if (done && !prev.done) enter(doneRef.current, STAMP, STAMP_MS);
       }
       seen.current = { keys: new Set(stamps.map((s) => s.key)), done: !!done };
     });
     ```

   - Render the list with stable keys and a hook for the query, and put the ref on the pill:

     ```tsx
     : <ul ref={specsRef} className="ui-tag__specs" aria-label={`${label} so far`}>{stamps.map((s) => <li key={s.key} data-stamp={s.key} className="ui-tag__stamp">{s.text}</li>)}</ul>}
     {done && <span ref={doneRef} className="ui-tag__done"><Icon name="check" size={14} />Drawn</span>}
     ```

3. **Build keyed stamps in `src/client/sling/SlingEditor.tsx`** (around line 192). `tagStamps` (`src/shared/sling.ts:378`) returns, in order: size, legs, then the lengths stamp only if some length is non-zero, then Qty only if quantity is non-blank. Replace the `stamps` constant with:

   ```tsx
   // Stamp only what has been answered: size once past the Size step, legs once past Legs.
   // Keys name the slot, not the text, so editing a length or quantity doesn't re-stamp it.
   const answered = new Set<StepId>(drawing?.finished ? steps : steps.slice(0, step));
   const stamps: Stamp[] = spec
     ? (() => {
         const raw = tagStamps(spec, sling.quantity);
         const keys = ["size", "legs", ...(spec.lengths.some(Boolean) ? ["length"] : []), "qty"];
         return raw.map((text, i) => ({ key: keys[i]!, text })).filter((s) => (s.key === "size" ? answered.has("size") : s.key === "legs" ? answered.has("legs") : true));
       })()
     : sling.quantity.trim() ? [{ key: "qty", text: `Qty ${sling.quantity.trim()}` }] : [];
   ```

   Add `type Stamp` to the existing import from `"../ui/controls"`. Don't change `tagStamps` in `src/shared/sling.ts`.

4. **Update `src/client/ui/UiKit.tsx:86–88`** to the new shape, e.g. `stamps={[{ key: "size", text: "24mm 6x36 IWRC" }, { key: "legs", text: "4 legs" }, { key: "length", text: "6 m / 8.5 m" }, { key: "qty", text: "Qty 1 set" }]}` and the same for the chain example (`16mm G100`, `4 legs`, `6 m`, `Qty 1 set`).

5. **Remove the CSS animation** in `src/client/ui/ui.css`:
   - Delete the line `animation: ui-stamp 0.34s var(--ease-out) backwards;` from `.ui-tag__stamp`.
   - Delete the whole `@keyframes ui-stamp { … }` block.
   - In the `prefers-reduced-motion` block, change the selector to `.ui-overlay[data-entering], .ui-modal[data-entering] { animation: none; }` (drop `.ui-tag__stamp`).
   - Add nothing else to the CSS.

6. **Update `DESIGN.md`**, Sling Tag paragraph: replace "Each stamp animates in (0.34s, scale 1.4 to 0.96 to 1 with a 2px blur clearing, ease cubic-bezier(0.2,0.9,0.25,1)); prefers-reduced-motion removes the animation." with "A stamp animates in once, when its answer is first given (0.34s, scale 1.4 to 0.96 to 1 with a 2px blur clearing, ease cubic-bezier(0.2,0.9,0.25,1)); editing a value, switching slings or opening a saved FW never re-stamps. The DRAWN pill stamps in the same way when the sling is finished. prefers-reduced-motion removes the animation."

## Boundaries

- Do NOT change `tagStamps` or anything in `src/shared/`.
- Do NOT change the stamp's look (font, spacing, separators) or the tag layout.
- Do NOT animate stamps leaving, or a stamp whose text changes.
- Do NOT add dependencies.
- If `controls.tsx:103–104` or `SlingEditor.tsx` around the `stamps` constant don't match the excerpts above, STOP and report.

## Verification

- **Mechanical**: from the repo root, `npm run typecheck` and `npm test` both pass. (jsdom has no `Element.animate`; `enter` must be a no-op there.)
- **Feel check** (`npm run dev`, open an FW, start a Guided sling):
  - Answer Legs, then Wire, then Size → Next: "2 legs" stamps after Legs; the size stamp stamps after Size. Each plays once.
  - On the Length step type `4`, then `.5`: the length stamp lands once on the first digit and does **not** replay on `.5`.
  - Type in the Qty box: the Qty stamp lands once, no replays per keystroke.
  - Add Sling B, then click Sling A and Sling B tabs back and forth: no stamp animates.
  - Reload a saved FW: no stamps animate on load.
  - Finish drawing: the green DRAWN pill stamps in once. Switch tabs away and back: it does not replay.
  - DevTools → Animations panel at 10%: the stamp lands from scale 1.4 with blur, dips to 0.96, settles at 1.
  - DevTools → Rendering → emulate `prefers-reduced-motion: reduce`: stamps and DRAWN appear with no motion.
- **Done when**: no stamp or DRAWN animation plays except on the first appearance of a slot or on finishing; typecheck and tests pass.
