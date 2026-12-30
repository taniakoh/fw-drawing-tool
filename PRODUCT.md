# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Requestors** (office and sales staff at C&C International Trading, e.g. Terrence): fill in a Fabrication Worksheet (FW) for each customer order and draw the slings to be built. Computer comfort is mixed, with some older staff, so screens use plain words, clear 40px+ controls, compact text so a whole FW fits on one screen, and nothing hidden in menus.
- **Technical / Approving Manager:** checks and signs the printed FW before work starts.
- **Workshop and QC:** build from the printed FW, write the cut length on it by hand (there is no blank for it). They read the paper, not the screen.

Requestors use office computers and tablets. Every task has to work by touch as well as by mouse and keyboard, including dragging in Custom.

## Product Purpose

Replace the hand-drawn paper FW with a tool that draws wire rope and chain slings, works out the materials list, and suggests C&C's rules (ferrules, matching chain fittings, missing details), so the workshop gets a clear, complete worksheet. Success: an FW is drawn quickly and prints looking like the paper form, with nothing missing for the workshop.

## Positioning

Built around C&C's own paper form (Form 2026/10) and workshop habits: Guided questions for normal 1 to 4 leg slings, Custom click-and-drag for odd shapes, and a printout the workshop already knows how to read.

## Operating Context

- Each FW has a D/O No., customer, date and required-by, test ticks (MOM Test, In-House Test, Supplier Item(s), Tag Only), one or more slings with quantities, a requestor, and four boxes filled in on paper (Approving Manager, Received & Passed Out By, Rigger, QC).
- Staff pick **Guided** or **Custom** for each sling. Guided asks one question at a time with selection buttons.
- The printed FW must stay exactly like the paper form (A4, bilingual footer). Screen design changes never change the print.
- The printed FW carries each sling's heading, drawing and quantity, not the line Guided wrote, the materials list or a cut-length blank; a line the requestor typed still prints. The materials list stays on screen and goes out in a separate Excel file (C&C, 20 Dec 2026).
- "Materials in Excel" on the FW list downloads one Excel file linked to the tool (#97): the materials of every saved FW's latest version, a row per item of each sling. It updates when opened, every 5 minutes while open, and on Refresh All. Staff add their own sheets for notes; typing over the linked rows is lost. Each row carries the FW's date, when it is required by, and when the rows were last pulled ("Last refreshed"), so old rows show their age. Required by comes first; rows with something to check are shaded, a darker line marks the next FW, and the About sheet explains how to find something. A sling whose drawing isn't finished, and an FW that can't be read, are flagged, and so is a date that can't be right, such as a year typed as 26 (its cell stays blank); a sling that is only typed words says so and isn't called unfinished.
- Every save is a new version; old versions can be restored. If someone else saved the FW since it was opened, Save says so and asks before saving on top. Deleting an FW removes it and all its versions for good, after asking first (ADR 0003).
- Printing a saved FW records which version was printed. Editing it afterwards warns staff to print again and replace the paper in the workshop; it never locks.
- Staff keep the part lists (sizes, codes and Variants) up to date themselves: anyone can add, rename or hide an entry, and saved FWs don't change. A part that isn't listed can be typed in and is flagged "Not on list".
- Vocabulary is in `CONTEXT.md`.

## Capabilities and Constraints

- Runs on C&C's own Windows server with no internet at runtime (ADR 0001): fonts and assets must be bundled, never loaded from a CDN.
- No logins; everyone can see, edit and delete every FW.
- Rule notes warn or suggest but never block saving or printing; notes show on screen only.
- Screens are English only. The printed form keeps its English/Chinese footer.
- The tool doesn't calculate cut lengths, show a sling's WLL, take digital approval or QC sign-off, or link to stock. The workshop works out cut lengths; signing and QC stay on paper.
- The linked Excel file needs desktop Excel on a computer that can reach the tool's server. It needs no internet. The demo has no server, so it doesn't offer the file.

## Brand Commitments

C&C International Trading Pte Ltd, "Cables & Chains". The screen design follows C&C's website (cncit.com.sg), per the developer: deep blue #003DA5, light blue #49B6F1, pale blue #EAF5FF, near-black #222222, Poppins, and the serif "C&C / Cables & Chains" logo. Tagline on the site: "Your Partner in Lifting & Maritime Gear".

## Evidence on Hand

- Four real FWs and a reference sling picture: `docs/source/worksheets/`, transcribed in `docs/source/sample-worksheets.md`.
- C&C's current paper form, Rev 4 (Form 2026/10): `docs/source/template-fw-rev4.pdf`.
- C&C's requirements spreadsheet and part pictures: `docs/source/`.
- Drawing prototype (Guided / Custom): branch `prototype/drawing`.
- No customer testimonials or usage data exist; don't invent any.

## Product Principles

1. The paper form is the contract: the printout never changes because the screen did.
2. Plain and obvious beats clever: one question at a time, big targets, words staff already use.
3. Help, don't block: the tool fills in and flags; people decide.
4. Fast for the daily user: the common sling takes a few clicks.

## Accessibility & Inclusion

Mixed-age staff: clear contrast, comfortable (not oversized) text at 13 to 15px for body and controls, click targets of 40px or more, no information conveyed by colour alone.
