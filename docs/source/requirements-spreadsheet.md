# Requirements spreadsheet (FW_foundation_and_list_V01.xlsx)

Transcribed from C&C's [FW_foundation_and_list_V01.xlsx](FW_foundation_and_list_V01.xlsx). Wording kept close to the original; terms are mapped to [CONTEXT.md](../../CONTEXT.md) where they differ. Part pictures embedded in the spreadsheet are in [spreadsheet-images/](spreadsheet-images/).

## Sheet: Wire Rope Selection (the guided flow for wire rope)

| Step | What the user does |
|---|---|
| Start | Key in D/O No. and customer name to start. |
| Number of legs? | 1, 2, 3, 4 legs, or "Others". "Others" asks "Create Drawing by Click & Drag" (freehand). |
| Item? | Select Wire or Chain. |
| Size / Construction / Material? | Key in the diameter, construction and material of the wire rope. |
| 1-legged | The tool shows a wire rope template; the user clicks and drags the terminations on and fills in the length. |
| 2, 3, 4-legged | Select the top-end and bottom-end termination first (applies to all legs), then the tool asks "Same length for all?". |
| Length (mtr)? | With more than one leg, asks "Same length for all?" first. Yes: key in the length once. No: click each leg to key in its length. |
| QTY | Must be keyed in before "Complete" can be clicked. |
| Add-ons | Click icons to add products by click and drag; once dropped, select the item and its size. |
| Save | SUBMIT saves the readings and the drawing; the user can then print it for the Technical Manager. |

## Sheet: Chain Selection (the guided flow for chain)

| Step | What the user does |
|---|---|
| Start | Key in D/O No. and customer name. |
| Number of legs? | As for wire rope; "Others" goes to freehand. |
| Item? | Select Wire or Chain. |
| Template | The tool shows the chain template for the selection and asks for the length. |
| Length (mtr)? | "Same length for all?" as for wire rope. |
| QTY | Must be keyed in before "Complete". |
| Add-ons | Click and drag, then select item and size. |
| Complete | SUBMIT saves; print for the Technical Manager. |

Note: unlike wire rope, this sheet has no size/grade or termination step. Charting decided the chain path mirrors the wire path (size + grade, top fitting, bottom fitting, length).

## Sheet: Drop Down List Selection

| Legs | Wire / Chain | Wire (top) | Wire (bottom) | Same length for all? |
|---|---|---|---|---|
| 1-legged | Wire Rope | Soft Eye | Plain | Yes |
| 2-legged | Chain | Thimble Eye | Seizing | No |
| 3-legged | | | Soft Eye | |
| 4-legged | | | Thimble Eye | |
| Others | | | Sockets (Closed) | |
| | | | Sockets (Open) | |
| | | | Solid Thimble | |
| | | | Fused & Tapered | |
| | | | Fused & Tapered (Nut) | |

A QTY column is present but has no options (free entry).

## Sheet: Wire Only (current hand-drawn parts, click and drag, wire rope)

Each column is a termination with its picture and the sizes or standards offered.

| Thimble eye | Solid thimble | Soft eye | Closed spelter socket | Open spelter socket | Fused & tapered |
|---|---|---|---|---|---|
| ![](spreadsheet-images/thimble-eye.png) | ![](spreadsheet-images/solid-thimble.png) | ![](spreadsheet-images/soft-eye.png) | ![](spreadsheet-images/closed-spelter-socket.png) | ![](spreadsheet-images/open-spelter-socket.png) | ![](spreadsheet-images/fused-and-tapered.png) |
| Rope sizes: 6, 8, 9, 12, 14, 16, 18, 19, 20, 22, 24, 28, 32, 36, 38, 40 mm | **A) JIS B2802:** No. 30 (35mm thk), No. 32 (38mm), No. 34 (40mm), No. 36 (42mm), No. 36 (43mm) | User keys in the eye size (drawing has a "( mm/mtr )" dimension) | **JIS F3432:** No. 16, 25, 32, 36, 38 | **JIS F3432:** No. 16, 25, 32, 36, 38 | Variants: with nut, with padeye ![](spreadsheet-images/fused-and-tapered-padeye.png), with loop ![](spreadsheet-images/fused-and-tapered-loop.png) |
| | **B) DIN 3091:** No. 32 (47mm thk), No. 36 (53mm) | **Stopper** ![](spreadsheet-images/stopper.png): user keys in size | *Others: user keys in, not stock | *Others: user keys in, not stock | |

Notes:
- The thimble-eye size list is the wire rope diameter list.
- "No. 36" appears twice under JIS B2802 with different thicknesses (42mm and 43mm), as in the original.
- The rigging research notes DIN 3091 is withdrawn and replaced by EN 13411-9 ([rigging-rules.md](../research/rigging-rules.md)).

## Sheet: OTHER PRODUCTS (add-ons)

| Masterlink | Masterlink assembly | Hammerlock | Hook |
|---|---|---|---|
| ![](spreadsheet-images/masterlink.png) | ![](spreadsheet-images/masterlink-assembly.png) | ![](spreadsheet-images/hammerlock.png) | ![](spreadsheet-images/hook.png) |
| 16B7, 20B7, 22B7, 25B7, 28B7, 32B7, 38B7 | (no sizes listed) | 8, 10, 13, 16, 20 mm | (no sizes listed) |
| *Others: user keys in, not stock | | *Others: user keys in, not stock | |

"B7" codes look like a maker's masterlink code (size + grade); to confirm with C&C.
