import type { FwData, SlingDraft } from "./fw.js";
import { layout, SAMPLE_SPECS, type Spec } from "./sling.js";

/** A sling as drawn in Guided and finished, from its sample answers; the description stays as a requestor typed it. */
const drawn = (description: string, quantity: string, spec: Spec): SlingDraft =>
  ({ description, quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });

/** Made-up FWs based on the four sample worksheets, for staging only. */
export const SAMPLES: Partial<FwData>[] = [
  {
    date: "2026-09-16", doNo: "09/0974", customer: "Singmar", requiredBy: "2026-09-17", requiredTime: "12:00",
    ticks: { momTest: false, inHouseTest: true, supplierItems: false, tagOnly: false },
    slings: [drawn("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr", "2 lengths", SAMPLE_SPECS.singmar)],
    requestor: "Terrence",
  },
  {
    date: "2026-09-16", doNo: "09/0953", customer: "SMS", requiredBy: "2026-09-16", requiredTime: "14:00",
    ticks: { momTest: false, inHouseTest: true, supplierItems: false, tagOnly: false },
    slings: [drawn("10mm (6x37 FC) galv, thimble eye one end, 6 mtr", "1 length", SAMPLE_SPECS.sms)],
    requestor: "Terrence",
  },
  {
    date: "2026-09-04", doNo: "EXPRESS", customer: "Ho Lee", requiredBy: "2026-09-05", requiredTime: "17:00",
    slings: [
      drawn("4-leg bridle on 45mm Gunnebo masterlink: 2 x 24mm x 6 mtr + 2 x 24mm x 8.5 mtr (6x36) IWRC galv", "1 set", SAMPLE_SPECS.holeeA),
      drawn("26mm x 6 mtr (6x36) IWRC galv, 500mm soft eye both ends", "4 lengths", SAMPLE_SPECS.holeeB),
    ],
  },
  {
    date: "2026-09-25", doNo: "09/1561", customer: "Altech", requiredBy: "2026-09-28", requiredTime: "11:00",
    ticks: { momTest: true, inHouseTest: false, supplierItems: true, tagOnly: false },
    slings: [
      drawn("4-leg 16mm (6x36 IWRC) galv, 25mm masterlink assembly, 4.75T bow shackles, 2 mtr", "2 sets", SAMPLE_SPECS.altechA),
      drawn("4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, clevis grab hook, clevis hook, 6 mtr", "1 set", SAMPLE_SPECS.altechB),
    ],
    requestor: "Terrence",
  },
  {
    // made up: the most one FW holds, so the A4 print shows quarters
    date: "2026-11-20", doNo: "11/2208", customer: "Made-up Marine", requiredBy: "2026-11-24", requiredTime: "10:00",
    ticks: { momTest: true, inHouseTest: false, supplierItems: false, tagOnly: false },
    slings: [
      drawn("4-leg 16mm (6x36 IWRC) galv, 25mm masterlink assembly, 4.75T bow shackles, 2 mtr", "2 sets", SAMPLE_SPECS.altechA),
      drawn("4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, clevis grab hook, clevis hook, 6 mtr", "1 set", SAMPLE_SPECS.altechB),
      drawn("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr", "2 lengths", SAMPLE_SPECS.singmar),
      drawn("4-leg bridle on 45mm Gunnebo masterlink: 2 x 24mm x 6 mtr + 2 x 24mm x 8.5 mtr (6x36) IWRC galv", "1 set", SAMPLE_SPECS.holeeA),
    ],
    requestor: "Terrence",
  },
];
