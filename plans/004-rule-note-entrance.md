# 004 — Rule notes fade in when they appear

- **Status**: TODO
- **Commit**: ce22532 (plus uncommitted tag redesign; execute after it is committed)
- **Severity**: LOW
- **Category**: Missed opportunities (State indication)
- **Depends on**: 001 (uses `enter` from `src/client/ui/motion.ts`)
- **Estimated scope**: 1 file (`src/client/sling/SlingEditor.tsx`), about 15 lines

## Problem

When an answer triggers a Check or Suggestion (e.g. a hook that doesn't match the chain size), the note appears instantly beside the question and pushes the Back/Next buttons down. Nothing draws the eye to it.

The notes are also keyed by position, so fixing one note remounts every note after it:

```tsx
// src/client/sling/SlingEditor.tsx:108–118 — current
function RuleNotes({ notes, onFix, label }: { notes: Advice[]; onFix: (fix: Fix) => void; label?: string }) {
  if (!notes.length) return null;
  return (
    <section className="rule-notes no-print" aria-label={label}>
      {label && <h4 className="materials__title">{label}</h4>}
      {notes.map((n, i) => (
        <Note key={`${i}:${n.text}`} level={n.level}>
```

A CSS `@starting-style` or keyframe entrance would also replay whenever a hidden sling tab (`display: none`) is shown again, so this uses `enter()` from plan 001.

## Target

- A note that was not there on the previous render fades in: from `opacity: 0; transform: translateY(-4px)` to settled, **200ms**, easing `var(--ease-out)` = `cubic-bezier(0.2, 0.9, 0.25, 1)`.
- Notes present when `RuleNotes` first mounts (opening an FW, moving to a new question) don't animate: they arrive with the page or the question.
- Notes are keyed by `level:text`, so a fix removing one note never remounts the others.
- Reduced motion: opacity only, 120ms.
- No exit animation.

## Repo conventions to follow

- `enter()` from `src/client/ui/motion.ts`, as in `SlingTag` (`src/client/ui/controls.tsx`), which tracks previously seen keys in a ref and animates only new ones.

## Steps

1. In `src/client/sling/SlingEditor.tsx`, make sure the React import includes `useLayoutEffect` and `useRef` (plan 003 may already have added them) and that `enter` is imported from `"../ui/motion"`.
2. Replace `RuleNotes` with:

   ```tsx
   /** Rule notes with their one-click fixes. Screen only: they never print and never block saving or printing. */
   function RuleNotes({ notes, onFix, label }: { notes: Advice[]; onFix: (fix: Fix) => void; label?: string }) {
     const ref = useRef<HTMLElement>(null);
     /** Note keys from the previous render; null until notes have rendered once, so notes already there don't animate. */
     const seen = useRef<Set<string> | null>(null);
     const keyOf = (n: Advice) => `${n.level}:${n.text}`;
     useLayoutEffect(() => {
       const prev = seen.current;
       if (prev) {
         for (const n of notes) {
           const k = keyOf(n);
           if (!prev.has(k)) {
             enter(ref.current?.querySelector(`[data-note="${CSS.escape(k)}"]`),
               [{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], 200,
               { frames: [{ opacity: 0 }, { opacity: 1 }], ms: 120 });
           }
         }
       }
       seen.current = new Set(notes.map(keyOf));
     });
     if (!notes.length) return null;
     return (
       <section ref={ref} className="rule-notes no-print" aria-label={label}>
         {label && <h4 className="materials__title">{label}</h4>}
         {notes.map((n) => (
           <div key={keyOf(n)} data-note={keyOf(n)}>
             <Note level={n.level}>
               {n.text}
               {n.fix && <div className="rule-notes__fix"><Button onClick={() => onFix(n.fix!)}>{n.fix.label}</Button></div>}
             </Note>
           </div>
         ))}
       </section>
     );
   }
   ```

   Hooks now run before the `if (!notes.length) return null;`, which is required by the rules of hooks. Note: when the list goes from empty to one note, `seen.current` is an empty set (not null), so that first note animates. That's intended.

   `CSS.escape` doesn't exist in jsdom. If tests fail on it, guard it: `typeof CSS !== "undefined" && CSS.escape ? CSS.escape(k) : k`.

## Boundaries

- Only `SlingEditor.tsx`. Do NOT change `Note` in `controls.tsx`, note colours, or the `.rule-notes` CSS gap.
- Do NOT animate notes leaving.
- If plan 001's `motion.ts` doesn't exist, STOP.

## Verification

- **Mechanical**: `npm run typecheck` and `npm test` pass (SlingEditor tests look up notes by text; the extra wrapper `div` must not break them. If a test relies on the note being a direct child of the section, STOP and report).
- **Feel check** (`npm run dev`, chain sling):
  - On the bottom-fitting step pick a hook, then type a size that doesn't match the chain: the Check note fades down into place; the nav buttons move down once.
  - Click a note's Fix: the note disappears; other notes don't flash.
  - Moving to a step that already has a note: it arrives with the question, with no second animation.
  - Finished sling, switch sling tabs: notes don't animate.
  - Reduced motion: fade only.
- **Done when**: the checks above hold.
