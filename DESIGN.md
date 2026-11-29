---
name: FW drawing tool
description: C&C Fabrication Worksheets on screen, where every sling is a stamped ID tag that fills in as you answer.
colors:
  cc-blue: "#003da5"
  cc-blue-deep: "#002a73"
  cc-sky: "#49b6f1"
  cc-pale: "#eaf5ff"
  focus-halo: "#cfe6ff"
  cc-ground: "#f6f9fd"
  cc-card: "#ffffff"
  cc-ink: "#1d2633"
  cc-ink-2: "#4a5666"
  disabled-ink: "#56616f"
  cc-line: "#d6dfeb"
  cc-line-strong: "#a9bbd2"
  tag-neutral: "#d3deeb"
  wire-ink: "#0b2540"
  wire-wash: "#dcf0fc"
  cc-warn-bg: "#fff4d6"
  cc-warn-ink: "#7a4b00"
  cc-ok: "#1d7a46"
  ok-wash: "#e3f4ea"
  staging: "#ffd86b"
  staging-ink: "#3d2a00"
typography:
  headline:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  caps:
    fontFamily: "Poppins, system-ui, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  mark: "4px"
  inner: "6px"
  input: "8px"
  note: "10px"
  card: "12px"
  pane: "14px"
  big-choice: "16px"
  tag: "18px"
  pill: "999px"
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
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.cc-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-blue}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
    height: "42px"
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
    height: "42px"
  toggle-chip-on:
    backgroundColor: "{colors.cc-pale}"
    textColor: "{colors.cc-blue}"
    rounded: "{rounded.pill}"
    height: "46px"
  card:
    backgroundColor: "{colors.cc-card}"
    rounded: "{rounded.card}"
    padding: "20px 22px"
  sling-tag:
    backgroundColor: "{colors.cc-card}"
    rounded: "{rounded.tag}"
    padding: "22px 26px 24px"
  tag-strip-wire:
    backgroundColor: "{colors.cc-sky}"
    textColor: "{colors.wire-ink}"
    height: "58px"
  tag-strip-chain:
    backgroundColor: "{colors.cc-blue}"
    textColor: "{colors.cc-card}"
    height: "58px"
  tag-strip-empty:
    backgroundColor: "{colors.tag-neutral}"
    textColor: "{colors.cc-ink}"
    height: "58px"
  choice-card:
    backgroundColor: "{colors.cc-card}"
    textColor: "{colors.cc-ink}"
    rounded: "{rounded.card}"
    padding: "12px 14px"
    height: "92px"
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
    backgroundColor: "{colors.cc-blue}"
    textColor: "{colors.cc-card}"
    padding: "0 28px"
    height: "64px"
---

# Design System: FW drawing tool

Scope: screen only. Print stays the paper form, untouched: every rule below lives inside `@media screen`, and nothing here may change the printed FW.

## Overview

**Creative North Star: "The Stamped Sling Tag"**

Each sling is a hanging ID tag of the kind C&C fixes to finished gear: a white card with a punched hole and a coloured head strip, its spec stamped on in tracked capitals as the requestor answers. The rest of the screen is a calm, cool-white workbench in C&C's own blues, so the tags are the loudest thing on it.

The world is roomy and plain for a mixed-age office staff: big pill buttons and 42 to 48px targets, one question at a time, labels in plain words above every field. Colour always travels with a word or a shape; nothing is told by colour alone.

**Key Characteristics:**
- Cool white ground, white cards, one soft shadow.
- C&C blue for the shell bar, primary actions, selection borders and every line drawing.
- Sling tags with an item-coloured head strip, punched hole and stamped caps spec line.
- Pill controls, 42px minimum height, 3px sky focus ring.
- Green means done and nothing else.

## Colors

C&C's website blues on a cool near-white, with amber reserved for checks and green reserved for done.

### Primary
- **C&C Blue** (cc-blue): shell bar, primary buttons, selected borders, link text, step-rail done discs, the chain tag strip, and the stroke of every sling drawing and choice glyph.
- **Deep Harbour Blue** (cc-blue-deep): primary hover only.

### Secondary
- **Wire Sky** (cc-sky): the wire tag strip (always with Wire Ink text and the word WIRE) and the focus ring.
- **Pale Selection Blue** (cc-pale): hover wash, selected chips and choice cards, Suggestion notes, the halo around the current step.
- **Focus Halo** (focus-halo): input focus ring and text selection.

### Tertiary (status)
- **Check Amber** (cc-warn-bg / cc-warn-ink): Check notes only, always with the triangle icon and the word "Check".
- **Done Green** (cc-ok / ok-wash): the DRAWN pill on a finished tag and "· current" in version history. Recommended-choice hints ("usual for 4 legs") also use it.
- **Staging Yellow** (staging / staging-ink): the "Staging · made-up data" pill in the bar, nowhere else.

### Neutral
- **Workbench Ground** (cc-ground): page background, drawing panes, the punched hole, plain Notes.
- **Card White** (cc-card): cards, tags, inputs, secondary buttons.
- **Ink** (cc-ink) / **Ink 2** (cc-ink-2): text and secondary text (labels, customer name, column heads).
- **Disabled Ink** (disabled-ink): disabled buttons and not-yet-reached steps.
- **Line** (cc-line) / **Line Strong** (cc-line-strong): input and table borders / button, chip and choice borders, dashed "add sling" outline.
- **Blank Tag** (tag-neutral): head strip of a tag with no item chosen yet.

### Named Rules
**The Green Means Done Rule.** Green is for finished things (DRAWN, current version, the recommended pick). Plain notes are neutral grey, never green.

**The Word Beside Colour Rule.** Every colour state carries a word or icon: WIRE/CHAIN on the strip, Check/Suggestion/Note on notes, a tick in DRAWN and done steps.

## Typography

**Body Font:** Poppins 400/500/600, self-hosted via @fontsource (with system-ui, Segoe UI fallback). Never a CDN: the app runs offline on C&C's server.

**Character:** one geometric sans in three weights; hierarchy comes from size and the tracked-caps stamp, not a second face.

### Hierarchy
Five sizes, one job each (tokens `--t-headline` · `--t-title` · `--t-body` · `--t-small` · `--t-caps`; `--t-question`, `--t-control` and `--t-label` are role aliases onto them). Nothing on screen uses a size outside these, except the C&C mark (24px, it's the logo), the phone headline (24px) and the drawing's own labels (in drawing units, shared with print).
- **Headline 28** (600, -0.01em; 24px under 600px): the FW D/O No. and page titles; also the big length and quantity numbers in Guided.
- **Title 20** (600): the Guided question, dialog titles, the customer beside the D/O No. (500, Ink 2), the "m" beside the length.
- **Body 16** (400, 1.5; controls 500): running text, every button, input and chip, the stamp line (tracked caps), Materials and Notes headings (600).
- **Small 14** (Ink 2): field labels (600), notes, the materials table, tab summaries, version and status lines.
- **Caps 12** (600, tracked): CHECK / SUGGESTION / NOTE, DRAWN, WIRE / CHAIN, the Staging pill, table heads.

Headings run H1 (the FW) then H2 (each Guided question, Materials, Notes), with no skipped levels.

### Named Rules
**The Stamp Rule.** Tracked caps at body size belong to the tag's spec line. Elsewhere caps appear only at 12px (table heads, the Check/Suggestion/Note word, DRAWN, WIRE/CHAIN).

## Layout

Single column page, max 1280px, padding 28px (16px at 860px and below). The editor is the FW head (back link, D/O No. + customer, Save/Print right) over the header card (four fields in one row from 1100px, two columns below, one under 600px), the test ticks as a wrapping row of toggle chips, then the sling tabs and the one selected sling tag, with a 300px sticky Version history card on the right that drops below at 860px.

The page fills the window up to 2160px, with a side gutter of 3vw (28 to 64px; 16px under 860px) that the top bar and the Back / Next bar share. Inside a tag, Guided is the step row across the full width over two columns (questions 1fr, at least 320px | live drawing 1.6fr), with Back / Next in a bar pinned to the bottom of the screen; a finished tag is drawing (2fr) | materials and notes (1fr); both collapse to one column when the tag is under 760px (container query). The drawing waits until legs and wire or chain are answered (before that it would only show guesses), and the tag shows no WIRE/CHAIN badge until then. A 1-leg sling draws as a short wide strip, so in Guided it sits across the top (up to 1120px) with the questions under it (up to 900px); finished, it sits beside the materials like any other sling. Guided asks one thing per step: Legs, Wire or chain, Size, Top (multi-leg: masterlink or assembly), then for chain Joined with (Top on a 1-leg chain) and Ends, for wire Top end, Bottom end and Add-ons, then Length and Quantity. A new sling opens straight on Legs (Custom isn't built yet, so there is no Guided/Custom choice). Choice cards sit in a grid that never leaves one card alone on a row: 2 answers in 2 columns, 3 in 3, 4 as 2 × 2, 5 as 3 + 2, and 2 columns when the question is under 340px, where an odd last answer spans the row. Per-leg rows are one grid with the column heads (Fitting, Size, Type code) said once above them. Spacing steps of 6, 10, 16, 22 and 28px; tags stack 18px apart.

## Elevation & Depth

Flat cards on a tinted ground with one soft shadow; depth otherwise comes from the ground colour showing through (drawing panes, the punched hole).

### Shadow Vocabulary
- **Card lift** (`box-shadow: 0 1px 2px rgba(10,37,80,0.06), 0 8px 24px -12px rgba(10,37,80,0.18)`): FW list table, header/footer cards, sling tags, version history.

### Named Rules
**The One Shadow Rule.** There is one shadow and it is soft and blue-tinted. No hard offsets, no stacked elevations.

## Shapes

Soft and rounded, scaled with importance: tiny marks inside a control (date segments, the NOT STOCK flag) 4px, a control nested inside an input or popover 6px (outer radius minus padding), inputs 8px, notes 10px, cards, choice cards and sling tabs 12px, drawing panes 14px, sling tags 18px (head strip rounded 18px on the top corners only). Every button, chip, search field and status pill is a full pill. The tag hole is a 24px circle filled with the ground colour, punched through the head strip at its left.

## Components

### Where they live
Tokens are in `src/client/ui/tokens.css` (`--cc-*`, `--r-*`, `--t-*`, `--h-*`, `--shadow-*`). Screen styles are in `src/client/ui/ui.css`, all inside `@media screen` so the printed FW never changes. Open `/?ui` on the dev server to see every component working.

| Component | File | Use it for |
|---|---|---|
| `Button` (`primary` · `secondary` · `quiet` · `danger`, optional `icon`, `size="big"`) | `ui/controls.tsx` | every action; one primary per area |
| `IconButton` (`icon`, required `label`) | `ui/controls.tsx` | drawing toolbar (undo, zoom) |
| `Icon` | `ui/Icon.tsx` | the one stroke icon set; never emoji or glyphs |
| `ToggleChip` | `ui/controls.tsx` | test ticks (keeps the paper's word-then-box order in print) |
| `Note` (`warn` · `suggest` · `info` · `done`) | `ui/controls.tsx` | rule notes; screen only |
| `ChoiceCard` (`title`, optional `description`, `glyph`, `hint`) | `ui/controls.tsx` | Guided answers |
| `StepRail` | `ui/controls.tsx` | Guided steps |
| `SlingTag` (`item` wire/chain/null, `stamps`, `done`, `actions`) | `ui/controls.tsx` | each sling on an FW |
| `Picker` (type to filter, "Use '30mm' (not stock)") | `ui/aria.tsx` | every part-list pick |
| `useConfirm()` + `ConfirmProvider` | `ui/aria.tsx` | "Are you sure?" questions; never `window.confirm` |
| `PopoverButton` | `ui/aria.tsx` | small panels such as History |

`Picker`, the confirm dialog and `PopoverButton` take their keyboard and screen-reader behaviour from React Aria Components (ADR 0002); everything else is plain React. New hard controls (menus, tooltips, tabs) also come from React Aria, styled here.

### Buttons
- **Shape:** full pill, 42px minimum height, 18px side padding, 1.5px border; Guided Back/Next are 48px tall and at least 110px wide, in a white bar pinned to the bottom of the screen with "Sling A · Step 3 of 9" between them. Next names where it goes ("Next: Bottom end"); Back is left out on the first question.
- **Primary:** C&C Blue fill, white text; hover Deep Harbour Blue.
- **Secondary:** white with Line Strong border and C&C Blue text; hover Pale fill and blue border.
- **Link:** blue 500 text, underline on hover. The "Add sling" link is a 56px dashed 18px-radius drop zone.
- **Disabled:** #eef2f7 fill, Disabled Ink text, Line border, full opacity.
- **Focus:** 3px Wire Sky outline, 2px offset, everywhere. Inline SVG icons (18px, 2.2 stroke, round caps) may sit inside buttons.

### Chips (test ticks)
- **Style:** 46px pill, Line Strong border, real checkbox (20px, blue accent) after the word.
- **State:** on = Pale fill, blue border, blue text, ticked box.

### Cards / Containers
- **Corner Style:** 12px. **Background:** Card White. **Shadow:** Card lift. **Border:** none. **Padding:** 20px 22px.

### Inputs / Fields
- **Style:** white, 1.5px Line border, 8px radius, 42px tall, 16px text. Search is a 50px pill.
- **Focus:** border turns C&C Blue with a 3px Focus Halo ring.

### Navigation
- **Top bar:** 64px C&C Blue; the C&C mark (24px/600, white) and "Fabrication Worksheets" (16px/500, #dbe9ff; hidden under 600px), Staging pill.
- **Step rail:** one row of numbered step pills across the Guided pane, each naming its step. Current = solid C&C Blue with white text; done = Pale with blue text and a ticked blue number, click to go back; later = Line border, disabled ink, waiting. Steps already answered ahead of the current one (after going back, or after "Change answers", which opens every step) stay ticked and open, so going back never loses the way forward and the tag keeps its stamps. On a narrow screen the row slides sideways and keeps the current step in view.
- **Date and time:** React Aria DatePicker / TimeField, never the browser's own inputs (they clip in Poppins and differ per browser). Typed segments dd/mm/yyyy and 12:00 pm (en-SG), 42px, Line border, focused segment solid blue; a calendar button opens a month popover with 40px day circles, selected = solid blue. Screen only; the print shows plain text.

### Sling Tag (signature)
One sling on screen at a time. A row of sling tabs (Sling A, B…: just the name, plus a green tick when drawn; 48px, 12px radius, 1.5px Line border; selected = white with a 2px C&C Blue border and Card lift) sits above the tag, with "+ Add sling" at its end; the printed FW still lists every sling. The tag header does not repeat the name. The tag itself is a white card, 18px radius, Card lift, with a calm white header (1px Line underneath): a small pill badge WIRE (wire-wash #dcf0fc, Wire Ink) or CHAIN (Pale, C&C Blue), then the stamp line in Ink 2 tracked caps (16px). A stamp animates in once, when its answer is first given (0.34s, scale 1.4 to 0.96 to 1 with a 2px blur clearing, ease cubic-bezier(0.2,0.9,0.25,1)); editing a value, switching slings or opening a saved FW never re-stamps. The DRAWN pill stamps in the same way when the sling is finished. prefers-reduced-motion removes the animation. A finished tag shows a green DRAWN pill with a tick at the right of the header. No coloured head strip and no punched hole (dropped Nov 2026 as too loud). Under the finished sling, the description shows as one "Prints as: …" line with Edit (marked "(edited)" when it no longer matches what Guided wrote); Edit opens the text box. Screen only (print always shows the text), and hidden while Guided is open.

### Choice Cards
Guided answers: 92px white cards, 12px radius, Line Strong border, a C&C Blue line glyph over the word. Every Guided card carries a glyph at 132 × 72: legs (one rope with two eyes, or 2 to 4 legs fanning from a masterlink), wire or chain, the ends, the fittings ("Nothing" has none). Selected = 2px blue border, Pale fill, blue text. A question seen for the first time shows nothing as picked: the answer Guided will use unless someone picks another carries a green "Usual" hint (the masterlink says "Usual for 4 legs"), and turns into a normal picked card once someone answers or the question is passed. Legs and Wire or chain have no usual answer. Wire ends show the four common ones (Thimble eye, Soft eye, Solid thimble, Plain) with a quiet "More ends…" button for the rest; a sling already using a rarer end opens with all of them. "Same for every leg / Different per leg" is not an answer, so it is a small two-way switch instead: 38px pill buttons on a Ground track with a Line border, the chosen side white with blue text and a 1.5px blue inset ring.

### Notes (materials and rules)
In Guided, a question's notes wait for Next: the first press on a question with a Check or Suggestion shows its notes and stays, and the button then reads "Next anyway" (or "Finish drawing anyway"); a Note alone never holds. Notes show straight away on a question visited again. Enter in any Guided field means Next. Rows of 14px text, 10px radius, icon + word + text: **Check** amber cream with a triangle; **Suggestion** Pale with blue text and a circled i; **Note** Ground with Ink 2. Materials sit in a plain ruled table above them.

### Line Drawings
Slings are drawn as line art in C&C Blue (1.6 stroke, rope 2.4, round joins) straight on the white tag (no tinted pane), labelled in Poppins (lengths 16, labels 13.5, quiet labels 12.5, in drawing units). Guided and the finished sling draw in the same frame (steadyViewBox), so labels keep their size when a sling is finished. The frame is cropped to the widest sling of that kind and no wider (1 leg 640 × 115, multi-leg 550 × 510), so labels read at 13px or more from 1024px wide.

## Do's and Don'ts

### Do:
- **Do** keep every screen rule inside `@media screen`; print stays the paper form, untouched.
- **Do** pair every colour state with a word or icon (WIRE/CHAIN, Check/Suggestion/Note, DRAWN tick).
- **Do** keep targets at 42px or more (46px chips, 48px Guided nav) and use pills for every button and chip.
- **Do** use the 3px Wire Sky focus ring on every focusable element.
- **Do** bundle fonts and icons locally; inline SVG icons only.
- **Do** keep the stamp animation behind a prefers-reduced-motion opt-out.

### Don't:
- **Don't** use green for anything that is not done or recommended; plain notes are grey.
- **Don't** set large tracked caps (headings, questions, buttons) outside the sling tag.
- **Don't** add hard offset shadows or a second shadow level.
- **Don't** load fonts or assets from a CDN.
- **Don't** colour the tag strip without the WIRE or CHAIN word on it.
