# FW drawing tool: sling rules to check

**Purpose:** The new FW tool will work out the materials and suggest parts from the drawing, following C&C's own workshop practice. Please check the rules it will follow.

**From:** Tania (developer of the FW tool), **To:** C&C management, **How your answers will be used:** they become the rules and part lists built into the tool. Nothing here is final until you've seen it working on the test version.

## Context

I've studied four of your recent FWs (Singmar 09/0974, SMS 09/0953, Ho Lee EXPRESS, Altech 09/1561), your requirements spreadsheet and the published standards. From those I've worked out the rules below.

The tool will **suggest**, never block: staff can always change a suggested part or length, and the Technical Manager still signs the printed FW.

## How to answer

About 5 minutes. Only reply if something below is wrong or missing. If it's easier, we can go through it together on a call.

# What the tool will assume

No need to answer these. Just tell me if any of them is wrong.

1. Lengths drawn on the FW are **finished lengths**. Wire rope is measured eye tip to eye tip, without shackles or hooks. Chain is measured over the chain only, without the hammerlock, hook or shortening clutch.
2. Every eye (soft eye, thimble eye, solid thimble) takes **one ferrule**, even when it isn't drawn. The ferrule matches the rope size and is aluminium unless staff choose steel.
3. Thimbles match the rope size (the next size up for odd rope sizes) and are JIS by default.
4. The tool **suggests** a masterlink from the rope or chain size and the number of legs: a single link for 1 or 2 legs, a masterlink assembly for 3 or 4 legs. Staff can change it.
5. Chain fittings must be the same grade and size as the chain (the tool warns if they aren't), and a hammerlock joins the chain to the masterlink by default.
6. The FW doesn't show the sling's WLL.
7. The test ticks stay as on the paper form, and ticking "MOM Test" doesn't change the materials.
8. The materials list prints on the FW, under the drawing.
9. Each leg can have its own bottom fitting (e.g. Altech's grab hook on the left-hand legs only). Type codes written after a part, like "PO", "Sp" or "Bk", are kept as the part's type.
10. The cut length (starred red figure) stays the workshop's job; the tool doesn't calculate it.
11. The tool only suggests and warns. It never stops staff from saving or printing.

## Anything else?

Anything the workshop always checks, or mistakes that often happen on FWs, that the tool could catch?

>
