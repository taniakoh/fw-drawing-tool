# Standard rigging rules for wire rope and chain slings

Research for [#3](https://github.com/taniakoh/fw-drawing-tool/issues/3). Terms follow `CONTEXT.md` (Fabrication Worksheet, Leg, Finished length, Cut length, Termination, Ferrule, Add-on, Grade, Materials list).

Each section marks what is **Standard** (set by a standard, a regulator or a manufacturer's rating table, so the tool can enforce or suggest it) and what is **Shop rule** (each sling shop decides; becomes a question for C&C's technical manager). Where I could not reach the primary text, it says so.

## Summary

- **Cut length is a shop rule.** No standard or catalogue publishes "rope to cut per termination". Standards only fix the eye geometry (soft eye length at least 15 d is common practice), the finished-length tolerance (2 d or 1 %) and the minimum free rope between ferrules (20 d). C&C's four samples fit "eye length 15 d + ferrule about 4.5 d per eye, round the total up to whole metres" in three of four cases; the 500 mm soft-eye case fits "2 × eye length per eye". The tool needs C&C's own table.
- **Finished length** is measured bearing point to bearing point (EN 13414-1), which matches the FW's finished length for wire rope. **Not for chain:** C&C measure a chain leg over the chain only (20 Dec 2026, [#98](https://github.com/taniakoh/fw-drawing-tool/issues/98)); see `CONTEXT.md`.
- **Ferrules** follow EN 13411-3. In practice the ferrule size number equals the nominal rope diameter, with maker-specific exceptions. Ferrule length is about 4.5 d (P type) or 5 to 6 d (PK type, tapered).
- **Thimbles**: EN 13411-1 (plate thimbles for slings, ropes 8 to 60 mm), EN 13411-9 (solid thimbles; replaced DIN 3091), DIN 6899 (light/medium/heavy thimbles), ISO 2262 (nominal size = rope diameter; use the next size up for odd rope sizes). JIS B2802 not reached.
- **Masterlinks** are picked from the maker's table by grade, chain size and number of legs (e.g. Crosby A-342, A-1343). Master link WLL must be at least the sling's WLL. 3- and 4-leg slings take a masterlink assembly (master link plus two intermediate links).
- **Chain**: G80 (EN 818-4) and G100 (makers rate it EN 818-4 + 25 %). Fittings must be the same grade and size as the chain. Design factor 4:1 for chain, 5:1 for wire rope slings.
- **WLL by legs and angle** (EN 818-4 and EN 13414-1 use the same leg factors): 1 leg ×1; 2 legs ×1.4 (0 to 45° from vertical) or ×1.0 (45 to 60°); 3 and 4 legs ×2.1 or ×1.5; over 60° not allowed; choke hitch ×0.8.
- **"MOM Test"** almost certainly means the statutory test and examination of lifting gear by a MOM Authorised Examiner (AE) under the WSH (General Provisions) Regulations, who issues the certificate and registers the gear with MOM. Since 12 Sep 2025 re-examination is every 12 months and may be done by a competent person, but the first registration test is still by an AE.

## 1. Cut length per termination

### Standard

- **Length definition.** Sling length is "measured between the bearing points of the sling" (endless: circumference). EN 13414-1, as reproduced by [Certex UK](https://www.certex.co.uk/steel-wire-rope-sling-properties) and [Mennens](https://www.mennens.nl/en/lifting-knowhow/file-steel-wire-rope/technical-specifications-of-wire-rope-slings). This is the FW's **Finished length** for wire rope; for chain C&C measure the chain only (#98).
- **Soft eye size.** Peripheral length of a soft eye at least 4 rope lay lengths (EN 13414-1, via Certex UK). Eye length h at least 15 d is stated as Certex's and Mennens' own standard practice, and the Talurit T/TKH ferrule datasheet says h must be at least 15 × D ([Talurit datasheet listing, Certex](https://www.certex.dk/en/lifting-equipment/steel-wire-ropes-and-accessories/wire-rope-clips/ferrule-tkh-talurit-r-p424506); the datasheet PDF itself returned 404 when fetched, the rule is from the search extract). A US catalogue figure is 8 d wide × 16 d long.
- **Minimum free rope** between the inner ends of ferrules: 20 d (ferrule-secured), 15 d (spliced); endless: 3 × pressed ferrule length (Certex UK, Mennens, citing EN 13414-1).
- **Length tolerance** (whichever is greater): ferrule-secured single leg ±2 d or ±1 %; multi-leg, each leg ±2 d or ±1 %, leg-to-leg difference 1.5 d or 0.5 %; matched sets 1 d or 0.5 %; spliced ±4 d or ±2 % (Certex UK, Mennens).
- **Ferrule length** (approximate): P ferrule (cylindrical) about 4.5 d long, 2 d across; PK ferrule (cylindrical/conical, i.e. tapered) about 5 to 6 d long (Certex UK).
- **Spelter sockets** (Crosby G-416 open / G-417 closed): efficiency 100 % of rope catalogue strength; for strand with few wires the socket basket must be at least 5 × strand diameter or 50 × wire diameter ([Crosby G-417 catalogue page 194](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/194.pdf)). Overall socket length for a 20 to 22 mm rope G-417 is 226 mm, for 24 to 26 mm 254 mm (column A, same page). The bearing point is the pin, so the socket's pin-to-mouth length is inside the finished length and the rope inside the basket (the broomed end) is extra.

### Not found

- No standard, LEEA note or maker publishes a **cut-length allowance per termination**. The Crosby wire rope termination manual (which has worked examples such as total rope for a Flemish eye) was too large to fetch; the search extract only shows one inch-based example.
- **Fused and tapered** ends: makers describe them as welding the end so it cannot unravel ([Unirope](https://www.unirope.com/?p=2805)); no length allowance published.

### What C&C's samples imply (Shop rule)

Allowance = cut length − (legs × finished length), per termination end:

| Sample | Ends | Extra rope | Per end | Per end in d |
|---|---|---|---|---|
| 20 mm, 2 × 4 m → 10 m | 4 | 2.0 m | 500 mm | 25 d |
| 26 mm, 4 × 6 m, 500 mm soft eyes → 32 m | 8 | 8.0 m | 1,000 mm | 38 d (= 2 × eye length) |
| 16 mm, 8 × 2 m → 21 m | 16 | 5.0 m | 312 mm | 19.5 d |
| 24 mm, 2 × 6 m + 2 × 8.5 m → 33 m | 8 | 4.0 m | 500 mm | 21 d |

A rule of **15 d eye + 4.5 d ferrule = 19.5 d per eye, total rounded up to the whole metre** gives: 20 mm → 9.56 → 10 m (match); 16 mm → 20.99 → 21 m (match); 24 mm → 32.74 → 33 m (match). Geometrically this makes sense: one side of the eye is already inside the finished length, so the extra rope is the return side (about h) plus the tail through the ferrule.

The 26 mm sample does not fit: 500 mm eye + about 117 mm ferrule per eye gives about 29 m, but C&C cut 32 m, i.e. 2 × eye length per eye. Either C&C allows the whole eye loop, or "500 mm" is measured differently, or extra was added for safety. These are questions for the technical manager.

### Questions for the technical manager

1. What allowance per termination do you use, by type (soft eye, thimble eye, solid thimble, closed/open spelter socket, fused & tapered plain / with nut / with padeye / with loop, seizing, plain), and does it depend on rope diameter?
2. For a standard soft eye, what eye length do you make (15 d?) and is the allowance "eye length + ferrule" or "2 × eye length"?
3. When the customer specifies an eye length (e.g. 500 mm), how is the allowance worked out?
4. Is the starred cut length rounded up to the whole metre, per leg or per FW total per size?
5. For spelter sockets, how much rope goes into the basket (basket length? plus a seizing margin?), and is the socket's length subtracted from the finished length?
6. Is any extra added for waste/cutting per leg?

## 2. Ferrule sizing (EN 13411-3)

### Standard

- EN 13411-3 ("Terminations for steel wire ropes – Safety – Part 3: Ferrules and ferrule-securing") covers ferrule-securing of Flemish and turn-back eyes and endless loops, ferrules of non-alloy carbon steel and aluminium, type testing and quality control. Annex A specifies one design of aluminium turn-back eye ferrule, with unpressed ferrule dimensions and "matching wire rope to ferrule" ([SIST EN 13411-3:2023 preview](https://cdn.standards.iteh.ai/samples/71256/46e34ca196604a4ca77d4e76c1b91a63/SIST-EN-13411-3-2023.pdf)). The full dimension table is in the paid standard.
- Talurit T/TKH ferrule dimensions come from EN 13411-3 Table A.1; sizes 46, 50, 54 and 58 are outside the standard ([Certex Talurit TKH page](https://www.certex.dk/en/lifting-equipment/steel-wire-ropes-and-accessories/wire-rope-clips/ferrule-tkh-talurit-r-p424506)).
- Choice depends on the **measured** rope diameter and the rope's construction and core: in some cases the ferrule matching the rope size, in others the next size up (Talurit datasheet, via search extract).
- Ferrule-secured termination efficiency factor K_T = 0.9 (spliced 0.8) in the EN 13414-1 WLL formula (Certex UK, Mennens).

### Shop rule / to confirm

- Whether C&C uses ferrule size = rope diameter by default, and which brand (Talurit, other) and material (aluminium vs steel for stainless or high-temperature slings).
- Whether a thimble eye or solid thimble also takes one ferrule (yes for a turn-back eye; the tool counts one ferrule per eye termination, per `CONTEXT.md`).

## 3. Thimble sizing

### Standard

- **EN 13411-1**: plate thimbles for steel wire rope slings, six or eight strand ropes 8 to 60 mm to EN 12385-4; excludes reeving and solid thimbles ([BSI](https://knowledge.bsigroup.com/products/terminations-for-steel-wire-ropes-safety-thimbles-for-steel-wire-rope-slings), [GlobalSpec](https://standards.globalspec.com/std/1187328/en-13411-1)).
- **EN 13411-9:2021**: solid thimbles. It replaced **DIN 3091** ("Thimbles; solid thimbles for wire ropes", 1988, withdrawn) ([DIN](https://www.din.de/en/wdc-beuth:din21:1408561), [DIN Media EN 13411-9](https://www.dinmedia.de/en/standard/en-13411-9/340686406)).
- **DIN 6899** (1987-12, current): light, medium and heavy thimbles for stranded wires, wire ropes and fibre ropes ([DIN Media](https://www.dinmedia.de/en/standard/din-6899/7372198)). Form A/B tables seen only on supplier pages.
- **ISO 2262**: thimble nominal size = rope diameter (4 to 63 mm in 1972 edition); for intermediate rope sizes use the next larger thimble ([ISO 2262:1972 preview](https://cdn.standards.iteh.ai/samples/7078/2e2666d08a9f4515926c0399b7a09b13/ISO-2262-1972.pdf)).
- **JIS B2802**: not reached (no public text found). Suppliers sell "JIS type" thimbles by rope size.

### Shop rule / to confirm

- Which thimble standard C&C stocks by default (JIS, DIN 6899 A/B, EN 13411-1), and whether the thimble size is always the rope size (next size up for odd sizes).
- When a thimble is upsized to fit a shackle or hook pin.

## 4. Masterlinks and masterlink assemblies

### Standard (maker tables)

- Crosby A-342 alloy master links list, per link size, the G100 and G80 chain size for a **single-leg** and **double-leg** sling, e.g. 22 mm link: G100 single leg 10/13 mm, G80 double leg 3/8 in (10 mm); 26 mm link: G100 single leg 13/16 mm. Design factor 5:1 for wire rope and synthetic slings; chain slings 4:1 ([Kito Crosby A-342](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_132.pdf)).
- Crosby A-1343 G100 welded master link table does the same with WLL 3.2 to 125 t (same source family, [page 130](https://kitocrosby.com/wp-content/uploads/2026/04/05_Master-Links_MET_130.pdf)).
- Master link WLL must be at least the whole sling assembly's WLL; on 3- and 4-leg slings each intermediate link must have a WLL of at least 1.6 × the leg it carries (Mennens, EN 13414-1 practice).
- 3- and 4-leg slings use a **masterlink assembly** (master link + two intermediate links); Gunnebo's 3-leg and 4-leg tables use the same master link for both ([Gunnebo via Crosby catalogue p. 147](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en/147.pdf)).
- Crosby rates master links for one leg or the resultant of multiple legs at included angle ≤ 120°.
- **Wire rope masterlink tables**: Pewag's, by rope size and leg count, are in `clips-and-masterlinks.md` (Part 2). While a masterlink's size is blank, the tool suggests a bar size and WLL from Pewag (wire rope) or Crosby A-344 / A-347 (alloy chain), naming the table (#63). It doesn't fill the size: C&C's own codes aren't confirmed.

### Questions for the technical manager

- Which master link brand/table does C&C use for wire rope slings, and does the tool pick the link from leg count + rope size, or does the requestor pick?
- Is a 2-leg sling given a single master link and a 3/4-leg always a masterlink assembly?

## 5. Chain grades and matching fittings

### Standard

- **G80**: EN 818-2 chain, EN 818-4 slings, design factor 4:1. **G100**: not an EN grade; makers rate it "EN 818-4:2008 WLL + 25 %" ([Gunnebo tables in Crosby catalogue p. 391](https://www.thecrosbygroup.com/wp-content/uploads/catalog/2022/en-US/391.pdf)).
- Single-leg WLL in tonnes (Gunnebo, same page):

| Chain mm | 6 | 7 | 8 | 10 | 13 | 16 | 18 | 20 | 22 | 26 | 32 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| G80 | 1.12 | 1.5 | 2.0 | 3.15 | 5.3 | 8.0 | 10 | 12.5 | 15 | 21.2 | 31.5 |
| G100 | 1.4 | 1.9 | 2.5 | 4.0 | 6.7 | 10 | 12.5 | 16 | 19 | 26.2 | 40 |

- Fittings (hammerlock/connecting links, clevis hooks, grab hooks, master links) must match the chain's **grade and size**; makers sell them by chain size, marked with grade (e.g. Gunnebo C-grab, clevis safety hook GBK, latch hook EGKN, master link MF in the 3/4-leg tables on Crosby p. 147). The EN series for G8 components is EN 1677 (not fetched; titles from general knowledge).
- **Chain leg length**: Gunnebo lists a "total components length" (e.g. 13 mm 3-leg with safety hooks 604 mm). Where a sling's length includes its fittings, the cut chain length = that length − components length; it is not "plus an allowance" as with wire rope. **C&C's finished length doesn't include them** ([#98](https://github.com/taniakoh/fw-drawing-tool/issues/98)), so don't subtract the fittings from the length on an FW.
- Choke hitch: reduce WLL by 20 %. Do not galvanise or acid-treat G80/G100 chain ([Weissenfels G8/G10 sheet](https://cdn.shopify.com/s/files/1/1145/4164/files/Grade-8-10-Chain-Slings-2.pdf)).

### Questions for the technical manager

- Which grades and brands C&C stocks (G80, G100, both?), and whether a G80 fitting may ever go on G100 chain (standard answer: no, derate to the lower grade).
- ~~Does C&C cut chain to finished length minus fitting length, and which fittings' lengths does it use?~~ Superseded by #98: the finished length is the chain only. Still open: is a shortening clutch inside it?
- Hammerlock or clevis connection at the top: which is default?

## 6. WLL by leg count and angle

### Standard

Same leg factors in EN 818-4 (chain) and EN 13414-1 (wire rope, factor K_L) (Certex UK; Gunnebo p. 391). Angle β is measured from the vertical (included angle = 2β).

| Sling | β 0–45° (included ≤ 90°) | β 45–60° (included 90–120°) |
|---|---|---|
| 1 leg straight | 1 | – |
| 1 leg choked | 0.8 | – |
| 2 legs | 1.4 | 1.0 |
| 3 and 4 legs | 2.1 | 1.5 |
| Endless straight / choked / basket (wire rope) | 2 / 1.6 / 4 | – |

- Over 60° from vertical is not allowed; under 15° is unstable (Weissenfels).
- WLLs assume legs equally loaded. If not: treat a 2-leg as 1-leg and a 3/4-leg as 2-leg (Gunnebo p. 391).
- Wire rope: WLL = F_min × K_T × K_L / (5 × g), K_T 0.9 ferrule / 0.8 splice (Certex UK, Mennens).
- Temperature: wire rope and G80/G100 no reduction −40 to 200 °C, −10 % to 300 °C, −25 % to 400 °C, not above 400 °C (Certex UK, Weissenfels).

### Shop rule

- Whether the FW states WLL at one angle (e.g. 0–45° / "at 60° included") and how C&C rounds it on the tag.

## 7. "MOM Test" (Singapore)

### Standard (regulator)

- MOM defines **lifting gear** as "any chain, rope, chain sling, webbing sling, rope sling, ring, hook, shackle, swivel or eyebolt", plus personnel cages/platforms on a crane load line ([MOM factsheet, Aug 2025](https://www.mom.gov.sg/-/media/mom/documents/press-releases/2025/annex-a---factsheet-on-updated-lifting-equipment-test-and-examination-requirements.pdf)). Slings C&C builds are lifting gear.
- Before **first registration** (or re-registration on change of owner), lifting equipment gets a visual examination, functional and overload test by an **Authorised Examiner** (a PE approved by MOM). Overload test is normally 125 % of SWL, or as a WSH circular or Singapore Standard states ([MOM circular MOM/OSHD/2025-05](https://www.iac.gov.sg/-/media/mom/documents/safety-health/circulars/2025/circular-20250829-test-and-examination-requirements-for-lifting-equipment.pdf)). The AE registers the gear with MOM ([MOM: register lifting equipment](https://www.mom.gov.sg/workplace-safety-and-health/lifting-equipment/register-lifting-equipment)).
- From **12 Sep 2025**: lifting gear re-examination every **12 months** (personnel cages 6 months), by an AE **or** a competent person the occupier appoints (manufacturer/supplier rep, SAC-accredited inspection body, trained lifting supervisor; a rigger/signalman alone does not qualify). No periodic overload tests. The competent person's form records the LG registration no., serial no., SWL, details of the first AE test and next date ([MOM FAQ](https://www.iac.gov.sg/-/media/mom/documents/safety-health/circulars/2025/faq-for-circular-test-and-examination-requirements-le.pdf)).
- So "MOM Test" on an FW most likely = "have an AE test, certify and register this sling with MOM", as opposed to only C&C's own proof test and maker's certificate.

### Questions for the technical manager

- What are the FW's test ticks exactly (e.g. "MOM Test", "Proof load test", "Cert only")? What load factor does C&C's in-house proof test use for wire rope and chain slings (EN practice is often 2 × WLL; not verified here)?
- Does "MOM Test" change the materials list (e.g. extra tag, registration plate) or only the paperwork?

## 8. Wire rope clips (clipped eyes)

A clipped eye is a thimble eye held with wire rope clips instead of a ferrule (CONTEXT.md, Clipped eye). The tool puts the clip table's count on each eye, by rope size, and checks a count below it (#61).

### Standard (maker tables)

- Clip makers publish, per rope size, the minimum number of clips, the length of rope turned back and the nut torque. The tables, and whether clips belong on lifting slings at all, are in `clips-and-masterlinks.md` (Part 1). The tool uses its combined table (section 1.2).

### Questions for the technical manager

- Does C&C follow Crosby (2 clips below 13mm) or Green Pin (3 clips from 8mm)? The tool uses the higher, Green Pin's. More questions are at the end of `clips-and-masterlinks.md`.
- Does a clipped eye's turned-back rope go into the cut length, and how much?
- When are drop forged clips used rather than GALVD (rope size, load, customer ask)?

## Sources not reached

- Paid standard texts: EN 13414-1, EN 13411-1/-3/-9, EN 818-4, EN 1677, DIN 6899, JIS B2802.
- Crosby wire rope termination manual (file over 10 MB); Talurit datasheet PDF (404); LEEA COPSULE (not fetched).
- Any published per-termination cut-length table.
