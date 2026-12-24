# Wire rope clips and masterlinks: reference tables

Research follow-up to `rigging-rules.md` sections 4 (Masterlinks) and 8 (Wire rope clips). Terms follow `CONTEXT.md`: **Clipped eye**, **Masterlink**, **Masterlink assembly**, **Variant**, **Part lists**, **Rule note** (Check / Suggestion / Note).

Each figure is marked **Standard** (set by a standard, a regulator or a maker's table) or **Shop rule** (C&C decides). Every figure has a link. Where a page could not be reached, it says so. "Not found" means I looked and did not find it; it is never a guess.

Inch sizes are shown with a mm equivalent. Where the maker prints its own mm column, that column is used as-is. Rope sizes in the mm column are the maker's **nearest equivalents**, not exact conversions (e.g. 5/8 in = 15.9 mm, printed as "16").

## Summary

- **Clips on lifting slings: not a standard termination.** EN 13414-1 (wire rope slings) only covers ferrule-secured and spliced eyes. EN 13411-5 (U-bolt grips) leaves sling eyes out of its scope. LEEA's code says grips are not recommended for making slings. US rules (OSHA, which mirrors ASME B30.9) forbid clips in slings except for a one-off sling designed by a qualified person, and never in a choke hitch. The tool should put a **Check** on every Clipped eye.
- **How many clips.** Makers agree from 13 mm up. Below 13 mm, Crosby G-450 says 2 clips; Green Pin (EN 13411-5 Type B) says 3 from 8 mm. The safest single rule for 6 to 40 mm is: 2 clips up to 7 mm, 3 for 8 to 16 mm, 4 for 18 to 22 mm, 5 for 24 to 26 mm, 6 for 28 to 30 mm, 7 for 32 to 36 mm, 8 for 38 to 40 mm. That is more than the tool's 3-clip placeholder from 18 mm up.
- **DIN-style (Type A) grips need more clips** (4 from 8 mm, 5 from 19 mm, 6 from 30 mm). Malleable cast iron clips should not be used on slings at all (OSHA).
- **Masterlinks for wire rope.** Only Pewag publishes a "rope diameter → link" table (AW for 1- and 2-leg, VAW assembly for 3- and 4-leg). Crosby and Gunnebo rate their links at 5:1, which suits wire rope, but list chain sizes only. For wire rope, pick a link whose WLL is at least the sling's WLL.
- **Masterlinks for G80 chain.** Crosby A-344 (link) and A-347 (assembly), plus Gunnebo MT (assembly, with a G80 column), give the chain size per leg count.
- **"B7" / "B" codes.** These look like **FRAM** product codes (e.g. "16.B.7": 16 mm bar, G80, 5:1, EN 1677-4), seen only on reseller listings. The number is the bar diameter in mm. What "B" and "7" mean is not stated anywhere I could reach. FRAM's own catalogue was not found.

---

# Part 1. Wire rope clips (Clipped eye)

## 1.0 Are clips allowed on a lifting sling at all?

**Short answer: no, not as a standard sling termination.** Standards and LEEA expect ferrule-secured or spliced eyes. US rules allow clips only for a one-off sling that a qualified person designs, and never in a choke hitch.

### Standard

| Source | What it says |
|---|---|
| **EN 13414-1** (steel wire rope slings for general lifting service) | Scope covers slings with ferrule-secured or spliced eye terminations, rope 8 to 60 mm ([SIS, SS-EN 13414-1 scope](https://www.sis.se/en/produkter/maskinsakerhet-357f77b1/chains-ropes-webbing-slings-and-accessories/ssen1341412004/)). Grip-secured eyes are not in it. Its WLL tables are for "ferrule-secured eye terminations" ([DIN EN 13414-1:2020-03 contents](https://www.din.de/de/mitwirken/normenausschuesse/nad/veroeffentlichungen/wdc-beuth:din21:313876000/toc-3145961/download)). The full text was not reached, so I could not confirm an explicit "grips not allowed" clause. |
| **EN 13411-5** (U-bolt wire rope grips) | Scope leaves out grips as the main securing device on "eye terminations for slings for general lifting service" ([EN 13411-5:2003+A1:2008 preview, clause 1](https://cdn.standards.iteh.ai/samples/31822/cac2f53dbb4e4fdd99e67d4baaf8aaa0/SIST-EN-13411-5-2004-A1-2008.pdf); same in [BSI summary](https://knowledge.bsigroup.com/products/terminations-for-steel-wire-ropes-safety-u-bolt-wire-rope-grips)). It does allow static loads and single-use lifts that a competent person has assessed. A grip-secured eye must hold at least 80 % of the rope's minimum breaking force (clause 5.2.1). |
| **LEEA COPSULE**, ed. 10, 15.5.4 Terminations | Bulldog grips that clamp the rope to form eyes are not recommended for making slings, because tests showed they did not give consistent safety ([LEEA COPSULE 15.5.4](https://copsule.leeaint.com/copsule/en-GB/latest/id-fd8b4dc4-98f0-4da1-db3b-5388b022bf7b.html)). |
| **ASME B30.9** (slings) | Primary text not reached (paid). The clause sits in 9-2.3 "Fabrication and Configurations" ([ASME B30.9-2021 contents](https://www.asme.org/getmedia/70e07b50-f278-486e-8880-987d0137dcef/Table-of-Contents_B30-9_2021.pdf)). OSHA's sling guidance, which follows ASME, says: do not make wire rope slings with clips unless prefabricated slings cannot be used and a qualified person designs the sling for that job. It also says never use a clipped sling in a choke hitch, use only drop-forged U-bolt or double-saddle clips, and never malleable cast iron clips ([OSHA, Safe sling use: wire rope](https://www.osha.gov/safe-sling-use/wire)). |
| **OSHA 29 CFR 1926.251(c)(4)(iii)** (US construction) | Eyes in wire rope slings "shall not be formed by wire rope clips or knots" ([29 CFR 1926.251](https://www.law.cornell.edu/cfr/text/29/1926.251)). |
| **Washington State WAC 296-155-55805** (a US state rule, for comparison) | Current text bans slings made with wire rope clips outright, and bans clips for shortening or lengthening a sling ([WAC 296-155-55805](https://lawfilesext.leg.wa.gov/Law/WAC/WAC%20296%20%20TITLE/WAC%20296%20-155%20%20CHAPTER/WAC%20296%20-155%20-55805.htm)). |
| **Crosby** (G-450 and Fist Grip warnings) | Does not forbid slings. It says the choice of termination is the user's responsibility. Efficiency of a correctly made clipped eye is 80 % of rope breaking force for 1/8 to 7/8 in (3 to 22 mm) and 90 % for 1 in (24 mm) and up. Do not use on plastic-coated rope. Re-use of clips is discouraged ([Crosby G-450 warnings, catalogue p. 398](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/398.pdf); same figures in the [2025 Kito Crosby edition, p. 383](https://kitocrosby.com/wp-content/uploads/2025/07/17_Warnings-Applications_383_Wire-Rope-End-Fittings.pdf); mm ranges from the [G-450 catalogue page, p. 186](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/186.pdf)). |
| **Green Pin / George Taylor** (grip makers) | Clips are for eye loops or end-to-end joins where socketing or splicing is not possible, or for a temporary joint ([Green Pin clip catalogue pages 86-87](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf)). George Taylor's sheet says grips should not be used as rope terminations on lifting gear, unless it is a special one-off lifting tackle that will not be re-used ([George Taylor wire rope grips sheet](https://cdn.shopify.com/s/files/1/1145/4164/files/Wire-Rope-Grips_f94dd5e1-5917-4b8d-8851-54de3f57e926.pdf)). |

### What this means for C&C's tool

- A Clipped eye on a lifting sling does not meet EN 13414-1. It sits outside EN 13411-5, and LEEA does not recommend it. It should raise a **Check** every time, not just a Note. Suggested wording: "Clipped eye: not a standard lifting sling termination (EN 13414-1 covers ferrule-secured and spliced eyes only). Use only if the technical manager approves it for this job." Rule notes never block, so C&C can still print it.
- If a sling with a clipped eye is used in a **choke hitch**, that is a second Check (OSHA / ASME).
- The rated capacity of a clipped eye is lower: 80 % of rope breaking force (90 % from 24 mm), against 90 % for a ferrule-secured eye (K_T = 0.9, see `rigging-rules.md` section 2). The tool doesn't work out WLL, so this only matters for the Check text.
- The **GALVD** Variant needs C&C to confirm it is **drop-forged**. If GALVD means malleable cast iron (DIN 741 style), OSHA says not to use it on slings at all, and Type A grips need more clips (see 1.2).
- Singapore's own rules (WSH regulations, any SS standard) on clips in slings were **not checked** in this note.

## 1.1 Clip count, turn-back and torque by maker

### Crosby G-450 (Red-U-Bolt, galvanised, drop forged U-bolt clip). Standard (maker table)

Source: [Crosby G-450 warnings and application instructions, Table 1, catalogue p. 398](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/398.pdf) (2023), same values in [Kito Crosby 2025, p. 383](https://kitocrosby.com/wp-content/uploads/2025/07/17_Warnings-Applications_383_Wire-Rope-End-Fittings.pdf). Inch and ft·lbf are Crosby's; mm and N·m are my conversions (1 in = 25.4 mm, 1 ft·lbf = 1.356 N·m), rounded. The rope mm column is Crosby's own.

| Clip (in) | Rope (mm, Crosby) | Min. clips | Turn back (in) | Turn back (mm) | Torque (ft·lbf) | Torque (N·m) |
|---|---|---|---|---|---|---|
| 1/4 | 6-7 | 2 | 4-3/4 | 121 | 15 | 20 |
| 5/16 | 8 | 2 | 5-1/4 | 133 | 30 | 41 |
| 3/8 | 9-10 | 2 | 6-1/2 | 165 | 45 | 61 |
| 7/16 | 11-12 | 2 | 7 | 178 | 65 | 88 |
| 1/2 | 13 | 3 | 11-1/2 | 292 | 65 | 88 |
| 9/16 | 14-15 | 3 | 12 | 305 | 95 | 129 |
| 5/8 | 16 | 3 | 12 | 305 | 95 | 129 |
| 3/4 | 18-20 | 4 | 18 | 457 | 130 | 176 |
| 7/8 | 22 | 4 | 19 | 483 | 225 | 305 |
| 1 | 24-25 | 5 | 26 | 660 | 225 | 305 |
| 1-1/8 | 28-30 | 6 | 34 | 864 | 225 | 305 |
| 1-1/4 | 33-34 | 7 | 44 | 1118 | 360 | 488 |
| 1-3/8 | 36 | 7 | 44 | 1118 | 360 | 488 |
| 1-1/2 | 38-40 | 8 | 54 | 1372 | 360 | 488 |

Crosby's conditions (same page):

- Counts are for 6x19 or 6x37 class rope, RRL or RLL, FC or IWRC. Add one clip for Seale or similar large-outer-wire 6x19 rope from 1 in (24 mm) up. Add one clip if a pulley (sheave) is used instead of a thimble.
- If more clips are used than the table, increase the turn back in proportion.
- Torque values assume clean, dry, unlubricated threads. Re-torque after the first load.
- The catalogue page lists 1-1/4 in as 32-34 mm; the warnings page says 33-34 mm ([p. 186](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/186.pdf) vs [p. 398](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/398.pdf)).

### Crosby G-429 Fist Grip (double-saddle clip). Standard (maker table)

Source: [Crosby Fist Grip warnings and application instructions, Table 1, catalogue p. 399](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/399.pdf). Only relevant if C&C ever stocks Fist Grips. The Clipped eye Variants (GALVD, drop forged, S/S 304) don't include one.

| Clip (in) | Rope (mm, Crosby) | Min. clips | Turn back (in / mm) | Torque (ft·lbf / N·m) |
|---|---|---|---|---|
| 1/4 | 6-7 | 2 | 4 / 102 | 30 / 41 |
| 5/16 | 8 | 2 | 5 / 127 | 30 / 41 |
| 3/8 | 9-10 | 2 | 5-1/4 / 133 | 45 / 61 |
| 7/16 | 11-12 | 2 | 6-1/2 / 165 | 65 / 88 |
| 1/2 | 13 | 3 | 11 / 279 | 65 / 88 |
| 9/16 | 14-15 | 3 | 12-3/4 / 324 | 130 / 176 |
| 5/8 | 16 | 3 | 13-1/2 / 343 | 130 / 176 |
| 3/4 | 18-20 | 3 | 16 / 406 | 225 / 305 |
| 7/8 | 22 | 4 | 26 / 660 | 225 / 305 |
| 1 | 24-25 | 5 | 37 / 940 | 225 / 305 |
| 1-1/8 | 28-30 | 5 | 41 / 1041 | 360 / 488 |
| 1-1/4 | 32-34 | 6 | 55 / 1397 | 360 / 488 |
| 1-3/8 | 36 | 6 | 62 / 1575 | 500 / 678 |
| 1-1/2 | 38-40 | 7 | 78 / 1981 | 500 / 678 |

### Green Pin G-6240 wire rope clip, "generally to EN 13411-5 Type B". Standard (maker table)

Source: Green Pin catalogue, wire rope clips, Table 1, pages 86-87. The copy I reached is hosted by a distributor (Unique Group), which reproduces the Green Pin pages as published: [Green Pin clip catalogue](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf). The catalogue itself warns it may be out of date. The current [Green Pin product page](https://www.greenpin.com/en/product/green-pinr-wire-rope-clip) lists the same size bands (3-4, 5, 6-7, 8, 9-10, 11, 12-13, 14-15, 16, 18-20, 22, 24-26 ... mm) but no count or torque table. The table text came out of the PDF out of line, so I matched rows by position against the product page's size list. The turn-back and torque columns are the same as Crosby's, converted to metric. George Taylor (UK) prints the same Type B counts ([George Taylor sheet, Table 1](https://cdn.shopify.com/s/files/1/1145/4164/files/Wire-Rope-Grips_f94dd5e1-5917-4b8d-8851-54de3f57e926.pdf), a maker's sheet hosted on a reseller's file store).

| Rope (in) | Rope (mm, Green Pin) | Min. clips | Turn back (mm) | Torque (N·m) |
|---|---|---|---|---|
| 1/4 | 6-7 | 2 | 120 | 20.3 |
| 5/16 | 8 | **3** | 133 | 40.7 |
| 3/8 | 9-10 | **3** | 165 | 61 |
| 7/16 | 11 | **3** | 178 | 88 |
| 1/2 | 12-13 | 3 | 292 | 88 |
| 9/16 | 14-15 | 3 | 305 | 129 |
| 5/8 | 16 | 3 | 305 | 129 |
| 3/4 | 18-20 | 4 | 460 | 176 |
| 7/8 | 22 | 4 | 480 | 305 |
| 1 | 24-26 | 5 | 660 | 305 |
| 1-1/8 | 28-30 | 6 | 860 | 305 |
| 1-1/4 | 32-34 | 7 | 1120 | 488 |
| 1-3/8 | 36 | 7 | 1120 | 488 |
| 1-1/2 | 38-40 | 8 | 1370 | 488 |

**Difference from Crosby:** Green Pin (and George Taylor) ask for **3 clips at 8 to 11 mm**, where Crosby asks for 2. The rest is the same.

### EN 13411-5 Type A grips (DIN-style, plain bridge). Standard (maker table)

Source: Green Pin catalogue Table 2, "wire rope clips generally to EN 13411-5 Type A" ([Green Pin clip catalogue, page after p. 87](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf)); George Taylor prints the same ([George Taylor sheet, Table 2](https://cdn.shopify.com/s/files/1/1145/4164/files/Wire-Rope-Grips_f94dd5e1-5917-4b8d-8851-54de3f57e926.pdf)). No turn-back length is given for Type A.

| Rope (mm) | 5 | 6.5 | 8 | 10 | 12 | 13 | 14 | 16 | 19 | 22 | 26 | 30 | 34 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Min. grips | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 5 | 5 | 5 | 6 | 6 | 6 |
| Torque (N·m) | 2 | 3.5 | 6 * | 9 | 20 | 33 | 33 | 49 | 68 | 107 | 147 | 212 | 296 | 363 |

\* George Taylor prints 7 N·m for 8 mm; Green Pin prints 6.

**EN 13411-5 itself.** The standard has two informative annexes, each with a "Torque and number of grips" table (Table A.2 and Table B.2) and a spacing figure ([EN 13411-5 preview, contents](https://cdn.standards.iteh.ai/samples/31822/cac2f53dbb4e4fdd99e67d4baaf8aaa0/SIST-EN-13411-5-2004-A1-2008.pdf)). Those tables are in the paid text and **were not reached**. I could not confirm that the makers' "Type A" and "Type B" match Annex A and Annex B. The standard requires the grip maker to supply the number, spacing, orientation and torque (clause 7.2). So the maker's own table is the one that applies.

### OSHA Table H-2 (US construction). Standard (regulator)

Source: [29 CFR 1926.251, Table H-2](https://www.law.cornell.edu/cfr/text/29/1926.251). Improved plow steel rope. It is shown here because it gives spacing, and it gives more clips for clips that are not drop forged.

| Rope (in) | Rope (mm, nearest) | Clips, drop forged | Clips, other material | Min. spacing (in / mm) |
|---|---|---|---|---|
| 1/2 | 13 | 3 | 4 | 3 / 76 |
| 5/8 | 16 | 3 | 4 | 3-3/4 / 95 |
| 3/4 | 19 | 4 | 5 | 4-1/2 / 114 |
| 7/8 | 22 | 4 | 5 | 5-1/4 / 133 |
| 1 | 26 | 5 | 6 | 6 / 152 |
| 1-1/8 | 28 | 6 | 6 | 6-3/4 / 171 |
| 1-1/4 | 32 | 6 | 7 | 7-1/2 / 191 |
| 1-3/8 | 35 | 7 | 7 | 8-1/4 / 210 |
| 1-1/2 | 38 | 7 | 8 | 9 / 229 |

Spacing in this table is 6 × rope diameter.

### Stainless (S/S 304) clips

**Not found.** No maker table for stainless clips was reached. Stainless clips are usually not drop forged; ask C&C's supplier.

## 1.2 Combined "minimum clips per eye" (6 to 40 mm)

Takes the **highest** count of Crosby G-450 and Green Pin Type B for a drop-forged U-bolt clip. Type A is shown separately because it is a different, weaker grip. Rope sizes are banded the way the makers band them.

| Rope (mm) | Drop-forged U-bolt (Crosby G-450 / Green Pin Type B) | Turn back, about (mm) | Type A / DIN-style grip | Sources differ? |
|---|---|---|---|---|
| 6-7 | 2 | 120 | 3 (6.5 mm) | no |
| 8 | 3 | 133 | 4 | yes: Crosby 2, Green Pin 3 |
| 9-10 | 3 | 165 | 4 | yes: Crosby 2, Green Pin 3 |
| 11-12 | 3 | 180 (Crosby, 2 clips) to 292 (Green Pin, 12 mm) | 4 | yes: Crosby 2, Green Pin 3 |
| 13 | 3 | 292 | 4 | no |
| 14-16 | 3 | 305 | 4 | no |
| 18-20 | 4 | 460 | 5 (19 mm) | no |
| 22 | 4 | 480 | 5 | no |
| 24-26 | 5 | 660 | 5 (26 mm) | no |
| 28-30 | 6 | 860 | 6 (30 mm) | no |
| 32-34 | 7 | 1120 | 6 (34 mm) | no |
| 36 | 7 | 1120 | 6 (34 mm band) * | no |
| 38-40 | 8 | 1370 | 6 (40 mm) | no |

\* Type A has no 36 mm row; 34 and 40 mm both take 6.

Add one clip when: the rope is Seale-type 6x19 at 24 mm and up, or a sheave is used instead of a thimble (Crosby). If the clip is not drop forged, OSHA adds one more at most sizes (Table H-2), and it should not be used on a sling at all.

If more clips are fitted than the minimum, the turn back grows in proportion (Crosby). The turn-back figures give a rough lower limit for the rope a clipped eye adds to the **Cut length**, but the tool doesn't calculate cut length (`CONTEXT.md`).

## 1.3 Spacing and orientation

### Standard (maker instructions)

- **Saddle on the live end.** The U-bolt goes over the dead (tail) end; the live (load) end sits in the saddle. Crosby's own phrase: "Never saddle a dead horse!" ([Crosby p. 398](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/398.pdf)). Green Pin says the same in its own words: bridge on the load-bearing part, U-bolt on the tail ([Green Pin p. 86](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf)). OSHA 1926.251(c)(5)(i) also puts the "U" on the dead end ([29 CFR 1926.251](https://www.law.cornell.edu/cfr/text/29/1926.251)). Fist Grips are double-saddle and can't be put on backwards.
- **Order.** First clip one base (bridge) width from the dead end. Second clip as close to the thimble as possible. Any more clips go evenly between those two (Crosby, Green Pin).
- **Spacing.** Green Pin and George Taylor: at least 1.5 × and at most 3 × the clip width apart ([Green Pin p. 87](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf)). OSHA Table H-2: at least 6 × rope diameter. Crosby: equal spacing, no figure.
- **Torque.** Tighten nuts evenly, alternating, to the table torque. Re-check after the first load (Crosby, Green Pin). Green Pin adds re-tightening every 10,000 / 20,000 / 50,000 cycles (heavy / moderate / light use).

### For the drawing

- The tool could draw clips with the saddle on the live side, first clip one clip-width from the tail, the rest evenly spaced towards the thimble. That is a drawing choice, not a rule.

---

# Part 2. Masterlinks and masterlink assemblies

General rules (from `rigging-rules.md` section 4 and the maker pages below):

- **Standard.** Crosby rates its master links for one leg in line, or for the resultant of several legs at an included angle of 120° or less. Its master links are rated at 5:1, which it says suits wire rope and synthetic slings. Chain slings need only 4:1 ([Kito Crosby A-342, p. 132](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_132.pdf)).
- **Standard.** A link's WLL must be at least the sling's WLL. For wire rope, that is the single-leg rope WLL × the leg factor (2-leg ×1.4, 3/4-leg ×2.1 at 0-45°; `rigging-rules.md` section 6).
- 1- and 2-leg slings take a single master link. 3- and 4-leg slings take a **masterlink assembly** (master link plus two intermediate links), e.g. Pewag VAW, Gunnebo MT, Crosby A-347 / A-1346.

## 2.1 Wire rope slings: link by legs and rope size

**Which constructions the Pewag tables are for (#99).** Same catalogue, pp. 6-7: its EN 13414-1 load tables are for ferrule-secured eyes in grade 1770 rope of classes 6x19 and 6x36 (fibre core), and 6x19, 6x36 and 8x36 (steel core). The link tables on pp. 11-13 assign links "according to EN 13414-1". So they don't state a link for 4x39, 6x7, 6x12, 7x7, 7x19, 19x7 or 35x7, and 8x26 isn't named either. **Decided 22 Dec 2026:** the tool still suggests a link for all of these, by "FC" or "IWRC" in the name. **To ask C&C:** whether that is right for them, above all 19x7 and 35x7 (rotation-resistant).

### Pewag AW master link, 1- and 2-leg wire rope slings. Standard (maker table)

Source: [Pewag "Wire rope fittings" catalogue EN 2026, pp. 11-13](https://shop.pewag.com/downloads/download/catalogue-wire-rope-fittings-en-2026). EN 1677-4, WLL at 5:1 for wire rope slings. Rope assignment "according to EN 13414-1", including the matching thimbles (EN 13411-1, DIN 6899 form B). d = bar diameter.

| Code | d (mm) | Inside t × w (mm) | WLL 0-45° (t, 5:1) | Rope, fibre core: 1-leg | FC: 2-leg | Rope, steel core (IWRC): 1-leg | IWRC: 2-leg |
|---|---|---|---|---|---|---|---|
| AW 10 | 10 | 80 × 50 | 1.4 | 8-11 | 8-9 | 8-11 | 8-9 |
| AW 13 | 13 | 110 × 60 | 2.3 | 12-14 | 10-12 | 12-14 | 10-12 |
| AW 16 | 16 | 110 × 60 | 3.5 | 16-18 | 13-14 | 16 | 13-14 |
| AW 18 | 19 | 135 × 75 | 5.0 | 20 | 16-18 | 18-20 | 16 |
| AW 22 | 23 | 160 × 90 | 7.6 | 22-26 | 20-22 | 22-24 | 18-20 |
| AW 26 | 27 | 180 × 100 | 10.0 | 28 | 24-26 | 26-28 | 22-24 |
| AW 32 | 33 | 200 × 110 | 14.0 | 32-36 | 28 | 32 | 26-28 |
| AW 36 | 36 | 260 × 140 | 25.1 | 40-48 | 32-40 | 36-44 | 32-36 |
| AW 45 | 45 | 340 × 180 | 30.8 | 52 | 44 | 48 | 40 |

(AW 50 to AW 72 go to 60 mm rope; omitted.) Pewag also has an enlarged MW link with its own table (same source, p. 12) for bigger crane hooks.

### Pewag VAW master link assembly, 3- and 4-leg wire rope slings. Standard (maker table)

Same source, p. 13. e = overall length; d / d1 = master / intermediate link bar.

| Code | WLL 0-45° (t, 5:1) | Master link d (mm) | Intermediate d1 (mm) | Rope, fibre core | Rope, steel core (IWRC) |
|---|---|---|---|---|---|
| VAW 6/7 | 5.0 | 19 | 14 | 8-14 | 8-14 |
| VAW 8 | 6.3 | 23 | 16 | 16 | 16 |
| VAW 10 | 9.5 | 27 | 19 | 18-20 | 18 |
| VAW 13 | 16.1 | 33 | 27 | 22-26 | 20-24 |
| VAW 16 | 25.1 | 36 | 33 | 28-32 | 26-32 |
| VAW 19/20 | 41.1 | 50 | 38 | 36 | 36-40 |
| VAW 22 | 47.4 | 50 | 45 | 44 | 44 |

(VAW 26 and 32 go to 60 mm.)

### Crosby, Gunnebo and Green Pin for wire rope

- **Crosby** master link tables (A-342, A-344, A-1343, A-347, A-1346) list **chain sizes only**, no rope column. They are rated 5:1 and say that suits wire rope ([A-1343, p. 130](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_130.pdf)). For wire rope, choose by WLL (tables in 2.2).
- **Gunnebo MT** assembly is "designed for use with chain or wire rope", 3- and 4-leg, 5:1, but sized by chain only ([Gunnebo MT in Kito Crosby catalogue p. 139](https://kitocrosby.com/wp-content/uploads/2025/07/05_Master-Links_MET_139.pdf)).
- **Green Pin** master links for wire rope: no rope-size table found. Green Pin's master link pages were not reached (404).
- Crosby A-342 (forged, inch sizes): WLL per size at 5:1, e.g. 1/2W (13 mm) 3.40 t, 5/8 (16 mm) 4.00 t, 3/4W (19 mm) 5.60 t, 7/8W (22 mm) 6.90 t, 1W (26 mm) 11.8 t, 1-1/4W (32 mm) 17.7 t, 1-1/2W (38 mm) 27.7 t ([A-342, p. 132](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_132.pdf)). No 7/16 in A-342.

## 2.2 G80 alloy chain slings: link by legs and chain size

### Crosby A-344 Grade 80 welded master link (1- and 2-leg). Standard (maker table)

Source: [Kito Crosby A-344, p. 134](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_134.pdf). 5:1. A = bar diameter. G80 columns shown (the page also has G100 columns).

| Stock no. | A bar (mm) | Inside B × C (mm) | WLL (t) | G80 1-leg chain (mm) | G80 2-leg chain (mm) |
|---|---|---|---|---|---|
| 1256988 | 13 | 60 × 120 | 3.2 | 6, 7, 8 | 6, 7, 8 |
| 1257002 | 17 | 90 × 160 | 4.1 | 8, 10 | 8 |
| 1257072 | 19 | 90 × 160 | 6.7 | 10, 13 | 10 |
| 1257268 | 22 | 145 × 275 | 7.0 | 10, 13 | 10 |
| 1257212 | 22 | 100 × 180 | 8.8 | 13, 16 | 13 |
| 1257332 | 25 | 145 × 275 | 8.9 | 13, 16 | 13 |
| 1257282 | 25 | 115 × 210 | 11.5 | 16 | 16 |
| 1257382 | 28 | 145 × 275 | 13.0 | 16 | 16 |
| 1257422 | 32 | 145 × 275 | 17.0 | 19, 20 | 19, 20 |
| 1257492 | 36 | 155 × 285 | 24.0 | 20, 22 | 20, 22 |
| 1257502 | 40 | 140 × 270 | 31.5 | 23, 26 | 23, 26 |
| 1257562 | 45 | 180 × 340 | 38.3 | 26 | 26 |
| 1257632 | 51 | 215 × 390 | 45.0 | 32 | 32 |

The G100 A-1343 link has the same sizes, WLLs and chain columns ([A-1343, p. 130](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_130.pdf)).

### Crosby A-347 Grade 80 welded master link assembly (3- and 4-leg). Standard (maker table)

Source: [Kito Crosby A-347, p. 135](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_135.pdf). Sold in Europe, the Middle East and Africa only. A = master link bar, D = intermediate link bar.

| Stock no. | A (mm) | D (mm) | WLL (t) | G80 3/4-leg chain (mm) |
|---|---|---|---|---|
| 1257755 | 13 | 13 | 3.2 | 6 |
| 1257762 | 17 | 13 | 4.1 | 6, 7 |
| 1257832 | 19 | 13 | 4.2 | 7 |
| 1258058 / 1258067 | 22 | 17 | 7.0 | 10 |
| 1258049 | 22 | 19 | 8.5 | 10 |
| 1258076 / 1258102 | 25 | 19 | 8.9 | 10 |
| 1258142 | 28 | 22 | 14.5 | 13 |
| 1258182 | 32 | 25 | 17.0 | 16 |
| 1258185 | 36 | 28 | 23.6 | 16 |
| 1258187 | 40 | 32 | 28.1 | 19, 20 |
| 1258402 | 45 | 36 | 38.3 | 22 |
| 1258471 | 51 | 40 | 45.0 | 26 |
| 1258491 | 55 | 51 | 67.0 | 32 |

The G100 A-1346 assembly has the same layout ([A-1346, p. 131](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_131.pdf)).

### Gunnebo MT Grade 100 master link assembly, with G80 column (3- and 4-leg). Standard (maker table)

Source: [Gunnebo MT in Kito Crosby catalogue p. 139](https://kitocrosby.com/wp-content/uploads/2025/07/05_Master-Links_MET_139.pdf). 5:1. Code MT-[chain size]-[grade 10].

| Code | WLL (t) | Master bar D (mm) | Sub-link bar d (mm) | G100 3/4-leg chain | G80 3/4-leg chain |
|---|---|---|---|---|---|
| MT-6-10 | 4.3 | 17 | 13 | 6, 7 | 6, 7 |
| MT-8-10 | 7.8 | 22 | 17 | 8 | 8, 10 |
| MT-10-10 | 12 | 28 | 22 | 10 | 13 |
| MT-13-10 | 21 | 32 | 28 | 13 | 16 |
| MT-16-10 | 31 | 40 | 32 | 16 | 19, 20 |
| MT-20-10 | 48 | 45 | 40 | 20 | 22 |
| MT-22-10 | 60 | 55 | 45 | 22 | 26 |
| MT-26-10 | 85 | 60 | 55 | 26 | 32 |

An older Crosby catalogue page shows a different MT table (lower WLLs) ([Crosby 2022 p. 141](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/141.pdf)); the 2025 page above is newer.

### Gunnebo MF Grade 100 master link (1-, 2- and 3/4-leg G100 chain). Standard (maker table)

Source: [Crosby 2022 p. 141](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/141.pdf). Code MF-[1-leg chain][2-leg chain]-[grade 10]. Chain sizes are **G100** only; no G80 column on this page. Each row has two WLL figures under a header that came out as "WLL (t) 5:1"; the first is shown.

| Code | WLL (t, 5:1) | Bar D (mm) | 1-leg | 2-leg | 3/4-leg (G100, needs CLD/CGD) |
|---|---|---|---|---|---|
| MF-6-10 | 1.5 | 11 | 6 | - | - |
| MF-86-10 | 2.5 | 13 | 6, 8 | 6 | - |
| MF-108-10 | 4.0 | 17 | 10 | 8 | 6 |
| MF-1310-10 | 7.5 | 22 | 13 | 10 | 8 |
| MF-1613-10 | 10.0 | 28 | 16 | 13 | 10 |
| MF-2016-10 | 17.0 | 34 | 20 | 16 | 13 |
| MF-2220-10 | 25.0 | 40 | 22 | 20 | 16 |

### Pewag G8, RUD, Columbus McKinnon, Green Pin for chain

- **Pewag G8 chain** master link tables: not reached. The wire rope catalogue sends chain users to the Pewag winner G10 catalogue.
- **RUD**: only G100 (VIP) pages turned up; not read.
- **Columbus McKinnon** G80 master link pages returned 404.
- **Green Pin**: not reached.

## 2.3 What C&C's codes mean

C&C's part lists: masterlink `7/16"`, `1/2" (13mm)`, `16B7`, `20B7`, `22B7`, `25B7`, `28B7`, `32B7`, `38B7`; masterlink assembly `16B`, `19mm`, `22mm`, `25B`, `28mm`, `32B`, `38mm`.

- **Not Gunnebo.** Gunnebo codes are MF / MT / MFH plus chain size and grade (e.g. MF-1310-10, MT-13-10).
- **Not Crosby.** Crosby names links by stock number and size in inches (A-342 "5/8") or by bar diameter A in mm (A-344).
- **Not Pewag.** Pewag uses AW / MW / VAW plus a number (e.g. AW 16, VAW 10).
- **Most likely FRAM.** Reseller listings for **FRAM** Grade 80 master links use the same pattern: "16.B.7", "22.B.7", "45.B.7" (single master link), "16.B.6", "22.B.6" (single master link with flat), "20.A.7" (pear-shaped link), "Q16B", "Q20B", "Q25B" (quad master link, i.e. an assembly), "38.O.6" (round ring). All are marked EN 1677-4, Grade 80, 5:1. Seen only in search listings on a UK marketplace (e.g. [16 mm 16B7](https://www.manomano.co.uk/p/16mm-32-ton-grade-80-fram-single-master-link-16b7-g80-chain-lifting-gear-en1677-4-27152246), [22 mm 22B7](https://www.manomano.co.uk/p/22mm-72-ton-grade-80-fram-single-master-link-22b7-g80-chain-lifting-gear-en1677-4-27155229)). The pages themselves returned 403, so these details come from search-result titles and snippets only, and some listings contradict each other. **Not verified against a FRAM catalogue**; FRAM's own site was not found.
- **What the number means.** The listing titles pair the code with a bar size: "16mm ... 16B7", "22mm ... 22B7", "45mm ... 45B7". So the number is almost certainly the **bar diameter in mm**. WLLs from the same titles (unverified): 16B7 3.2 t, 22B7 7.2 t, 45B7 27.6 t. These fit Crosby and Pewag links of the same bar (Pewag AW 16, 16 mm bar: 3.5 t; Crosby A-344, 17 mm bar: 4.1 t).
- **What "B" and "7" mean.** Not stated in any source reached. In the listings, the B6 link has a higher WLL than the B7 link on the same bar (16B6 4.1 t vs 16B7 3.2 t; 45B6 38.3 t vs 45B7 27.6 t). That suggests B7 is a longer or wider-inside link, but this is my inference, not a published fact.
- **Assembly codes `16B`, `25B`, `32B`.** These match FRAM's quad master link codes "Q16B", "Q25B" without the Q (unverified). `19mm`, `22mm`, `28mm`, `38mm` look like bar sizes of another brand's assemblies.
- **`7/16"` and `1/2" (13mm)`.** Inch sizes of a US-style forged link (Crosby A-342 starts at 1/2W = 13 mm bar, 3.40 t; no 7/16). Which brand C&C stocks at 7/16 in is unknown.

---

# What the tool should default to

1. **Check on every Clipped eye** (Standard: EN 13414-1 scope, EN 13411-5 scope, LEEA COPSULE 15.5.4, OSHA). Text: "Clipped eye is not a standard lifting sling termination (EN 13414-1: ferrule-secured or spliced eyes only). Needs the technical manager's OK for this job." Add "Do not use in a choke hitch" if hitch is ever recorded.
2. **Clips per eye by rope size** (replace the flat 3), from the combined table in 1.2 (Crosby G-450 and Green Pin Type B, higher of the two): 6-7 mm: 2; 8-16 mm: 3; 18-22 mm: 4; 24-26 mm: 5; 28-30 mm: 6; 32-36 mm: 7; 38-40 mm: 8. The requestor can still change it. If the count typed is below the table, raise a Check naming the source.
3. **Note on a Clipped eye** with the torque and turn back for that size, from the same table, if C&C wants it on screen (it never prints).
4. **Masterlink Suggestion for wire rope**, by legs and rope size, from Pewag's AW (1- and 2-leg) and VAW (3- and 4-leg) tables, IWRC column, with the source named, e.g. "Suggested: masterlink about 19 mm bar, 5.0 t (Pewag AW 18, 1-leg 18-20 mm IWRC)". Map to C&C's own codes only after C&C confirms what `16B7` etc. are.
5. **Masterlink Suggestion for G80 chain**, from Crosby A-344 (1- and 2-leg) and A-347 / Gunnebo MT (3- and 4-leg, G80 column).
6. **2-leg slings get a masterlink; 3- and 4-leg slings get a masterlink assembly.** Guided already picks these. A 3/4-leg sling on a single masterlink gets no comment and no size Suggestion: C&C do that on purpose (Ho Lee; decided in #7, kept in #63).

# What still needs C&C to confirm

1. Do you make clipped-eye **lifting** slings at all, or only clipped eyes for non-lifting uses (guys, lashings)? Is a Check on every clipped eye right?
2. Is your **GALVD** clip drop forged (Crosby G-450 style) or malleable (DIN 741 style)? And whose S/S 304 clip table do you follow?
3. Which clip table do you follow: Crosby (2 clips below 13 mm) or Green Pin (3 clips from 8 mm)?
4. Whose masterlinks are `16B7` ... `38B7` and `16B`, `25B`, `32B` (FRAM?), and which brands are the `19mm` / `22mm` / `28mm` / `38mm` assemblies and the `7/16"` link? A copy of the supplier's table settles the Suggestions.

# Sources

| Source | Used for |
|---|---|
| [Crosby G-450 warnings & application, catalogue 2022 p. 398](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/398.pdf) | G-450 clip count, turn back, torque; saddle rule; efficiency 80 / 90 %; extra clip rules |
| [Kito Crosby warnings & applications 2025, p. 383](https://kitocrosby.com/wp-content/uploads/2025/07/17_Warnings-Applications_383_Wire-Rope-End-Fittings.pdf) | Confirms the same G-450 table in the 2025 edition |
| [Crosby G-450 catalogue page, 2022 p. 186](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/186.pdf) | Efficiency in mm (80 % 3-22 mm, 90 % 24-90 mm); mm size bands |
| [Crosby Fist Grip warnings & application, 2022 p. 399](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/399.pdf) | Fist Grip count, turn back, torque |
| [Crosby G-429 Fist Grip catalogue page, 2022 p. 187](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/187.pdf) | Fist Grip efficiency and size range |
| [Green Pin wire rope clip catalogue pp. 86-87 and the next page (distributor-hosted copy)](https://www.uniquegroup.com/wp-content/uploads/2023/04/DO_EN_CATEN_Catalogue_3.20Wire20rope20clips.pdf) | Type B and Type A counts and torque; spacing 1.5-3 × clip width; orientation |
| [Green Pin wire rope clip product page](https://www.greenpin.com/en/product/green-pinr-wire-rope-clip) | Current size bands (used to line up the catalogue table) |
| [George Taylor wire rope grips sheet (maker sheet on a reseller's file store)](https://cdn.shopify.com/s/files/1/1145/4164/files/Wire-Rope-Grips_f94dd5e1-5917-4b8d-8851-54de3f57e926.pdf) | Second maker's Type A / Type B tables; "not for lifting gear terminations" list |
| [EN 13411-5:2003+A1:2008 preview (iTeh)](https://cdn.standards.iteh.ai/samples/31822/cac2f53dbb4e4fdd99e67d4baaf8aaa0/SIST-EN-13411-5-2004-A1-2008.pdf) | Scope (slings excluded), 80 % efficiency requirement, maker must give count/spacing/torque, annex table titles |
| [BSI, BS EN 13411-5 summary](https://knowledge.bsigroup.com/products/terminations-for-steel-wire-ropes-safety-u-bolt-wire-rope-grips) | Confirms scope exclusion |
| [SIS, SS-EN 13414-1 scope](https://www.sis.se/en/produkter/maskinsakerhet-357f77b1/chains-ropes-webbing-slings-and-accessories/ssen1341412004/) | EN 13414-1 covers ferrule-secured or spliced eyes, 8-60 mm |
| [DIN EN 13414-1:2020-03 contents](https://www.din.de/de/mitwirken/normenausschuesse/nad/veroeffentlichungen/wdc-beuth:din21:313876000/toc-3145961/download) | WLL tables are for ferrule-secured eyes |
| [LEEA COPSULE ed. 10, 15.5.4 Terminations](https://copsule.leeaint.com/copsule/en-GB/latest/id-fd8b4dc4-98f0-4da1-db3b-5388b022bf7b.html) | Grips not recommended for making slings |
| [ASME B30.9-2021 contents](https://www.asme.org/getmedia/70e07b50-f278-486e-8880-987d0137dcef/Table-of-Contents_B30-9_2021.pdf) | Where the fabrication clause sits (9-2.3); text not reached |
| [OSHA, Safe sling use: wire rope slings](https://www.osha.gov/safe-sling-use/wire) | Clips in slings only for one-off designed slings; no choke hitch; drop forged only |
| [29 CFR 1926.251 (Cornell LII)](https://www.law.cornell.edu/cfr/text/29/1926.251) | Sling eyes not formed by clips; Table H-2 count and spacing; U on dead end |
| [WAC 296-155-55805 (Washington State)](https://lawfilesext.leg.wa.gov/Law/WAC/WAC%20296%20%20TITLE/WAC%20296%20-155%20%20CHAPTER/WAC%20296%20-155%20-55805.htm) | A current US rule banning clipped slings outright |
| [Kito Crosby A-342, p. 132](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_132.pdf) | A-342 WLLs; 5:1 suits wire rope; ≤120° rule |
| [Kito Crosby A-1343, p. 130](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_130.pdf) | G100 welded link table |
| [Kito Crosby A-1346, p. 131](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_131.pdf) | G100 welded assembly table |
| [Kito Crosby A-344, p. 134](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_134.pdf) | G80 welded link, chain per leg count |
| [Kito Crosby A-347, p. 135](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_135.pdf) | G80 welded assembly, 3/4-leg chain |
| [Gunnebo MT / MFH in Kito Crosby catalogue, p. 139](https://kitocrosby.com/wp-content/uploads/2025/07/05_Master-Links_MET_139.pdf) | MT assembly with G80 3/4-leg column; "chain or wire rope" |
| [Gunnebo MF / MT / MFH in Crosby catalogue 2022, p. 141](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/141.pdf) | MF table; Gunnebo code pattern |
| [Pewag wire rope fittings catalogue EN 2026](https://shop.pewag.com/downloads/download/catalogue-wire-rope-fittings-en-2026) | AW / MW / VAW link by rope size and legs |
| [FRAM 16B7 listing (reseller)](https://www.manomano.co.uk/p/16mm-32-ton-grade-80-fram-single-master-link-16b7-g80-chain-lifting-gear-en1677-4-27152246), [FRAM 22B7 listing (reseller)](https://www.manomano.co.uk/p/22mm-72-ton-grade-80-fram-single-master-link-22b7-g80-chain-lifting-gear-en1677-4-27155229) | "B7" code pattern; search snippets only (pages returned 403) |

# Sources not reached

- **EN 13414-1, EN 13411-5, EN 1677-4 full texts** (paid). The EN 13411-5 grip-count tables (A.2, B.2) and any explicit EN 13414-1 clause on grips were not seen.
- **ASME B30.9** text (paid; used OSHA's restatement instead).
- **LEEA**: only COPSULE 15.5.4 reached; no other LEEA guidance on grips found.
- **Gunnebo** clip tables (none found), **Gunnebo G8** master link tables, **Pewag G8 chain** master link tables, **RUD**, **Columbus McKinnon** master link pages (404), **Green Pin** master link pages (404).
- **FRAM** catalogue or site (not found); the reseller pages for FRAM links returned 403, and liftingequipmentstore.com (which lists 16B7 / 20B7 / 22B7) returned 429.
- **Stainless steel clip** tables (none found).
- **Singapore** rules on clipped slings (not searched in this note).
