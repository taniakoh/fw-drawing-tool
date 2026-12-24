# Sample Fabrication Worksheets

Four real FWs from C&C (Sep 2026), transcribed from the scans in [worksheets/](worksheets/). Terms follow [CONTEXT.md](../../CONTEXT.md). Handwriting I'm unsure of is marked **(?)**.

Ink colours carry meaning on the paper form:
- **Blue:** the requestor's drawing and details.
- **Red / pink:** the workshop or QC: the starred **cut length** (e.g. "*10mtr"), the QC tick, and the time and date the job was done.
- **Manager's signature** at the bottom: required before work starts.

All four use form "Form: 2026/06". The tool now prints its replacement, [Form 2026/10 (Rev 4)](template-fw-rev4.pdf), which has no QC column and five sign-off boxes.

## 1. Singmar, D/O 09/0974 ([scan](worksheets/fw-09-0974-singmar.jpg))

| Field | Value |
|---|---|
| Date | 16/09 |
| Required by | 17/09, 12pm |
| Ticks | In-House Test |
| Requestor | Terrence |

**Sling:** 1 leg, wire rope 20mm (6x24 FC) galv. Thimble eye at both ends. Finished length 4 mtr.
**Qty:** 2 lengths.
**Workshop (red):** cut length *10mtr. QC ticked 9:25am, 17/9.

## 2. SMS, D/O 09/0953 ([scan](worksheets/fw-09-0953-sms.jpg))

| Field | Value |
|---|---|
| Date | 16/09 |
| Required by | 16/09, 2pm |
| Ticks | In-House Test |
| Requestor | Terrence |

**Sling:** 1 leg, wire rope 10mm (6x37 FC) galv. Thimble eye at one end; the other end is drawn as a plain line (no termination drawn). Finished length 6 mtr.
**Qty:** 1 length.
**Workshop (red):** no cut length written. QC ticked 11:25am, 16/9.

## 3. Ho Lee, D/O EXPRESS ([scan](worksheets/fw-express-ho-lee.jpg))

| Field | Value |
|---|---|
| Date | 4/9/26 |
| Required by | 5/9, 5pm |
| Ticks | none |
| Requestor | (blank) |

**Sling A:** 45mm Gunnebo masterlink "(PO)" **(?)** on top, with 4 legs of wire rope 24mm (6x36) IWRC galvd, thimble eyes at both ends:
- 2 legs × 6 mtr (circled)
- 2 legs × 8.5 mtr (circled)

**Qty:** 1 set. **Workshop (red):** cut length *33mtr. QC ticked.

**Sling B:** 1 leg, wire rope 26mm × 6 mtr (6x36) IWRC galvd, soft eye at both ends, each eye 500mm. Finished length 6 mtr overall.
**Qty:** 4 lengths ("SET" crossed out, "Lgth" written). **Workshop (red):** cut length *32mtr. QC ticked, 5pm 4/9.

## 4. Altech, D/O 09/1561 ([scan](worksheets/fw-09-1561-altech.jpg))

| Field | Value |
|---|---|
| Date | 25/09 |
| Required by | 28/09, 11am |
| Ticks | MOM Test, Supplier Item(s) |
| Requestor | Terrence |

**Sling A:** 4 legs.
- Top: 25mm masterlink assembly.
- Legs: wire rope 16mm (6x36 IWRC) galv, thimble eyes at both ends, finished length 2 mtr.
- Bottom: 4.75 Ton Bow **(?)** "Sp" **(?)** shackle on each leg.

**Qty:** 2 sets (written in the QC column). **Workshop (red):** cut length *21mtr. QC ticked.

**Sling B:** 4 legs of chain.
- Top: 38mm masterlink assembly, joined with 16mm hammerlock + 3 link.
- Legs: 16mm alloy chain, finished length 6 mtr.
- Bottom: 16mm clevis grab hook (highlighted, marked "(LHS)" **(?)**) and 16mm clevis "Bk" **(?)** hook.

**Qty:** 1 set (written in the QC column). QC ticked.

## Reference picture: 3-leg chain sling ([image](worksheets/reference-3-leg-chain-sling.jpg))

A 3-leg chain sling: masterlink assembly on top, chain legs, hooks with safety latches at the bottom. Given as an example of the kind of drawing the tool should produce.

## What the samples show

- **Lengths on the drawing are finished lengths**; the red starred figure is the total **cut length** for all legs of that size on the sling, times the quantity.
- **Cut length check:**
  - Singmar: 2 × 4m = 8m → 10m.
  - Ho Lee A: 2 × 6 + 2 × 8.5 = 29m → 33m.
  - Ho Lee B: 4 × 6m = 24m → 32m.
  - Altech A: 2 sets × 4 legs × 2m = 16m → 21m.

  The rigging research found that "15 × rope diameter per eye plus 4.5 × diameter for its ferrule, rounded up to whole metres" matches all except Ho Lee B (500mm soft eyes). The real rule is C&C's own and goes to the technical manager questionnaire.
- **Ferrules are never drawn** but are implied by eye terminations.
- **Quantity** is written as "N lengths" for single legs and "N set(s)" for multi-leg slings, sometimes in the QC column.
- **One FW can hold more than one sling**, separated by a ruled line (Ho Lee, Altech).
- **A sling can mix leg lengths** (Ho Lee A: 6m and 8.5m legs).
- **Chain slings use joining parts** (hammerlock + link) between the masterlink and the chain, and the bottom hooks can differ by leg (grab hook vs clevis hook).

## Unclear notes, answered

Answered by the developer (Nov 2026); C&C can still correct them.

- "(PO)", "Sp" and "Bk" (Ho Lee masterlink, Altech shackle and hook) are **type codes** for the part, written after the size. The tool keeps them as the part's type; it doesn't need to know what each code means.
- "(LHS)" next to the clevis grab hook on Altech: the grab hook goes on the left-hand side legs only. So the bottom fitting can differ from leg to leg.
- SMS 09/0953: the undrawn end is a plain end (no termination).
- "16B7" etc. on the masterlink list: taken to be the maker's code for size and grade (not confirmed).
