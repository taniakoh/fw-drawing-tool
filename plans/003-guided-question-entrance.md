# 003 — Guided: the next question eases in

- **Status**: TODO
- **Commit**: ce22532 (plus uncommitted tag redesign; execute after it is committed)
- **Severity**: MEDIUM
- **Category**: Missed opportunities (Preventing a jarring change)
- **Depends on**: 001 (uses `enter` from `src/client/ui/motion.ts`)
- **Estimated scope**: 1 file (`src/client/sling/SlingEditor.tsx`), about 12 lines

## Problem

In Guided, clicking an answer ("2 legs", "Wire rope") or Next swaps the question instantly. Several steps are grids of near-identical choice cards, so the swap is easy to miss. Staff with mixed computer comfort (PRODUCT.md) can click again thinking nothing happened.

```tsx
// src/client/sling/SlingEditor.tsx:228 — current
<div className="guided__question">
  {cur === "legs" && (<> … </>)}
  {cur === "item" && (<> … </>)}
  …
```

`cur` is the current step id (`steps[step]`), computed inside the Guided branch. A CSS animation is not suitable: hidden sling tabs use `display: none`, and a CSS animation would replay every time a tab is shown.

## Target

- When the question changes from one step to another (answer, Next, Back, or a step-rail jump), `.guided__question` plays one entrance: from `opacity: 0; transform: translateY(6px)` to settled, **160ms**, easing `var(--ease-out)` = `cubic-bezier(0.2, 0.9, 0.25, 1)`.
- Entrance only, no exit: the new question is clickable immediately.
- No animation on first mount, on choosing Guided from the start cards, on tab switch, or on Change answers from a finished sling.
- Reduced motion: opacity only, 120ms.

## Repo conventions to follow

- Use `enter()` from `src/client/ui/motion.ts` (created in plan 001), exactly as `SlingTag` does for stamps in `src/client/ui/controls.tsx`.
- Hooks are called at the top of `SlingEditor`, before any branching.

## Steps

1. In `src/client/sling/SlingEditor.tsx`, change `import { useState } from "react";` to `import { useLayoutEffect, useRef, useState } from "react";` and add `import { enter } from "../ui/motion";`.
2. Inside `SlingEditor`, right after the `notes` constant (`const notes = drawing ? advice(...) : [];`), add:

   ```tsx
   /** The question on screen, or null outside Guided. The next question eases in when this changes from one step to another. */
   const questionKey = drawing?.source === "guided" && !drawing.finished && spec ? steps[step] ?? null : null;
   const questionRef = useRef<HTMLDivElement>(null);
   const lastQuestion = useRef<string | null>(null);
   useLayoutEffect(() => {
     if (questionKey && lastQuestion.current && questionKey !== lastQuestion.current) {
       enter(questionRef.current,
         [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 160,
         { frames: [{ opacity: 0 }, { opacity: 1 }], ms: 120 });
     }
     lastQuestion.current = questionKey;
   }, [questionKey]);
   ```

3. Put the ref on the question container (line 228): `<div className="guided__question" ref={questionRef}>`. Do not add a `key`.

## Boundaries

- Only `SlingEditor.tsx`. Do NOT animate the step rail, the nav buttons, or the drawing preview (`.guided__preview`): the drawing is what staff check and must not move for style.
- Do NOT add exit animations or delay the swap.
- If plan 001's `src/client/ui/motion.ts` does not exist, STOP: do 001 first.

## Verification

- **Mechanical**: `npm run typecheck` and `npm test` pass.
- **Feel check** (`npm run dev`, new Guided sling):
  - Click "2 legs": the Wire/Chain question rises 6px and fades in, quickly. Click "Chain" immediately: it responds at once (no waiting for the animation).
  - Next and Back both ease the question in. Click a done step on the rail: same.
  - Clicking Guided on the start screen: first question appears without animation.
  - Switch sling tabs back and forth: no question animation.
  - Animations panel at 10%: only `.guided__question` moves; the preview drawing and the buttons stay still.
  - Emulate reduced motion: fade only, no rise.
- **Done when**: the checks above hold.
