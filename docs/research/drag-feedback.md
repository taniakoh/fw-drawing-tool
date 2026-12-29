# Drag feedback in drawing editors: cursors, highlights and guides

Researched 29 Dec 2026. Question: how do established drawing editors show that something can be dragged, is being dragged and will snap or attach, and what should the Custom editor copy? Terms follow `CONTEXT.md` (Sling, Leg, Masterlink, Part label, Finished length).

Sources are primary only: source code of tldraw, Excalidraw, draw.io and React Flow (each pinned to the commit read), Chromium source, Microsoft and Figma help pages, MDN and the W3C specs.

**How it was read, and its limits.** Source files were read through a page-reading tool that summarises, not downloaded, so links go to the file and **not to a line**. Check a link before relying on an exact value. None of the editors was run: what is said here is what the code or help page says. **Not reached:** Canva's alignment help page (404), so Canva is not covered. Excalidraw's `App.tsx`, which sets its hover and drag cursors, and draw.io's own `Graph.js` and `Sidebar.js`, which can override the library defaults below, were not read.

## Summary

1. **Most cursors are the ordinary CSS ones.** Move is `move` or `grab`/`grabbing`, pan is `grab`/`grabbing`, resize is a two-way arrow turned to suit the angle. Custom images are mostly for things CSS has no word for, chiefly **rotate**. tldraw is the exception: it draws its whole set.
2. **The cursor is one signal among several.** The editors also outline what the pointer is over, clear handles away while dragging, light up the target, and draw a line when something snaps.
3. **A snap is shown.** All three drawing editors read draw a guide, and all have a separate mark for **equal spacing**. Our legs snap to equal spacing and show nothing. This is the clearest gap.
4. **Our Custom editor has two mixed signals.** A hung leg uses `ew-resize`, which means resize, and nothing changes on press: parts and legs never show a closed hand. A loose leg's end shows `move` though it turns.
5. **Custom cursors: worth it for one or two cases, not as the main fix.** They do nothing for touch.

## What the Custom editor does now

From `src/client/sling/CustomEditor.tsx`, `SlingSvg.tsx`, `sling.css` and `src/shared/custom.ts`, as in the working copy on the day.

| Dragged | Hover | While dragging | Other signs |
|---|---|---|---|
| Part from the list | `grab`, pale background | `grabbing` everywhere | Good: a chip follows the pointer, then a see-through part at scale; possible places faint, the one under it strong; a reason in words when it can't go there |
| Masterlink | `move` | `move`, unchanged | No hover highlight |
| Leg on a masterlink | `ew-resize` | `ew-resize`, unchanged | No hover highlight; its length beside the moving end; soft snap with no sign |
| Loose leg, middle | `move` | `move`, unchanged | Same |
| Loose leg, end | `move` (the whole leg has one cursor) | `move`, though it turns | A masterlink it could hang on is not lit up |
| Leg between two masterlinks | `pointer` | Doesn't move; a message says why | |
| Length arrow | Resize arrow nearest its angle | Unchanged | Arrow and its background light up on hover |
| Background | `grab` | `grabbing` | |

## 1. Cursors

### Which cursor when

| Action | tldraw | Excalidraw | draw.io (mxGraph) | React Flow |
|---|---|---|---|---|
| Hover something movable | `default`; an outline does the work ([Idle.ts][tl-idle], [ShapeIndicatorOverlayUtil.ts][tl-ind]) | Not verified (`App.tsx`) | `move` ([mxGraphHandler.js][dr-graph], [mxConstants.js][dr-const]) | `grab` ([init.css][rf-init]) |
| Moving it | `move` ([Translating.ts][tl-trans]) | Not verified | Not verified | `grabbing` ([init.css][rf-init]) |
| Dragging a handle or line end | `grabbing` ([DraggingHandle.tsx][tl-handle]) | Not verified | `pointer` on a line's end, `crosshair` on a bend ([mxEdgeHandler.js][dr-edge], [mxConstants.js][dr-const]) | `crosshair` where a connection can start or end; `move` on an edge's end ([init.css][rf-init], [Handle][rf-handle]) |
| Rotate | Custom curved arrow, turning with the shape ([Rotating.ts][tl-rot]) | `grab` from the handle test ([resizeTest.ts][ex-resize]); a custom rotate cursor also exists ([App.cursor.ts][ex-cursor]), where it is used was not verified | `crosshair` ([mxVertexHandler.js][dr-vertex]) | Not looked at |
| Resize | Custom two-way arrow, turned to the selection ([Resizing.ts][tl-resize]) | CSS keyword nearest the angle ([resizeTest.ts][ex-resize]) | CSS keyword nearest the angle ([mxVertexHandler.js][dr-vertex]) | Not in the two stylesheets read |
| Pan | Not verified | `grab` at rest with the hand tool ([App.cursor.ts][ex-cursor]) | None set by the panning handler ([mxPanningHandler.js][dr-pan]) | `grab`, then `grabbing` ([init.css][rf-init]) |
| Can't drop here | No special cursor found; the target just isn't highlighted ([DragAndDropManager.ts][tl-dnd]) | Not verified | Red highlight or red line, not a cursor ([mxGraphHandler.js][dr-graph], [mxEdgeHandler.js][dr-edge]) | The line gets a status class ([ConnectionLine][rf-line]) |

- CSS defines `grab` as something that can be dragged to be moved, `grabbing` as it being dragged, `move` as something to be moved, and `ew-resize` as a two-way **resize** cursor. ([CSS UI 4][css-cursor])
- `no-drop` and `not-allowed` look the same in Firefox on Windows. ([MDN cursor][mdn-cursor])

### Rotated resize cursors

- **With keywords.** Excalidraw keeps the list `ns, nesw, ew, nwse` and steps through it once per 45° of rotation. ([resizeTest.ts][ex-resize]) draw.io does the same with eight directions. ([mxVertexHandler.js][dr-vertex]) Our `resizeCursor()` for length arrows already works this way.
- **With an image.** tldraw writes the exact angle into the SVG, so the arrow matches at any angle. ([useCursor.ts][tl-cursor])

### Custom cursors: who, for what, how built

| | tldraw | Excalidraw |
|---|---|---|
| Used for | Everything: hands, move, pointer, text, resize, rotate ([editor.css][tl-css], [useCursor.ts][tl-cursor]) | Eraser, bucket fill, laser, rotate ([App.cursor.ts][ex-cursor]) |
| Format | SVG in a data URI | SVG in a data URI; the eraser is drawn on a canvas |
| Size, hotspot | 32 × 32, hotspot 16 16 for resize and rotate | Rotate: 24 × 24, hotspot 12 12 |
| Seen on any background | Drop shadow, whose direction stays put as the arrow turns | White line 4 wide under a dark line 1.6 wide |
| Turning | A rotated group inside the SVG, any angle | Steps of 5° |
| Fallback | `pointer` for resize and rotate; the matching keyword for hands and move | `grab` for rotate |

draw.io's handlers and React Flow's base styles use keywords only in the files read.

### Browser rules for `url()` cursors

- A keyword **must** end the list. It is used when no image can be. ([MDN cursor][mdn-cursor], [CSS UI 4][css-cursor])
- The hotspot is two numbers in image pixels from the top left. Left out, it is the image's own or 0 0; outside the image, it is clamped. ([MDN cursor][mdn-cursor])
- **Size:** MDN recommends 32 × 32. Firefox and Chromium ignore images over 128 × 128. ([MDN cursor][mdn-cursor]) Chromium's constant is 128, in screen-independent pixels. ([cursor.cc][cr-cursor])
- **SVG needs a set width and height.** Browsers must support SVG cursors only when they have a natural size. ([CSS UI 4][css-cursor])
- **HiDPI:** Chromium redraws an SVG cursor at the screen's own resolution, so it stays sharp on scaled Windows displays; bitmaps are handled separately. ([event_handler.cc][cr-event]) *Not tested on a Windows machine at 125 % or 150 %.*
- **Near the edge:** Chromium drops a custom cursor that would not fit wholly inside the page's visible area, and goes on to the next in the list. ([event_handler.cc][cr-event]) So it changes back at the window's edge, another reason to keep it small and its fallback close in meaning.
- A raw `#` in a colour ends the data URI early; write `%23`. tldraw's code notes this. ([useCursor.ts][tl-cursor])
- **Touch:** on iPadOS only `text` changes the pointer. ([MDN cursor][mdn-cursor]) A finger has no pointer to change (inference), so on tablets every sign must be in the drawing.

### Keeping the cursor right during a drag

- With pointer capture, the browser treats the pointer as always over the capturing element. ([Pointer Events 3][pe3]) The Custom editor captures on the pressed part, so that part's hover cursor should stay for the whole drag (inference). A drag cursor has to be set on purpose, as `is-panning` does already.

## 2. Hover highlight before press

- **tldraw** outlines the shape under the pointer, 1.5 px on screen at any zoom, in the selection colour. It shows only when idle or editing, and never for a coarse pointer (touch). ([ShapeIndicatorOverlayUtil.ts][tl-ind])
- **tldraw's handles** fill with the selection colour on hover, only on devices that can hover. ([editor.css][tl-css])
- **React Flow** gives a hovered node a faint shadow and a selected one a firm ring. ([style.css][rf-style])
- **draw.io** relies on the `move` cursor over a movable cell in the handler read. ([mxGraphHandler.js][dr-graph])

## 3. The thing being dragged

**How it is drawn**
- **tldraw** moves the shape itself. ([Translating.ts][tl-trans])
- **draw.io's library** draws a dashed black rectangle by default and leaves the shape until release. Live preview exists but `maxLivePreview` is 0. ([mxGraphHandler.js][dr-graph]) *The draw.io app may turn it on; not verified.*
- **React Flow** draws the pending connection as a line above the rest. ([ConnectionLine][rf-line], [init.css][rf-init])

**What hides or stays**
- **tldraw:** the selection box and the resize and rotate handles go while moving or rotating; neither state is in the lists that show them. ([SelectionForegroundOverlayUtil.ts][tl-sel]) Outlines on selected shapes go too. ([ShapeIndicatorOverlayUtil.ts][tl-ind])
- **draw.io:** with live preview, handles hide and come back at the end. Labels stay. ([mxGraphHandler.js][dr-graph]) When a handle is dragged with live preview, only that handle stays. ([mxVertexHandler.js][dr-vertex], [mxEdgeHandler.js][dr-edge])
- **Excalidraw:** the box round several selected things goes while rotating. ([interactiveScene.ts][ex-scene]) *Whether handles hide during a move was not settled.*
- **Figma** shows the size in a blue label under the selection. ([Figma, position and dimensions][fig-pos]) *The page doesn't say whether it stays during a drag.*

No source read hides labels or dimensions during a move.

## 4. Snap guides

| Editor | Lined up | Equally spaced | Reach |
|---|---|---|---|
| tldraw | 1 px line with a small × on each point ([SnapIndicatorOverlayUtil.ts][tl-snap]) | A line across **every** equal gap, with end ticks and a centre tick ([SnapIndicatorOverlayUtil.ts][tl-snap], [BoundsSnaps.ts][tl-bounds]) | Not read. Snaps only when the pointer is slow ([Translating.ts][tl-trans]) |
| Excalidraw | 1 px red line (`#ff6b6b`) with × marks ([renderSnaps.ts][ex-snaps]) | Line with end ticks and two short ticks in the middle ([renderSnaps.ts][ex-snaps]) | 8 px on screen at any zoom ([snapping.ts][ex-snapping]) |
| draw.io | Dashed red 1 px line across both shapes ([mxGuide.js][dr-guide], [mxConstants.js][dr-const]) | Solid lines; equal spacing beats alignment ([mxGuide.js][dr-guide]) | 2 px, or half the grid ([mxGuide.js][dr-guide]) |
| Figma | Red guide ([Figma, position and dimensions][fig-pos]) | Not verified for a drag | Not stated |
| Visio | Dashed lines ([Visio, align and position][vis-align]) | Arrows when the spacing matches nearby shapes ([Visio, align and position][vis-align]) | Not stated |

- In tldraw, Excalidraw and draw.io the line belongs to the snap: it is drawn only when one is found.
- Line width and mark size are divided by the zoom in tldraw and Excalidraw, so they look the same at any zoom. ([SnapIndicatorOverlayUtil.ts][tl-snap], [renderSnaps.ts][ex-snaps])
- tldraw and Excalidraw let Ctrl switch snapping the other way for that drag. ([Translating.ts][tl-trans], [snapping.ts][ex-snapping])

## 5. Drop and attach targets

- **tldraw** outlines the shape that would take the dragged one, only if it can take it: 2 px against 1.5 px for hover. ([DragAndDropManager.ts][tl-dnd], [ShapeIndicatorOverlayUtil.ts][tl-ind])
- **Excalidraw** outlines in light blue the shape an arrow would attach to. ([interactiveScene.ts][ex-scene])
- **draw.io** uses a 3 px blue highlight for a drop target; for connections, green is valid and red is not. ([mxGraphHandler.js][dr-graph], [mxConstants.js][dr-const])
- **React Flow** puts `connectingfrom`, `connectingto` and `valid` classes on handles, and shows the connection cursor only where a connection can end. ([Handle][rf-handle])
- **Visio** shows a green circle on a connection point, or a green border round the shape, **with words**: "Glue to Connection Point" or "Glue to Shape". ([Visio, add connectors][vis-conn])

Our list-to-drawing drag already does all of this. Dragging a loose leg's end to a masterlink does none of it, though `custom.ts` hangs the leg there.

## 6. Motion limited to one direction

- With Shift, tldraw and draw.io keep the larger of the two movements and drop the other. ([Translating.ts][tl-trans], [mxGraphHandler.js][dr-graph]) Neither file draws a track or an axis for it.
- **Not found:** no source read draws the path a limited drag can follow. The limit shows only in how the thing moves, and in the resize cursor's direction for handles. So the track in recommendation 5 is a design idea, not a copied pattern.
- For turning, tldraw's cursor turns along with the shape, which shows the kind of motion as it happens. ([Rotating.ts][tl-rot])

## Recommendations, ranked

1. **Show the even-spacing snap.** While a swinging leg rests on an even place, draw a thin line with end ticks across each equal gap, level with the leg bottoms, and remove it when the leg leaves. Every drawing editor read marks equal spacing (section 4). Show it only at rest, not during the pull towards it, or it will claim spacing that isn't there yet. For a leg that mirrors another, the two equal gaps are either side of the masterlink's centre line. Keep line and ticks the same size at any zoom.
2. **Open hand on hover, closed hand while dragging, for every part that moves.** `grab` then `grabbing` for masterlinks, hung legs and loose legs, as React Flow does and as our parts list and background already do. This drops `ew-resize` from hung legs, leaving resize arrows to mean only "changes the length". Set it with a class on the drawing during the drag (section 1). Cost: the background is `grab` too, so 3 is needed with it.
3. **Highlight what the pointer is over before the press.** Light up the masterlink, leg or leg end in `--cc-sky`, inside `@media (hover: hover) and (pointer: fine)`, as tldraw does. Highlight what will move: the whole leg from its middle, only the end from a loose end. For touch, show it on press.
4. **Light up the masterlink a loose end would hang on.** Reuse `pd-can-drop` and `pd-drop-target` from the parts list. All four code bases and Visio mark the attach target (section 5).
5. **Show sideways-only motion in the drawing.** While a hung leg is dragged, draw a faint level line through its bottom end with a small arrow each way. No editor read does this (section 6), so try it with staff before keeping it. It also works on touch, which a cursor can't.
6. **Clear handles, keep numbers.** During a drag, stop length arrows lighting up and drop the selection styling not on the moving part. Keep all lengths and Part labels, and keep the moving leg's length beside its end. Matches tldraw and draw.io (section 3).
7. **One custom cursor: rotate, for a loose leg's end.** CSS has no rotate keyword, and both tldraw and Excalidraw draw one. Build it as Excalidraw does: 24 × 24 SVG data URI with width and height set, hotspot `12 12`, white line under a dark one, `%23` for colours, ending in `grab`. A second one, a hand with side arrows for hung legs, is optional; do 5 first.

**Are custom cursors worth it?** Yes for rotate, no as a full set. They are cheap and work offline as data URIs. But they do nothing for touch, vanish at the window's edge in Chromium, and can't show snapping or attaching. Drawing our own hands would copy tldraw's upkeep for little gain, since Windows already has cursors for the CSS keywords.

**Leave as is:** the part moving live rather than as a dashed ghost, the parts-list drag, and `resizeCursor()`.

**Print:** put every new mark in the Custom editor's overlay (the `children` of `SlingSvg`) and every new style under `.pd-svg--edit`, so none reaches the printed drawing. The existing print tests should still pass unchanged.

[tl-cursor]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/editor/src/lib/hooks/useCursor.ts
[tl-css]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/editor/editor.css
[tl-sel]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/overlays/SelectionForegroundOverlayUtil.ts
[tl-ind]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/overlays/ShapeIndicatorOverlayUtil.ts
[tl-snap]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/overlays/SnapIndicatorOverlayUtil.ts
[tl-bounds]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/editor/src/lib/editor/managers/SnapManager/BoundsSnaps.ts
[tl-idle]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/childStates/Idle.ts
[tl-trans]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/childStates/Translating.ts
[tl-rot]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/childStates/Rotating.ts
[tl-resize]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/childStates/Resizing.ts
[tl-handle]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/childStates/DraggingHandle.tsx
[tl-dnd]: https://github.com/tldraw/tldraw/blob/4ef85f2787670b6eaaf5e4f94786dac1bac9bd93/packages/tldraw/src/lib/tools/SelectTool/DragAndDropManager.ts
[ex-cursor]: https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/excalidraw/components/App.cursor.ts
[ex-resize]: https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/element/src/resizeTest.ts
[ex-snaps]: https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/excalidraw/renderer/renderSnaps.ts
[ex-snapping]: https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/excalidraw/snapping.ts
[ex-scene]: https://github.com/excalidraw/excalidraw/blob/65d0ecd9010eb5aaba3e504ca7c5bf851e36489e/packages/excalidraw/renderer/interactiveScene.ts
[dr-graph]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/handler/mxGraphHandler.js
[dr-vertex]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/handler/mxVertexHandler.js
[dr-edge]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/handler/mxEdgeHandler.js
[dr-pan]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/handler/mxPanningHandler.js
[dr-guide]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/util/mxGuide.js
[dr-const]: https://github.com/jgraph/drawio/blob/cdf72adce764bcc945fab900b1213df3013418ec/src/main/webapp/mxgraph/src/util/mxConstants.js
[rf-init]: https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/packages/system/src/styles/init.css
[rf-style]: https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/packages/system/src/styles/style.css
[rf-handle]: https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/packages/react/src/components/Handle/index.tsx
[rf-line]: https://github.com/xyflow/xyflow/blob/69efc8ec49fd8521326898377a568ece0870da7b/packages/react/src/components/ConnectionLine/index.tsx
[mdn-cursor]: https://developer.mozilla.org/en-US/docs/Web/CSS/cursor
[css-cursor]: https://drafts.csswg.org/css-ui-4/#cursor
[pe3]: https://www.w3.org/TR/pointerevents3/
[cr-cursor]: https://chromium.googlesource.com/chromium/src/+/HEAD/ui/base/cursor/cursor.cc
[cr-event]: https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/core/input/event_handler.cc
[fig-pos]: https://help.figma.com/hc/en-us/articles/360039956914-Adjust-alignment-rotation-position-and-dimensions
[vis-align]: https://support.microsoft.com/en-us/visio/align-and-position-shapes-in-a-diagram
[vis-conn]: https://support.microsoft.com/en-us/visio/add-connectors-between-visio-shapes
