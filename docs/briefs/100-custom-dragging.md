# Brief: dragging in Custom (issue #100)

Status: agreed by the developer on 24 Dec 2026. Planning only; no product code written.
The questions for C&C in section 9 are still open; none stops the build.

## 1. Job and audience

Requestors, some older and not at ease with computers, draw an odd-shaped sling in Custom on an office computer or a tablet. C&C tried it and wrote "Click & drag hard to control" (20 Dec 2026). Their sling: 4-leg 8mm chain on a masterlink assembly, two legs of 0.8 m and two of 3 m.

## 2. Outcome

A requestor draws that sling without help. Nothing they do by accident changes a length, and the drawing reads clearly on screen and on paper.

## 3. What is wrong today

Checked in the code and in the running app at 1366 × 768, on commit 8cb2631 with made-up data. Touch was simulated in the browser; no real tablet has been tried.

**The main cause was not on the issue's list: taking hold of a leg end makes it jump.** The end's tip snaps to wherever the pointer is, though people press the hook's middle, and its length is recalculated from there (`CustomEditor.tsx:500`, `custom.ts:257`). There is also no "small movement is still a click" allowance for parts (`CustomEditor.tsx:497`; panning has one, line 480).

| Pressed the hook and moved | Length before | Length after |
|---|---|---|
| Mouse, 3 px, short leg | 0.8 m | 0.6 m |
| Touch, 2 px, short leg | 0.8 m | 2.1 m |
| Touch, 2 px, long leg | 3 m | 2.8 m |
| Touch, 40 px sideways, long leg | 3 m | 2.7 m |

So just tapping a hook to select it can change its length.

| Suspected in the issue | Finding | Evidence |
|---|---|---|
| A drag to move a leg also resizes it | **Confirmed** | Dragging the chain only ever resizes (`CustomEditor.tsx:376-398`): 60 px sideways took 3 m to 1.8 m. Dragging the end keeps the length only if the hand stays level: 5 drawing units of drift (about 6 px) changes it. |
| Lengths snap too coarsely | **Partly.** The step is 0.1 m under 5 m (`custom.ts:317`), about 9 px on a 3 m leg. The jump above does the harm, not the step. | |
| The whole sling rescales on release | **Confirmed, only sometimes** (`CustomEditor.tsx:512`, `sling.ts:350`). Making the longest leg longer, or the longest falling under half its space, moves legs nobody touched. | Leg 4 from 3 m to 3.2 m moved legs 1 to 3. |
| Short legs shrink until parts touch | **Confirmed** (`sling.ts:338`). A 0.8 m leg is drawn just long enough for its hammerlock and hook, with 10 units of chain. The hooks overlap on screen and in print. | |
| Every second bottom label pushed down 30 | **True when C&C tried it, gone now.** Removed by #96 (commit 867080f, merged 22 Dec). | On main, leg 2's "0.8 mtr" now lands alone at the top right, with no arrow. Open PRs #104 and #108 give it an arrow. |

**By touch today**
- Pinching does not zoom, and a second finger landing during a drag pulls the part to it: nothing checks which finger is moving.
- Targets are small: length arrows 23 to 31 px, some lengths 19 to 26 px tall, the chain a 19 px strip. Our own rule is 40 px.
- Parts can't be dragged from the list by touch, on purpose (`CustomEditor.tsx:626`). Tap a part, then tap the drawing works, but the hint says "drag" first.
- On an upright tablet (768 px wide) the hint is squeezed into a thin column that pushes the drawing about 420 px down.
- At 1100 px and under, the details panel opens below the drawing, often out of sight (`sling.css:307`).

## 4. Decided

1. **Dragging a leg only moves it.** Its length changes only by its arrow, by typing, or with − and + buttons.
2. **A short leg always keeps some chain or rope showing**, even if that isn't to scale. The written length is what counts.
3. **The print shows the same drawing.** Slings with a very short leg beside a long one will print differently from today. The form's layout doesn't change.
4. **Office computers and tablets both count** (`PRODUCT.md`).

## 5. How it works

**One rule: moving never resizes, resizing never moves anything else.**

| To do this | Drag | Without dragging |
|---|---|---|
| Swing or spread a leg on a masterlink | Drag any part of the leg: chain, rope or fitting | Select it, then Move left / Move right buttons, or the ← → keys |
| Move a leg that isn't on a masterlink | Drag its middle to move it whole; drag an end to turn it. Dropping an end on a masterlink still hangs it there. | Same buttons, and ↑ ↓ keys |
| Change a length | Drag its length arrow | Tap the length and type it, or − / + in the details panel (0.1 m a press) |
| Move a masterlink | Drag it; the legs hung on it go with it | Buttons or arrow keys, as above |
| Add a part | Mouse: drag from the list. Touch: tap the part, then tap the drawing. | Keyboard: as today |

- **Taking hold:** nothing moves until the pointer has gone 4 px (mouse) or 10 px (finger). Then the part moves by as much as the pointer does; it never jumps.
- **Swinging:** the leg follows the pointer left and right only. Its bottom stays level with where it was, as on the paper FW, so an unsteady hand does nothing. It catches lightly at even spacing.
- **While swinging:** the leg shows its length unchanged. While dragging an arrow, the new length shows beside it, as today.
- **Letting go:** no other leg moves. One exception: a length too long for the drawing area rescales the sling, as now, and the hint line says "Drawing made smaller to fit".
- **One undo** puts back a whole drag. A click or tap is never an undo step.
- **Which wins when targets overlap:** the selected leg first, then the nearest. A length arrow wins only close to its tip.

**Touch**
- One finger on a part drags it. One finger on empty space pans. Two fingers pinch to zoom and pan.
- A second finger during a drag cancels it and puts the part back.
- Every target on the drawing is at least 40 px on screen at any zoom, and may be larger than what is drawn.
- Nothing depends on hover. The selected leg shows its length arrow and highlight; hover only adds to that.
- The page can still be scrolled from outside the drawing.

**Layout on tablets**
- The hint takes its own line above the tools, never a narrow column, and is one short sentence. Mouse: "Drag a leg to move it. Click a length to change it." Touch: "Drag a leg to move it. Tap a length to change it."
- With a part selected, its details show with the drawing, without scrolling: beside it when lying flat, over the drawing's lower edge when upright. The drawing pans so the selected part stays in view.

**Short legs, screen and print**
- Each leg is drawn long enough for its end parts plus about 40 units of chain or rope (today 10). A mock of the client's sling at 40 cleared the hooks on screen and in print; the builder should check other fittings and wire rope.
- A shorter leg is never drawn longer than a longer one. Two short legs may look alike; their written lengths tell them apart.
- It applies in Guided too, as both share the same scaling.
- Saved drawings stay as saved until a length in them is changed, so old FWs reprint as they were.

Comparison picture: `100-short-legs-today-vs-idea.jpg` in this group's shared notes folder.

## 6. Cases to cover

1 to 4 legs; masterlink, masterlink assembly and none; wire rope and chain; all fittings; lengths equal, mixed, not entered ("? m"), 0.5 m beside 30 m; a leg between two masterlinks (it can't swing: moving a masterlink moves it, and its length is typed); a leg at the edge of the drawing area (it stops there); the browser taking the pointer away mid-drag.

## 7. Boundaries

- Leave alone: the paper form's layout, part shapes, Guided's questions, saved versions, the parts list.
- Not included: turning parts freely, a grid, multi-select, free text on the drawing.
- Not solved here: at a masterlink assembly the hammerlocks of two legs overlap whatever the lengths, because both hang from one point.

**Order of work.** Merge #104 and #108 first: they change `labels.ts`, `SlingSvg.tsx`, `geometry.ts` and one line of `CustomEditor.tsx`, and fix the stray length. The #95 branch changes the print sheet but not these files, except three lines of `sling.ts`. #45, #69 and #70 set today's drag and scale behaviour, so `DESIGN.md` needs updating with the build.

## 8. Done when

- [ ] Someone who hasn't used it draws the client's sling in Custom without help, once with a mouse and once on a real tablet
- [ ] No drag of a leg, end or masterlink changes any length, however unsteady; a tap or click changes nothing
- [ ] Changing one length moves no other leg, unless the sling no longer fits
- [ ] In that sling no hook, length or label overlaps another, on screen or in print (one, two and four slings to a page)
- [ ] Every action above works by touch, by mouse and without dragging; targets measure 40 px or more at 768, 1024 and 1366 px wide
- [ ] `npm test` and `npm run typecheck` pass

## 9. Questions to pass on to C&C

1. What were you trying to draw, and what did you expect to happen when you dragged?
2. Did you drag to move a leg, or to change its length?
3. Were the two 0.8 m legs meant to be 0.8 m, or did they end up that way?
4. Was that on a computer or a tablet? Which tablet, and do you use a pen or a finger?
5. When some legs are much shorter, how do you draw them on paper: to scale, or just short with the length written?
6. Is a sling with two short and two long legs common? If so, should Guided be the usual way to draw it? (Guided already takes a different length per leg.)

None of these stops the build. Answer 3 or 5 could change "Short legs"; answer 4 decides which tablet to test on.
