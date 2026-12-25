/** One Fabrication Worksheet as saved in a version snapshot. Terms follow CONTEXT.md. */
import type { SlingDrawing } from "./sling.js";

export type TestTick = "momTest" | "inHouseTest" | "supplierItems" | "tagOnly";

export const TEST_TICKS: { key: TestTick; label: string }[] = [
  { key: "momTest", label: "MOM Test" },
  { key: "inHouseTest", label: "In-House Test" },
  { key: "supplierItems", label: "Supplier Item(s)" },
  { key: "tagOnly", label: "Tag Only" },
];

/** An FW holds at most four slings: they share one A4 page (halves for two, quarters for three or four). */
export const MAX_SLINGS = 4;

export interface SlingDraft {
  /** The description line printed for this sling. */
  description: string;
  quantity: string;
  /** The drawing, once the sling has been started in Guided. */
  drawing?: SlingDrawing | null;
}

export interface FwData {
  date: string;
  doNo: string;
  customer: string;
  requiredBy: string;
  requiredTime: string;
  ticks: Record<TestTick, boolean>;
  slings: SlingDraft[];
  requestor: string;
}

export function emptyFw(today: string): FwData {
  return {
    date: today,
    doNo: "",
    customer: "",
    requiredBy: "",
    requiredTime: "",
    ticks: { momTest: false, inHouseTest: false, supplierItems: false, tagOnly: false },
    slings: [{ description: "", quantity: "" }],
    requestor: "",
  };
}

export interface FwSummary {
  id: number;
  doNo: string;
  customer: string;
  currentVersion: number;
  updatedAt: string;
}

/** A row on the FW list. */
export interface FwListRow extends FwSummary {
  /** The required-by date in the current version ("2026-09-17"), or "" if none was keyed in. */
  requiredBy: string;
}

export interface FwVersionInfo {
  version: number;
  savedAt: string;
  note: string;
  /** when this version was last printed; absent if it never was */
  printedAt?: string;
}

export interface FwDetail extends FwSummary {
  data: FwData;
  versions: FwVersionInfo[];
}
