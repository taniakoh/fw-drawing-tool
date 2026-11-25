import type { Db } from "./repo.js";
import { createFw, listFws } from "./repo.js";
import { emptyFw, type FwData } from "../shared/fw.js";

/** Made-up FWs based on the four sample worksheets, for staging only. */
const SAMPLES: Partial<FwData>[] = [
  {
    date: "2026-09-16", doNo: "09/0974", customer: "Singmar", requiredBy: "2026-09-17", requiredTime: "12:00",
    ticks: { momTest: false, inHouseTest: true, supplierItems: false, tagOnly: false },
    slings: [{ description: "20mm (6x24 FC) galv, thimble eye both ends, 4 mtr", quantity: "2 lengths" }],
    requestor: "Terrence",
  },
  {
    date: "2026-09-16", doNo: "09/0953", customer: "SMS", requiredBy: "2026-09-16", requiredTime: "14:00",
    ticks: { momTest: false, inHouseTest: true, supplierItems: false, tagOnly: false },
    slings: [{ description: "10mm (6x37 FC) galv, thimble eye one end, 6 mtr", quantity: "1 length" }],
    requestor: "Terrence",
  },
  {
    date: "2026-09-04", doNo: "EXPRESS", customer: "Ho Lee", requiredBy: "2026-09-05", requiredTime: "17:00",
    slings: [
      { description: "4-leg bridle on 45mm Gunnebo masterlink: 2 x 24mm x 6 mtr + 2 x 24mm x 8.5 mtr (6x36) IWRC galv", quantity: "1 set" },
      { description: "26mm x 6 mtr (6x36) IWRC galv, 500mm soft eye both ends", quantity: "4 lengths" },
    ],
  },
  {
    date: "2026-09-25", doNo: "09/1561", customer: "Altech", requiredBy: "2026-09-28", requiredTime: "11:00",
    ticks: { momTest: true, inHouseTest: false, supplierItems: true, tagOnly: false },
    slings: [
      { description: "4-leg 16mm (6x36 IWRC) galv, 25mm masterlink assembly, 4.75T bow shackles, 2 mtr", quantity: "2 sets" },
      { description: "4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, clevis grab hook, clevis self-locking hook, 6 mtr", quantity: "1 set" },
    ],
    requestor: "Terrence",
  },
];

export function seedIfEmpty(db: Db) {
  if (listFws(db).length > 0) return;
  for (const s of SAMPLES) createFw(db, { ...emptyFw(s.date ?? ""), ...s }, "Sample");
}
