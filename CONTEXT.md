# FW Drawing Tool

A tool for C&C International Trading Pte Ltd to draw wire rope and chain slings on a Fabrication Worksheet and work out the materials the workshop needs to build them.

## Language

**Fabrication Worksheet (FW)**:
The printed instruction for the workshop to build one or more sling assemblies for a customer order. Carries the date, D/O No., customer, required-by date and time, test ticks, the drawing of each sling with its Heading and quantity, the requestor, and four boxes filled in on paper: Approving Manager, Received & Passed Out By, Rigger and QC. The materials list and cut length are not printed on it.
_Avoid_: job sheet, work order

**D/O No.**:
The delivery order number the FW belongs to (e.g. "09/0974"), or "EXPRESS" for rush jobs. Keyed in with the customer name before a drawing can start.

**Requestor**:
The person who creates the FW (e.g. Terrence).

**Approving Manager**:
The technical manager who signs the printed FW. Work must not start until it is signed.

**Received & Passed Out By**:
A box on the printed FW (Form 2026/10), starred like Approving Manager. Printed blank and filled in on paper.

**Rigger**:
A box on the printed FW (Form 2026/10). Printed blank and filled in on paper.

**QC**:
The quality check of the finished slings, recorded in the QC box on the printed FW, which is filled in on paper. Up to Form 2026/06 it was a tick in a column beside the drawing.

**Sling**:
One assembly drawn on an FW: one or more legs of wire rope or chain, with their terminations and add-ons.

**Leg**:
One length of wire rope or chain in a sling. A sling has 1, 2, 3 or 4 legs, or an irregular layout ("Others").

**Part label**:
The name written beside a part on the drawing, with an arrow to it: the masterlink, a top or bottom fitting, a shortening clutch, a clipped eye's clips ("3 clips per eye" / "16mm GALVD"), and any other Termination but a thimble eye, soft eye or plain end ("solid thimble"). A size not picked yet shows as "?" ("?mm masterlink"). Matching parts share one label; parts that differ each get their own. The wire rope's or chain's label ("10mm × 2.4 mtr alloy chain") carries the length, so it stands beside the length's measuring line, or has an arrow to that line. When legs have a label each, every leg has its own measuring line, an inner leg's closer to its leg. Legs share it only when they match in both length and rope; otherwise every leg has its own. When all the legs have one rope, a sling with inner legs shows its size and material once, on an outer leg, and only the length ("2.4 mtr") on the others. In Custom every leg always has its own label, and there a leg that matches an earlier one also shows only its length.

**Sling quantity**:
How many identical finished slings to build, written on the FW as "Qty: 2 lengths" or "Qty: 1 set". A sling has one, whether it was set in Guided or Custom: the last one the requestor entered.

**Finished length**:
The length of a leg as written on the drawing (e.g. "4 mtr"). For wire rope it runs from the outer tip of the top-end termination to the outer tip of the bottom-end termination; fittings beyond them (shackles, hooks) are not included (to be confirmed with C&C). For chain it is the chain only, from its first link to its last: the top fitting (e.g. a hammerlock) and bottom fitting (e.g. a hook) are not included (C&C, 20 Dec 2026), nor is a shortening clutch (to be confirmed with C&C).

**Cut length**:
The length of wire rope taken from stock for a leg: finished length plus an allowance for each termination. Written on the FW in red with a star (e.g. "*33mtr" for all legs of one size added together). The workshop works it out and writes it by hand; the tool doesn't calculate it.
_Avoid_: length (on its own)

**Ferrule**:
A sleeve pressed onto a wire rope eye to secure it. Implied by eye terminations even when not drawn, and counted on the materials list.

**Alloy chain**:
The only chain C&C stocks and builds slings from: alloy steel lifting chain, G80 today. Every chain leg is alloy chain; nobody picks a grade.

**Grade**:
The strength class of an alloy chain (e.g. G80, G100). Not chosen on an FW while C&C stocks only G80. Older FWs saved with a grade keep showing it.

**Termination**:
What finishes one end of a wire rope leg: soft eye, thimble eye, clipped eye, solid thimble, closed or open spelter socket, fused and tapered (plain, with nut, with padeye, with loop), seizing, stopper or plain.
Each leg has a **top end** and a **bottom end**. Shown on screen as "Rope ends".

**Eye size**:
How big a soft eye is, in whole millimetres (e.g. "500mm soft eye"), from the eye's tip to the ferrule. Optional: with none keyed in, the eye is the workshop's standard. Only soft eyes have one; a thimble eye's size comes from the thimble and the rope size. It doesn't change the cut length.

**Add-on**:
A fitting attached to a sling beyond its terminations: masterlink, masterlink assembly, hammerlock, hook, shackle, shortening clutch.

**Clipped eye**:
A wire rope eye made by folding the rope back round a thimble and holding it with wire rope clips instead of a ferrule. Takes the clip table's count for its rope size (the higher of Crosby G-450 and Green Pin, e.g. 3 clips at 16mm, 4 at 20mm); a count the requestor types in stays when the rope changes, and a count below the table gets a Check. The clips follow the rope's finish and size (S/S 304 rope gets S/S 304 clips, galv, ungalv or PVC Coated rope gets GALVD; PVC Coated to be confirmed with C&C); drop forged clips are picked by hand. A changed size or type stays as changed when the rope changes. Like a thimble eye it takes a thimble, but no ferrule. Its clips are a Variant and size of their own, not an Add-on. A clipped eye isn't a standard lifting sling termination (EN 13414-1 covers only ferrule-secured and spliced eyes), so every sling with one gets a Check asking for the technical manager's OK.
_Avoid_: bulldog grip eye

**Shortening clutch**:
A chain-only add-on fitted on a leg just below the top fitting, used to shorten the leg. Sized to the chain by default, from the Shortening clutch sizes list; one that isn't the chain size raises a Check. A sling can have one on every leg or only some (Guided asks it after the top fitting; "Different per leg" on the bottom ends asks it per leg too, and "Same for every leg" changes only the question it is on). Listed once per leg that has one.

**Variant**:
A named kind within one part type, with its own size list and its own drawn shape: a shackle is Bow SP, Bow B/N, Dee SP or Dee B/N; a hook is eye hoist, safety eye Bk, safety clevis Bk, swivel hoist, eye sling, clevis sling or clevis grab; a wire rope clip is GALVD, drop forged or S/S 304. Picked from a dropdown before the size. Staff can add, rename or hide Variants (a new one picks its shape); a typed-in Variant is a not-stock item. Left blank, it raises a Check and prints as "?". Not the same as a **Type code**, which stays free text on top (e.g. "Shackle Bow SP 4.75T Gunnebo"). An FW keeps the Variant as picked, with its shape and unit, so later list changes never change it. A shackle or hook on an FW saved before Variants has none: it is drawn and described as it was, with no Check.
_Avoid_: type (on its own), model

**Type code**:
C&C’s own shorthand written after a fitting’s size (e.g. "Bk", "Bow Sp", "Gunnebo PO", "(LHS)"). Kept as typed; the tool doesn’t interpret it.

**Guided drawing**:
Building a sling by answering a fixed sequence of choices (legs, wire or chain, size, top, ends, add-ons, length, quantity); the tool draws it. "Top" (the masterlink or assembly, and for chain the joining fitting) is asked for multi-leg and chain slings; "Add-ons" for wire rope. Bottom ends and lengths can be the same for every leg or different per leg.

**Freehand drawing**:
Building a sling by clicking and dragging parts onto a canvas. Shown on screen as **Custom**. A finished Guided drawing can always be opened in Custom ("Edit in Custom") and edited freely; it is not redrawn.

**Rule note**:
A remark the tool makes on a sling as it is drawn: a **Check** (something looks wrong or missing, e.g. a hook that doesn’t match the chain size), a **Suggestion** (the usual part, e.g. a hammerlock between chain and masterlink, or a masterlink's bar size from a maker table while its size is blank) or a **Note** (e.g. how many ferrules were added). Some carry a one-click **Fix**. Rule notes never block saving or printing, and never print.

**Heading**:
The words above a sling's drawing on the printed FW: the kind of sling, read off all the legs of its drawing (e.g. "2-legged chain sling", "2-legged wire rope and chain sling").

**Printed line**:
The line of words kept with a sling. Guided writes one when it finishes, and that wording stays on screen ("Line, not printed") and goes when its drawing is cleared. It prints under the Heading only once the requestor has put it in their own words, or when there is no drawing to print: none yet, or Guided still unfinished. A Custom drawing prints as it stands, once it has a leg; if its legs are all deleted, Guided's wording stays off the paper too. A sling with no drawing, only these words, is flagged "Typed line only" in the Linked Excel.

**Materials list**:
What the workshop must draw from stock to build an FW: wire rope or chain by size and length, and fittings by type, size and quantity. Shown on screen and in the Linked Excel, not on the printed FW.

**Linked Excel**:
An Excel file staff download once ("Materials in Excel" on the FW list) that pulls the Materials list of every saved FW's latest version from the tool, a row per item of each Sling. It updates itself; anything typed over its rows is lost, so notes and formulas go on staff's own sheets, and formulas look rows up by FW number because rows move. A Guided drawing counts once finished; a Custom drawing counts as it stands, flagged "Drawing not finished" until Done and until it has a leg. A sling that is only typed words has no materials and says "Typed line only". "Last refreshed" on every row is when the rows were last pulled. Nothing in it changes an FW.
_Avoid_: export (it isn't a one-off copy)

**Unspecified part**:
A part dropped in freehand drawing whose item or size was not chosen. The FW still prints, and the materials list shows it as unspecified: on screen, and by a flag in the Linked Excel.

**Part lists**:
The sizes, codes and Variants staff pick from: wire rope sizes (one list per finish: galv, ungalv and PVC Coated share the GALVD list, S/S 304 has its own; PVC Coated's sizes to be confirmed with C&C), constructions and finishes, chain sizes, masterlink sizes, masterlink assembly sizes, hammerlock sizes, and one size list per Variant of shackle, hook and wire rope clip, plus shortening clutch sizes. Sizes in tonnes are written "0.5T". Anyone can add, rename or hide an entry; part types themselves are fixed.
_Avoid_: catalogue (for these lists), stock list

**Not-on-list item**:
An item the requestor typed in because it is not in the part lists ("*Others"). Flagged "Not on list" on the materials list, on screen and in the Linked Excel, never in print.
_Avoid_: not stock (staff read it as "out of stock")

## Relationships

- An **FW** belongs to one **D/O No.** and one customer, and holds one to four **Slings** (one A4 page), each with its own quantity
- A **Sling** has one or more **Legs**; each leg is wire rope or chain. In Guided every leg of a sling has the same one; Custom can mix them
- A wire rope **Leg** has a top-end and a bottom-end **Termination**; a chain leg has a top fitting and a bottom fitting
- **Cut length** = **Finished length** + an allowance for each **Termination**
- The **Materials list** is derived from the FW's slings and quantities

## Example dialogue

> **Requestor:** "Altech needs two sets of 4-legged 16mm slings, 2m, masterlink assembly on top, Bow shackles at the bottom."
> **Tool:** "That's 8 legs of 16mm 6x36 IWRC galv at 2m finished length, plus 2 masterlink assemblies and 8 shackles."

## Flagged ambiguities

- "FC" on the worksheets means **fibre core** (as in "6x24 FC"), the opposite of IWRC. It is not ferrule.
