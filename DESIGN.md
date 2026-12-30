---
name: FW drawing tool
description: C&C Fabrication Worksheets on screen, where every sling is a stamped ID tag that fills in as you answer.
colors:
  cc-blue: "#003da5"
  cc-blue-deep: "#002a73"
  cc-sky: "#49b6f1"
  cc-pale: "#eaf5ff"
  focus-halo: "#cfe6ff"
  cc-ground: "#eef0f3"
  cc-card: "#ffffff"
  cc-ink: "#1d2633"
  cc-ink-2: "#59626e"
  disabled-ink: "#56616f"
  cc-line: "#e1e4e9"
  cc-line-strong: "#c3c9d1"
  tag-neutral: "#d3deeb"
  wire-ink: "#0b2540"
  wire-wash: "#dcf0fc"
  wire-badge: "#0a5d93"
  canvas: "#f6f7f9"
  danger: "#a01c1c"
  cc-warn-bg: "#fff4d6"
  cc-warn-ink: "#7a4b00"
  cc-ok: "#1d7a46"
  ok-wash: "#e3f4ea"
  staging: "#ffd86b"
  staging-ink: "#3d2a00"
typography:
  headline:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  ask:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  question:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.3
  tag-label:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    letterSpacing: "0.04em"
  stamp:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "0.06em"
    fontFeature: "tnum"
  body:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  label:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 600
  control:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  caps:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  mark: "4px"
  inner: "6px"
  input: "8px"
  note: "10px"
  card: "12px"
  pill: "999px"
  control: "8px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "22px"
  xl: "28px"
components:
  button-primary:
    backgroundColor: "{colors.cc-blue}"
    textColor: "{colors.cc-card}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.cc-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-blue}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.cc-pale}"
  button-disabled:
    backgroundColor: "#eef2f7"
    textColor: "{colors.disabled-ink}"
  input:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-ink}"
    rounded: "{rounded.input}"
    padding: "0 12px"
    height: "40px"
  toggle-chip-on:
    backgroundColor: "{colors.cc-pale}"
    textColor: "{colors.cc-blue}"
    rounded: "{rounded.control}"
    height: "40px"
  card:
    backgroundColor: "{colors.cc-card}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  sling-tag:
    backgroundColor: "{colors.cc-card}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  tag-head:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-ink}"
    height: "48px"
  tag-badge-wire:
    textColor: "{colors.wire-badge}"
    rounded: "{rounded.mark}"
  tag-badge-chain:
    textColor: "{colors.cc-blue}"
    rounded: "{rounded.mark}"
  choice-card:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-ink}"
    rounded: "{rounded.card}"
    padding: "14px 16px"
    height: "128px"
  choice-card-on:
    backgroundColor: "{colors.cc-pale}"
    textColor: "{colors.cc-blue}"
  note-check:
    backgroundColor: "{colors.cc-warn-bg}"
    textColor: "{colors.cc-warn-ink}"
    rounded: "{rounded.note}"
    padding: "9px 12px"
  note-suggestion:
    backgroundColor: "{colors.cc-pale}"
    textColor: "{colors.cc-blue}"
    rounded: "{rounded.note}"
    padding: "9px 12px"
  note-plain:
    backgroundColor: "{colors.cc-ground}"
    textColor: "{colors.cc-ink-2}"
    rounded: "{rounded.note}"
    padding: "9px 12px"
  top-bar:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-blue}"
    padding: "0 24px"
    height: "56px"
---

# Design System: FW drawing tool

Scope: screen only. Print stays the paper form, untouched: every rule below lives inside `@media screen`, and nothing here may change the printed FW.

## Overview

**Creative North Star: "The Stamped Sling Tag"**

Each sling is an ID tag of the kind C&C fixes to finished gear: a white card whose head names the sling, carries a WIRE or CHAIN badge and stamps its spec on as the requestor answers. The rest of the screen is a calm grey workbench in C&C's own blues, so the tag is the loudest thing on it.

The world is a calm, neutral workspace: grey ground, white cards with thin lines, grey labels, and C&C Blue only for the main action, selection and the drawing ink. It is plain for a mixed-age office staff: 8px-cornered buttons and 40 to 44px targets with compact 13 to 15px text, so a whole FW fits on a laptop screen, one question at a time, labels in plain words above every field. Colour always travels with a word or a shape; nothing is told by colour alone.

**Key Characteristics:**
- Neutral grey ground, white cards with a 1px line and no shadow; only popovers and dialogs lift.
- C&C blue for primary actions, selection borders, links and every line drawing; the bars are white.
- Sling tags with a white head, an outlined WIRE/CHAIN badge and a stamped spec line.
- 8px controls, 40px minimum height, 3px C&C Blue focus ring.
- Green means done and nothing else.

## Colors

C&C's website blues on a cool near-white, with amber reserved for checks and green reserved for done.

### Primary
- **C&C Blue** (cc-blue): the C&C mark, primary buttons, selected borders, link text, step-rail done discs, the CHAIN badge, and the stroke of every sling drawing and choice glyph.
- **Deep Harbour Blue** (cc-blue-deep): primary hover only.

### Secondary
- **Wire Sky** (cc-sky): the selected part in Custom. The WIRE badge itself is a deeper sky (wire-badge) so it reads on white.
- **Pale Selection Blue** (cc-pale): hover wash on buttons, selected chips and choice cards (a choice card's hover is the blue border only, so hover never looks picked), Suggestion notes, the halo around the current step.
- **Focus Halo** (focus-halo): input focus ring and text selection.

### Tertiary (status)
- **Check Amber** (cc-warn-bg / cc-warn-ink): Check notes only, always with the triangle icon and the word "Check". The Linked Excel is the one exception: its sheet shades rows to check in this amber, with the reason in words under Flag, and its headings are C&C Blue.
- **Done Green** (cc-ok / ok-wash): the tick + "Drawn" on a finished sling and its strip card and "· current" in version history. Recommended-choice hints ("usual for 4 legs") also use it.
- **Staging Yellow** (staging / staging-ink): the "Staging · made-up data" pill in the bar, nowhere else.

### Neutral
- **Workbench Ground** (cc-ground): page background and plain Notes. The Custom drawing sits on the slightly lighter Canvas (canvas).
- **Card White** (cc-card): cards, tags, inputs, secondary buttons.
- **Ink** (cc-ink) / **Ink 2** (cc-ink-2): text and secondary text (labels, customer name, column heads).
- **Disabled Ink** (disabled-ink): disabled buttons and not-yet-reached steps.
- **Line** (cc-line) / **Line Strong** (cc-line-strong): input and table borders / button, chip and choice borders, dashed "add sling" outline.

### Named Rules
**The Green Means Done Rule.** Green is for finished things (DRAWN, current version, the recommended pick). Plain notes are neutral grey, never green.

**The Word Beside Colour Rule.** Every colour state carries a word or icon: WIRE/CHAIN on the strip, Check/Suggestion/Note on notes, a tick in DRAWN and done steps.

## Typography

**Body Font:** Poppins 400/500/600, self-hosted via @fontsource (with system-ui, Segoe UI fallback). Never a CDN: the app runs offline on C&C's server.

**Character:** one geometric sans in three weights; hierarchy comes from size and the tracked-caps stamp, not a second face.

### Hierarchy
- **Headline** (600, 22px, -0.01em; 20px under 600px): the FW D/O No. and page titles. Customer sits beside it at 16px/500 in Ink 2.
- **Guided question** (600, 20px, -0.01em): the one thing to answer on screen.
- **Question** (600, 16px): the selected sling's name ("Sling A" in the sling head) and panel titles.
- **Section heading** (600, 15px, sentence case); strip card names 14px/600. One heading style everywhere; no tracked caps for headings.
- **Spec line** (500, 13px, Ink 2, tabular figures): size and construction · legs · lengths · Qty, in the sling head and (normal case) on strip cards, separated by trailing dots so a wrapped line never starts with one.
- **Body** (400, 15px, 1.5): running text; controls and inputs at 14px/500.
- **Label** (600, 13px, Ink 2): field labels above inputs. Caps labels and table heads 11.5px/600, 0.06em.

### Named Rules
**The Caps Rule.** Tracked caps appear only in small 11 to 12px labels: the WIRE/CHAIN badge, table heads, the Check/Suggestion/Note word. Headings, questions, buttons and spec lines are sentence case.

## Layout

Workspace editor: an FW has one bar and no app top bar (the C&C top bar with "Fabrication Worksheets" shows only on the FW list and the "not found" page). The FW bar (56px, white, 1px bottom line, painted the full window width; its contents keep to the page's column, so on a wide screen the back button lines up with the sling's left edge and the History button with its right): the back button "‹ All FWs" (chevron + words, 15px/600 C&C Blue, Pale on hover; tooltip "Back to all FWs (Esc)"; disabled while saving; the C&C logo shows only on the list's top bar) | a 1px divider | the FW title as an h1 button (D/O No. at 16px/600, customer 15px Ink 2, a 13px Ink 2 summary "Due 28/09 · 2 tests" or an amber "Add D/O No. and customer" naming only what is still empty, and a chevron) | "FW-4 · version 1" in 11.5px Ink 2 | on the right the Staging pill, the amber dot + "Unsaved changes" ("Not created yet" on a new FW), Print (secondary, on a saved FW; disabled with unsaved changes, the amber "Unsaved changes" beside it saying why), Save (Create FW on a new FW, the only filled button) and, on a saved FW, a 40px icon-only History button (Lucide History, the clock with a back arrow most apps use; labelled "Version history") whose panel holds a "VERSION HISTORY (n)" caps label and the version list with Revert, then a 40px icon-only danger-red bin "Delete FW" that deletes the whole FW after asking (the same "Delete D/O 09/0974?" question as the list, adding ", along with your unsaved changes" when there are any) and goes back to the list. Duplicate and Delete are also on the FW list, in each row's ⋮ menu. With unsaved changes Revert is disabled and an amber line says "Save or discard your changes before going back to an older version." After a save, a green tick + "Saved as version 4" stands where "Unsaved changes" was for 4 seconds. A Save or Revert that fails keeps everything on screen and says so in an amber note above the sling (role alert): "Couldn't save. Your changes are still here: check the connection and press Save again." If a newer version was saved elsewhere since this one was opened, Save saves nothing and an amber note (role alert) says "Not saved. Version 3 was saved on another screen (…) after you opened version 2.", with "See version 3 in a new tab", "Save mine as version 4" and "Discard mine, use version 3" (which asks first); Revert then shows the newer version instead and says so. An FW that can't be fetched says "FW-4 couldn't be opened" with Try again, unless the server says it doesn't exist ("FW-4 not found"); the FW list shows "Loading FWs…" and, if it fails, "The FWs couldn't be loaded." with Try again. A sling whose drawing crashes is replaced by an amber note (role alert), "Sling A can't be shown." with Try again, adding "Your work is still here: press Save to keep it." (Create FW on a new FW) when anything is unsaved; the rest of the FW still works. If anything else on the FW crashes, a "This FW can't be shown" page says "Something went wrong, but your changes are still here. Save them, then try again." with Save (or Create FW), Try again and All FWs, or, with nothing unsaved, "Something went wrong. Nothing is lost: the saved FW is as it was." (#93). The job details (D/O No., Customer, Date, Required by date + time, Tests as toggle chips, Requestor) live in a panel that hangs from the title over the drawing (max 640px, two columns, one under 860px): hovering the title opens it and it tucks away 200ms after the pointer leaves (the gap is bridged) or on Esc; clicking the title, or using any field in it, pins it open (aria-expanded), and Done, Esc, the title again or a click outside closes it. If D/O No. or Customer is empty, clicking the title puts the cursor in the first empty one. A new FW opens with it closed, so the drawing question is what you see first; the amber "Add D/O No. and customer" in the title is the reminder, and Create FW opens the panel at the empty field. Leaving an FW (All FWs, Esc or the browser's Back) goes straight to the list when nothing is unsaved; otherwise one prompt says what is lost: "Discard this FW?" / "It hasn't been created yet, so what you've entered is lost." (Discard, Keep editing) on a new FW, "Discard your changes?" / "FW-4 stays as version 3. Only the changes since then are lost." (Discard changes, Keep editing) on a saved one. Esc leaves only when nothing else uses it: not in a text field, not with a menu, dialog or list open, not with the details pinned, not in full screen, not while saving, and not in Custom with a part being placed or selected; each of those takes the Esc first. Below the bar (900px wide and up, or 700px tall and up, so an upright tablet too) the page is at least one window, min 560px: the selected sling stretches to fill it on any screen, however large, with the "How do you want to draw this sling?" choices kept as one compact group centred in it (at least 380px; a long Guided panel scrolls inside), and the slim strip sits at the bottom, pinned there from 900px wide (taller content scrolls under it; not in Guided, whose Back / Next bar has that place): the "SLINGS ON THIS FW · 2 slings" caps label inline, then one card per sling (220px, up to 300px). A card's first line is its name and, once drawn, the small Wire / Chain tag from the sling's header; an unfinished sling adds "In progress" or "Not drawn" at the right (a finished one says nothing). Its second line, for a drawn sling, is what tells slings apart at a glance, in 14px/600 Ink: "16mm · 4-leg · 2 m", then " · ×2 sets" in Ink 2; short of room, the quantity drops out whole rather than being cut, and the card's title holds the full spec line. An unfinished sling shows its line in 13px Ink 2 ("Answering questions", "No details yet"). No thumbnail: at strip size a drawing can't be read. The selected card, when there is more than one sling, carries a 40px danger-red bin "Remove Sling A" at its right, which asks first if the sling has any work. Once the sling on screen has a drawing that prints, a dashed 144px "Copy Sling A" card follows (just "Copy", 90px, under 1100px wide): it adds the same sling (drawing, quantity and typed line) as the last one and shows it, ready to change. Then a dashed 120px Add sling card. Up to 4 slings; at 4 both go, with no message. Under 860px the cards wrap onto a second row, so nothing is off the edge. Only the selected sling shows on screen. From 900px wide its card is as tall as the tallest drawn sling on the FW, so switching slings doesn't resize it. Room for the page's scrollbar is always kept (not in full screen), so nothing shifts sideways when it comes or goes. The paper header (date, D/O No., customer, required by, ticks) and footer (the five sign-off boxes) are print-only copies in the sheet, so print always shows every field and every sling.

Inside a sling, Guided is the step row across the full width over two columns (questions 1fr, at least 320px | live drawing 1.6fr), with Back / Next in a bar pinned to the bottom of the screen; until legs are answered there is nothing to draw, so "How many legs?" stands alone, centred (max 1040px), its five answers in one row (three per row under 820px); a finished tag is drawing (2fr) | materials and notes (1fr); both collapse to one column when the tag is under 760px (container query). The drawing appears once legs are answered: from "Wire rope or chain?" it shows that many legs, as wire rope until chain is picked ("How many legs?" stands alone, since before that it would only be a guess). The tag shows no WIRE/CHAIN badge until wire or chain is answered. A 1-leg sling draws as a short wide strip, but sits beside the questions like any other, so the question stays put when the drawing appears. "Change answers" on a finished sling reopens Guided with every step ticked, and the sling stays finished meanwhile: each answer goes straight into the drawing (and into a description Guided wrote), so saving or printing before "Finish drawing" never leaves the drawing box blank. Guided asks one thing per step: Legs, Wire or chain, Size, Top (multi-leg: masterlink or assembly), then for chain Joined with (Top on a 1-leg chain) and Ends, for wire Top end, Bottom end and Add-ons, then Length and Quantity. A new sling first asks "How do you want to draw this sling?" with Guided and Custom cards; Guided's Legs question also offers "Other shape" (5 cards, 3 + 2), which opens Custom on a blank drawing. Choice cards sit in a grid that never leaves one card alone on a row: 2 answers in 2 columns, 3 in 3, 4 as 2 × 2, 5 as 3 + 2, and 2 columns when the question is under 340px, where an odd last answer spans the row. Per-leg rows are one grid with the column heads (Fitting, Size, Type code) said once above them. Spacing steps of 6, 10, 16, 22 and 28px. Pages are at most 1560px wide (the FW editor grows with a big screen: 88% of the window, 1560 to 1920px, so the drawing gets the room), centred, with 24px sides (16px under 860px).

The start screen ("How do you want to draw this sling?") is one centred column up to 880px: the Guided and Custom cards side by side (Lucide icon: ListOrdered for Guided, PencilRuler for Custom; icon, title and description centred as one group), and nothing else: a blank sling has no printed line yet. (A sling that only has typed text, no drawing, shows its Printed line and a Qty box under the cards.)

Custom is three columns: the parts list (210px; Top, Legs, Fittings, Rope ends, Add-ons, each a 40px row with its picture; the fittings come first so they show without scrolling), the drawing on the canvas grey with a 1px Line border, and the details panel (280px white card) only while something is selected. From 900px wide the panel is at most as tall as the drawing and its fields scroll inside it, the part's name and Close staying at the top, so the drawing is in view whatever is being changed. On a tablet on its side (900 to 1100px wide) it is the same three columns with a 180px parts list. On an upright tablet (701 to 899px wide) the panel opens under the drawing, beside the parts list, its fields two to a row; from 900px tall the drawing gives up 300px of its height for it, so a leg end's or a masterlink's controls show without scrolling. At 700px and under everything stacks, the panel last. Over the drawing and the panel a short hint says what a click will do ("Click a part to edit it. Drag it to move it. Click a length to type it." when nothing is being placed; "Tap" where a finger is the main pointer, which is told to tap a part and tap where it goes, as it can't drag one from the list), with a Cancel button beside it while a part is picked, then the drawing tools (Undo, Redo | Zoom out, Zoom in as 38px icon buttons, then Fit as a quiet button), Start again (quiet; asks first) and Done (primary). Under 900px wide the hint has a line of its own above the tools, with room for two lines. The drawing is as tall as the window allows (at least 360px) and opens fitted to the sling and scrolled into view; when the window is resized or a tablet turned it keeps its zoom, unless that would cut off a sling that was showing whole, which is then fitted again; the drawing area's edge shows as a dashed Line rectangle when zoomed out. Undo and redo (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z; in a field they undo the typing instead) step through edits, a whole drag or typing on in one field counting as one step; zoom and pan are not steps. Fit shows the whole sling; the zoom buttons zoom about the middle and Ctrl+wheel about the pointer (from a quarter of the drawing area to four times it); dragging the background pans (a closed hand while it does) and a click on it lets go of the selection. Moving never changes a length, and changing a length never moves another leg (#100). A press moves nothing until the pointer has gone 4px (a finger, 10px); then the part moves by as much as the pointer does and never jumps to it. A leg on a masterlink swings: any part of it dragged stays under the pointer as its bottom goes left or right, level, drawn gently (from 8 units, resting within 3) to even spacing (between two legs, a gap on from them, mirroring one, or straight down when alone), but not to where it already hangs. What a press would take hold of is lit in pale Sky under the pointer, with an open hand that closes while it is held; a loose leg's ends have a turning arrow (the one custom cursor), two-way arrows are for lengths only, and the empty drawing has the plain pointer. While a leg is dragged (`DragMarks`, never printed) a dashed line stays where it was, small arrows show it goes left and right, Sky bars mark the equal gaps when it rests on an even place, its length sits on the leg in place of its dimension, and the other dimension lines fade; no label is placed anew until it is let go (`followLabels`): labels stay put, or go along with the part they name, and one whose place is then taken glides to its new one; a loose end's possible masterlinks are ringed. Why: `docs/research/drag-feedback.md`. A part carried from the list is shown where it will land; a new leg over a masterlink lights it up and shows hung on it. A leg saved before #100 so short that its parts would be squashed ends a little lower instead. A loose leg is dragged whole by its middle or turned by an end about the other end, and an end dropped on a masterlink hangs there. A masterlink takes the legs hung on it along. A leg between two masterlinks doesn't move by itself, and says so. The leg's length shows beside it, unchanged, while it moves. A drag moves the selected leg if it is within reach, then the nearest; a click always selects the nearest. Without dragging: the arrow keys move what is selected (← →, and ↑ ↓ for a masterlink or a loose leg), 10 units a press, a run of presses one step to undo; − and + beside Finished length, 0.1 m a press. As in every number box, turning the mouse wheel over Finished length scrolls the page and leaves the number alone (`ui/wheel.ts`). A part dragged or placed at the edge stops inside the drawing area. The details panel opening or closing never moves or resizes the drawing: the drawing is fitted to the size it has with the panel open, and with the panel closed that room shows as more canvas on its right (underneath, on an upright tablet). The hint and tools run over both, so the hint never wraps differently when the panel opens. Pointer: drag a part onto the drawing, or pick it (pressed, Pale fill and Blue border) and click; a leg is two clicks, start then end, with a dashed guide, and hangs on a masterlink it starts or ends on. One pick places one part, so the next click never changes another leg; while a part is picked or carried, every place it can go is ringed. Keyboard: masterlinks and legs are tab stops, and so are the ends of the selected leg; Enter selects. Pressing a part places it straight away (masterlinks along the top, legs hung from the first masterlink, ends and fittings on the selected leg end). The selected part draws in Sky with a pale Sky halo. The details panel opens when the pointer is let go, so the drawing never narrows mid-drag. Delete or Backspace deletes; Esc first cancels placing, then lets go of the selection (only the next Esc leaves full screen or the FW). A finished sling shows Edit in Custom beside Change answers; opening it changes nothing until the first edit.

Full screen: every sling tag has a Full screen button at the right of its strip: a 40px icon-only button (Lucide Maximize), named "Full screen Sling A" for screen readers and titled "Full screen". It makes that same tag fill the window (fixed, no border or radius, over the FW bar), so nothing in it starts over: the strip names the sling (the sling tabs are out of sight) and its button becomes the exit icon (Minimize), titled "Exit full screen (Esc)"; Guided (with its Back / Next bar), the finished drawing with its materials, or Custom fills the rest, Custom fitted again to the bigger area (and again on the way out). The FW's own fields (description, quantity, remove) stay on the FW. The rest of the page is inert meanwhile, so focus and clicks stay inside; pop-up lists and confirm dialogs still work. Exit full screen or Esc returns to the FW with focus back on the Full screen button; in Custom, Esc first cancels a part being placed or lets go of the selection, and only the next Esc leaves. Full screen has no All FWs of its own: Exit full screen leads back to the bar.

**Editor hierarchy** (what the eye should land on, in order): 1) the selected sling: its head ("Sling A" 16px/600, spec line) and the panel's current task (task title or Guided question, one primary button); 2) Save, the only filled button in the bar, with the amber dot + "Unsaved changes" beside it; 3) the slim sling strip; 4) the FW title and its summary in the bar, with the job details one hover away; 5) reference info (FW number, version, field labels) in Ink 2. A drawn sling's side panel runs, top to bottom: the actions (Change answers, Edit in Custom), then "PRINTED LINE", or "LINE, NOT PRINTED" while it is still the wording Guided wrote (caps label over a 1px line): the line on a Ground tint, "… – Qty: 2 sets", with a quiet Edit (pencil) that swaps it for a textarea and Done (an empty line is a textarea straight away) and a hint that says whether it prints ("Prints above the drawing on the FW, under the heading.", or "Not printed: the FW has the drawing, its heading and the quantity. Write here anything the drawing doesn’t show, and it prints."; with no drawing to print, "No drawing prints for this sling yet. Write here what to build, and it prints."), then Materials and Notes. Quantity is set only in Guided's last question and on the Materials list. The printed line hides during Guided and Custom. Removing a sling is the bin on its strip card, not a panel button.

## Elevation & Depth

Flat: cards are white on the grey ground with a 1px Line border and no shadow. Only things that float over the page (popovers, the job details panel, dialogs) carry the one Pop shadow.

### Shadow Vocabulary
- **Cards**: no shadow. Every card (sling, strip cards, FW list table) is white with a 1px Line border and 12px corners, set on the grey ground.
- **Pop** (`box-shadow: 0 2px 4px rgba(10, 37, 80, 0.08), 0 18px 40px -12px rgba(10, 37, 80, 0.3)`): popovers, pickers, the job details panel and dialogs.

### Named Rules
**The One Shadow Rule.** There is one shadow, soft and blue-tinted, and only floating things wear it. No hard offsets, no stacked elevations, no shadow on cards.

## Shapes

Two radii: 8px for every control (buttons, chips, inputs, textarea, search, choice cards inside the panel) and 12px for every container (cards, sling, canvas, dialogs). Full pills only for status badges (Staging). The WIRE/CHAIN badge is 4px.

## Components

### Where they live
Part drawings (`SlingSvg.tsx`, #27): shapes like the real hardware in the catalogue pictures (`docs/source/spreadsheet-images`), kept as plain as the workshop's shorthand: a teardrop thimble (the paper's triangle) with its groove, or with a round hole for a solid thimble; a ferrule as a small rounded sleeve; a clipped eye (#55) as the thimble with no ferrule, its tail doubled back along the rope under U-bolt clips on saddles (as many as it has, up to 5 drawn); spelter sockets as a basket then a closed eye or open jaws with a pin; hooks as a shank and an open bowl with a latch, told apart by their outline, not inner detail, so they still differ at print size: an eye hook by a large ring, a clevis hook by square jaws with a long pin (and head) standing well past them, a swivel hook by a small eye on a barrel much fatter than the shank, and a clevis grab hook by the same clevis then a squared, shorter body with a narrow straight slot, no round bowl and no latch; a bow shackle as an Ω on a pin, wider than the pin, and a dee shackle as a D with straight sides as wide as the pin. A shackle or hook takes its shape from its type (Variant, #54); SP and B/N look the same, and only the text says which. Its label on the drawing reads part and type, then size and Type code ("Shackle Dee SP" / "4.75T Gunnebo"); a hammerlock as one rounded link with an eye at each end and its pin as a bar right across the middle, standing out past both sides; a shortening clutch (#56) on the chain just below the top fitting, as a clevis then a rounded body with a link caught edge-on in its pocket, the chain carrying on below it; masterlinks as rings with straight sides (outline and inner edge), the assembly's two sub-links hanging in a V. One stroke weight for parts (the rope line is heavier, and the soft eye is drawn in rope), no fill or shading. A 4-sling A4 FW prints them at about 0.1 mm per unit, so nothing is finer than a few units. Each part keeps its fixed footprint (`TERM_LEN`, `FIT_LEN`, `attachPoint`), so redrawing never moves legs or labels. The reference sheet at `/?parts` (any build) shows each part at that print size and three times larger beside its source picture; "Hide names" numbers the parts and hides the pictures so the workshop can be asked to name them.

The printed FW is its own sheet, `src/client/print/FwPrint.tsx` + `print.css`, built only while printing (the browser's beforeprint): one A4 page like Form 2026/10 (`docs/source/template-fw-rev4.pdf`), the drawing box full width with five sign-off boxes under it (only Requestor is filled in; the rest are filled in on paper), the box whole for one sling, halves for two, quarters for three or four, each part with a heading read off the drawing ("2-legged chain sling", or "2-legged wire rope and chain sling" when Custom mixes them), the quantity ("Qty: 1 set") and the drawing, which gets the rest of the space (#95). The Printed line prints small under the heading only when it isn't the wording Guided wrote; a sling with nothing drawn yet, or with Guided still unfinished (its drawing holds default answers), prints just its Printed line and quantity. A Custom drawing prints as it stands, finished or not, once it has a leg. The materials list, "not on list" flags and cut length stay off the page. Versions store data, not the layout, so an old FW reprints on the current form. Everything on the sheet prints black on white, what the requestor filled in too. Everything on screen is `no-print`. If a drawing crashes, its place on the sheet says "This drawing didn't print. Please print the FW again.": the one line that isn't on the paper form, on purpose, as a blank box could be missed (#93). The corner line reads "FW-4 · version 3 · printed 25 Nov, 2:20 pm" ("with unsaved changes" after the version if Ctrl+P prints unsaved edits). Printing a saved FW with no unsaved changes records that version and time (opening the print dialog counts; the browser doesn't say if it was cancelled), the version history shows "Printed 25 Nov, 2:20 pm" under it with a print icon, and a note above the sling says "Version 3 is printed, and the paper is up to date." in Pale blue. The same line turns amber when the paper is out of date, so the first edit doesn't move the sling (the "isn't finished" note goes quiet while editing but keeps its room for the same reason): "Version 3 was printed. After saving, print again and replace the paper in the workshop." while editing, then "Version 3 was printed. Print version 4 and replace the paper in the workshop." once saved, until that version is printed. In the same place, by the same quiet-while-editing rule as "isn't finished": "Sling A has details missing, and prints without them." and, on a duplicate not yet given one, "This FW has no D/O No. yet, so it prints without one." None of these ever blocks saving or printing.

Tokens are in `src/client/ui/tokens.css` (`--cc-*`, `--r-*`, `--t-*`, `--h-*`, `--shadow-*`). Screen styles are in `src/client/ui/ui.css`, all inside `@media screen` so the printed FW never changes. Open `/?ui` on the dev server to see every component working.

| Component | File | Use it for |
|---|---|---|
| `Button` (`primary` · `secondary` · `quiet` · `danger`, optional `icon`, `size="big"`) | `src/client/ui/controls.tsx` | every action; one primary per area |
| `DownloadLink` (`href`) | `src/client/ui/controls.tsx` | a file download that looks like a secondary button |
| `IconButton` (`icon`, required `label`) | `src/client/ui/controls.tsx` | drawing toolbar (undo, zoom) |
| `Icon` | `src/client/ui/Icon.tsx` | Lucide (`lucide-react`, bundled so it works offline), mapped to our names; the one icon set, never emoji or hand-drawn UI icons |
| `ToggleChip` | `src/client/ui/controls.tsx` | test ticks (keeps the paper's word-then-box order in print) |
| `Note` (`warn` · `suggest` · `info` · `done`) | `src/client/ui/controls.tsx` | rule notes; screen only |
| `ChoiceCard` (`title`, optional `description`, `glyph`, `hint`) | `src/client/ui/controls.tsx` | Guided answers |
| `StepRail` | `src/client/ui/controls.tsx` | Guided steps |
| `SlingTag` (`item` wire/chain/null, `stamps`, `done`, `actions`) | `src/client/ui/controls.tsx` | each sling on an FW |
| `Picker` (type to filter, "Use '30mm' (not on list)") | `src/client/ui/aria.tsx` | every part-list pick |
| `useConfirm()` + `ConfirmProvider` | `src/client/ui/aria.tsx` | "Are you sure?" questions; never `window.confirm` |
| `ErrorBoundary` (`fallback`, optional `resetOn`) | `src/client/ui/ErrorBoundary.tsx` | a message in place of a part that crashes; put it below the state that holds unsaved work |
| `PopoverButton` | `src/client/ui/aria.tsx` | small panels such as History |

`Picker`, the confirm dialog and `PopoverButton` take their keyboard and screen-reader behaviour from React Aria Components (ADR 0002); everything else is plain React. New hard controls (menus, tooltips, tabs) also come from React Aria, styled here.

### Buttons
- **Shape:** 8px corners, 40px minimum height, 16px side padding, 1.5px border; Guided Back/Next are 48px tall and at least 110px wide, in a white bar pinned to the bottom of the screen (the step row above the question already says where you are). Next names where it goes ("Next: Bottom end"); Back is left out on the first question.
- **Primary:** C&C Blue fill, white text; hover Deep Harbour Blue.
- **Secondary:** white with Line Strong border and C&C Blue text; hover Pale fill and blue border.
- **Link:** blue 500 text, underline on hover. "Add sling" is a dashed card at the end of the sling strip.
- **Disabled:** #eef2f7 fill, Disabled Ink text, Line border, full opacity.
- **Focus:** 3px C&C Blue outline, 2px offset, everywhere (Wire Sky was under 3:1 on white). Inline SVG icons (18px, 2.2 stroke, round caps) may sit inside buttons.

### Chips (test ticks)
- **Style:** 40px, 8px corners, Line Strong border, real checkbox (20px, blue accent) after the word.
- **State:** on = Pale fill, blue border, blue text, ticked box.

### Cards / Containers
- **Corner Style:** 12px. **Background:** Card White. **Shadow:** none. **Border:** 1px Line. **Padding:** 16px 18px.

### Inputs / Fields
- **Style:** white, 1.5px Line border, 8px radius, 40px tall, 14px text. Search is a 42px pill.
- **Focus:** border turns C&C Blue with a 3px Focus Halo ring.

### Navigation
- **Top bar:** on the FW list and Part lists only: 56px white with a 1px bottom line, its contents kept to the page column like the FW bar; the C&C mark (20px/600, C&C Blue) and "Fabrication Worksheets" (14px/500, Ink 2; hidden under 600px), then on the right a "Part lists" link (14px/500 blue; Ink 600 on its own page) and the Staging pill. An FW uses the FW bar instead (see Workspace editor).
- **Part lists page:** a "Find a list" search box, then the lists grouped by part type (Wire rope, Chain, Masterlink, Hammerlock, Shackle, Hook, Wire rope clip, Shortening clutch) under small-caps Ink 2 headings. A part type with Variants has a types card (each type's drawn shape, and for hooks its unit, in small Ink 2 under its name; adding one needs a name on the first row, then "Drawn as" and, for hooks, "Sized in" selects on the next) and one sizes card per type ("Shackle Bow SP sizes"); a hidden type's sizes card has a greyed title and says its sizes aren't offered. One white card per list in a grid (at least 300px wide), each entry a 44px row with quiet Rename and Hide buttons; a hidden entry is struck through in Disabled Ink with a small caps HIDDEN and a Show button. An Add field and button close each card; a refused change says why under it. A Change log card below lists every change, newest first, with its date.
- **Step rail:** one row of numbered step pills across the Guided pane, each naming its step. Current = solid C&C Blue with white text; done = Pale with blue text and a ticked blue number, click to go back; later = Line border, disabled ink, waiting. Steps already answered ahead of the current one (after going back, or after "Change answers", which opens every step) stay ticked and open, so going back never loses the way forward and the tag keeps its stamps. On a narrow screen the row slides sideways and keeps the current step in view.

### Sling Tag (signature)
White card, 12px radius, 1px Line border. A 48px white head with a 1px bottom line holds SLING A, an outlined WIRE (deep sky #0a5d93) or CHAIN (C&C Blue) badge (4px radius), and the stamp line in Ink 2 (size and construction or grade · legs · lengths · Qty). No coloured strip and no punched hole: the badge word tells wire from chain. Each stamp animates in (0.34s, scale 1.4 to 0.96 to 1 with a 2px blur clearing, ease cubic-bezier(0.2,0.9,0.25,1)); prefers-reduced-motion removes the animation. A finished sling shows a green tick + "Drawn" (13px/600, no pill) at the right of the head. While a size, type, length or the quantity is blank it shows an amber triangle + "2 details missing" there instead, a link that scrolls to the Notes, and its strip card says "2 missing"; other Checks leave it "Drawn".

### Choice Cards
Guided answers: white cards at least 128px tall, 12px radius, Line Strong border, a C&C Blue line glyph over the word. Every Guided card carries a glyph at 132 × 72: legs (one rope with two eyes, or 2 to 4 legs fanning from a masterlink), wire or chain, the ends, the fittings ("Nothing" has none). Selected = 2px blue border, Pale fill, blue text. A question seen for the first time shows nothing as picked: the answer Guided will use unless someone picks another carries a green "Usual" hint (the masterlink says "Usual for 4 legs"), and turns into a normal picked card once someone answers or the question is passed. Legs and Wire or chain have no usual answer. Wire ends show the four common ones (Thimble eye, Soft eye, Solid thimble, Plain) with a quiet "More ends…" button for the rest; a sling already using a rarer end opens with all of them. "Same for every leg / Different per leg" is not an answer, so it is a small two-way switch instead: 38px pill buttons on a Ground track with a Line border, the chosen side white with blue text and a 1.5px blue inset ring.

### Notes (materials and rules)
In Guided, a question's notes wait for Next: the first press on a question with a Check or Suggestion shows its notes and stays, and the next press goes on; the button keeps its usual label ("Next: Length", "Finish drawing"). A Note alone never holds. Notes show straight away on a question visited again. Enter in any Guided field means Next; in a part list with typed text, the first Enter keeps that text and closes the list. Rows of 14px text, 10px radius, icon + word + text: **Check** amber cream with a triangle; **Suggestion** Pale with blue text and a circled i; **Note** Ground with Ink 2. Materials sit in a plain ruled table above them. An item typed in because it isn't on the part lists carries a small amber caps NOT ON LIST beside its name (the Picker shows the same under its field), on screen only.

### Line Drawings
Slings are drawn as line art in C&C Blue (1.6 stroke, rope 2.4, round joins) straight on the white tag (no tinted pane), labelled in Poppins in Ink (labels 13.5, soft-eye sizes 16, in drawing units). Each part has its own label with a thin arrow to it (#96): masterlink, top fitting, shortening clutch, a clipped eye's clips (count, size and type, as no more than 5 are drawn), the name of any other rope end but a thimble eye, soft eye or plain end ("solid thimble", "closed spelter socket"), bottom fitting. A size not picked yet shows as "?" ("?mm masterlink", "?T shackle"). On a 1-leg sling a rope end's label goes under the leg, not past its end, so print keeps the drawing large (#95). A part every leg has gets one label and one arrow; one only some legs have gets an arrow to each. The wire rope's or chain's label ("10mm × 2.4 mtr", then "alloy chain") stands beside its length's measuring line, or has an arrow to that line where there is no room, so the length is written once; when the legs differ in length or rope, each has its own label and measuring line: an outer leg's 34 out from the leg, an inner leg's 18, on its outer side (its inner side when it has soft-eye sizes). If they all have one rope, a sling with inner legs shows the size and material once, on an outer leg, and only "2.4 mtr" on the others. With different ropes every label is a full one. An arrow keeps off other legs wherever there is room, and never runs through another label. In Custom every leg keeps its own length, a leg matching an earlier one showing only "2.4 mtr" (all legs of one rope only); a length has an arrow whenever it would stand as near another leg as its own measuring line; and while a leg is dragged a label stays near its place, moving only when that is taken or a much better one opens. Labels are placed clear of the parts, the dimensions and each other (`labels.ts`). Print letters them larger (one sling 22, two 19, three or four 24), 6.5pt or more on the samples; soft-eye sizes print at 22. Guided and the finished sling draw in the same frame (`steadyViewBox`), so labels keep their size when a sling is finished. When a label has no room in it, `holding` makes that frame larger rather than cut the label off, and the lettering is then smaller. The frame itself is cropped to the widest sling of that kind and no wider (1 leg 640 × 135, tall enough for a length set out over soft-eye sizes; multi-leg 550 × 510), so labels read at 13px or more from 1024px wide while it hasn't grown. Legs are drawn to scale within each sling (#70): the longest leg fills its space (hanging 290 units below its masterlink, or 460 long when free) and the others are drawn in proportion along their own lines, so legs of one length still end level; parts keep their fixed size, and however short a leg is, it keeps 40 units of rope or chain showing between its end parts (`SHORT_ROPE`, #100; less only where long parts at both ends leave no room under a masterlink assembly). Short legs end level and may look alike: the written length is what counts. A shorter leg is never drawn longer than a longer one on the same masterlink. A saved drawing stays as saved until one of its lengths is changed. In Custom, changing a length (typed onto the drawing, the details field, − and +, or its length arrow by drag or arrow keys) moves only that leg's free end to match, at the sling's scale (#100). A leg made longer than the rest first uses the empty paper under the sling (down to 80 units from the edge), the others staying put. The whole sling is redrawn only when that leg would run off the drawing even so (the hint line then says "Drawing made smaller to fit." if other legs shrank), or, when every leg changed at once, if the longest would fill less than half its space. One more exception: where its own parts need more room than a longer leg has, that longer leg is lengthened to match. A hanging leg is read by how far down it ends, so swinging it changes no scale. A length on the drawing in Custom is also a button (#69): clicking it, or Enter on it, puts a 100 × 30 box in its place (2px Sky border, 16px semibold, centred, a quiet "m" inside on the right) with the value selected; Enter or clicking away sets it, Esc closes it, and a refused value turns the border Danger with a 12px Danger line under the box.

## Do's and Don'ts

### Do:
- **Do** keep every screen rule inside `@media screen`; print stays the paper form, untouched.
- **Do** pair every colour state with a word or icon (WIRE/CHAIN, Check/Suggestion/Note, DRAWN tick).
- **Do** keep targets at 40px or more (44px Guided nav), 8px corners on every control and 12px on every container.
- **Do** use the 3px C&C Blue focus ring on every focusable element.
- **Do** bundle fonts and icons locally; inline SVG icons only.
- **Do** keep the stamp animation behind a prefers-reduced-motion opt-out.

### Don't:
- **Don't** use green for anything that is not done or recommended; plain notes are grey.
- **Don't** set large tracked caps (headings, questions, buttons) outside the sling tag.
- **Don't** add hard offset shadows or a second shadow level.
- **Don't** load fonts or assets from a CDN.
- **Don't** tell wire from chain by colour alone: the badge always says WIRE or CHAIN.

## Motion and feedback (screen)

- One easing everywhere: `--ease-out`, 150ms (`--dur`) for state changes. Colour, border and fill changes fade; nothing snaps.
- Press: buttons, the back button, the FW title, the bin and the Same / Different switch scale to 0.96 while pressed; the wide strip cards and Guided's answer cards to 0.98. The big start cards and list rows don't move. Danger buttons stay red while hovered and pressed.
- Disabled is told by the disabled ink and fill at full strength, never by fading, so the words stay readable.
- Dropdowns (`select`) carry the same chevron as the type-to-filter pickers, not the browser's own arrow.
- The History panel, the row ⋮ menus and dropdown lists grow from their trigger (opacity 0 and scale 0.97 to 1, 150ms); they leave faster (100ms fade). The job details panel settles 4px down from the title as it fades in, and opens only after a 120ms pause, so passing over the title on the way to Save doesn't flash it. "Unsaved changes" / "Saved as version n" fade in.
- Tag stamps play once, when a spec is first answered (Web Animations, `motion.ts`), never again on switching slings. Reduced motion: stamps don't animate, menus only fade, the details panel doesn't move.
- Hover rules live in the mouse-only block (`hover: hover` and `pointer: fine`), so taps on a tablet don't leave hover stuck.
- "Draw in Custom" under Other shape is an Ink 2 hint: green is kept for "Usual" and done.

## Guided questions (screen)

- The question is the heading of the screen: `--t-ask` 20px / 600, balanced wrap.
- An answer card is drawing over its word (15px / 600), at least 128px tall, like the start screen's cards. Each drawing is centred on what is actually drawn (its bounding box), in a fixed 72px-high space; a Lucide icon sits in the same 132 x 72 box. Where answers have drawings, cards line up from the top and an answer without one ("Nothing", "No") keeps an empty drawing space, so every word sits on one line and a "Usual" hint hangs below.
- "Other shape" is an answer card with the Custom icon (PencilRuler, as on the start screen), titled "Other shape" over "Draw in Custom".
- The rope or chain size starts empty ("Pick a size"): it has no usual value, so nothing is shown as if someone picked it. The drawing says "?mm" until then (as a length not entered says "? m"), the fittings that follow the chain size wait for it, and the bottom bar says "Pick a size to go on" in place of Next. Construction and finish start as the usual ones, with a line under them saying so ("6x24 FC galv is the usual rope. Change it if this sling is different.").
- The step row is laid out like library steppers (MUI's alternativeLabel, Ant Design's vertical labels): one equal column per step, a 28px circle centred over its name (13px), and a 2px line joining each circle to the next at mid-height. Done: a blue circle with a tick, ink name, and the line after it turns blue; the current step: a blue circle with its number, a 4px Pale ring and a bold blue name; steps ahead: an outlined circle and disabled ink. A done step gets a Pale wash on hover and jumps back on click. Long names wrap onto two lines on a narrow screen, never cut off. The row sits midway between the tag head's line and the question (22px above; 48px below, so the question and its parts read as their own block under the navigation).

## FW list rows (screen)

- Columns: D/O No., Customer, Slings, Required by (17/09/2026, as printed), Version, Last saved, then the row menu. Version is hidden up to 900px (a tablet held upright), and Slings and Last saved up to 700px. The headings stay at the top of the window down a long list.
- Slings says what is on the FW ("2 slings: 4-leg wire, 4-leg chain"; one sling goes without the count), in 14px Ink 2, three lines at most. A sling with only typed text shows that text; "(in progress)" marks a drawing that isn't finished.
- Customer, Required by and Last saved sort: the heading is a button at least 44px tall with a 14px arrow (up-and-down while unused; blue with one arrow while in use). A press sorts, the next turns it round, one more goes back to last saved first. The order is written over the table on the right and kept when coming back from an FW.
- Required by starts with what is required next, from today on; past dates follow, latest first, as the tool doesn't know which FWs are done. Dates aren't flagged as overdue. Blank dates and customers go last either way.
- 50 FWs show first, the most recently saved unless sorted; under the table, "Showing the 50 most recently saved" (or the order in use) and Show more (secondary) add 50 at a time. A search or a new order starts at 50 again.
- Beside New FW, "Materials in Excel" (a secondary button with the download icon; a link, `DownloadLink`) downloads the linked Excel file. A muted line under the buttons says to download it once, always visible so tablets show it too. The demo leaves both out.
- Each row opens its FW; its last column holds a borderless 40px ⋮ button (labelled "Actions for D/O 09/0974") that opens a menu and never the FW. The menu (React Aria Menu: arrow keys, Enter, Esc) has 40px rows with a 16px icon: Duplicate (opens the copy, dated today, with the D/O No. and required-by left blank to key in), then, after a 1px line, Delete in the danger colour.
- Delete asks first: "Delete D/O 09/0974?" / "D/O 09/0974 (Altech) and all its saved versions are deleted for good. This can't be undone." with "Delete for good" (danger) and "Keep it" (ADR 0003). A Duplicate or Delete that fails says so above the list (role alert).
