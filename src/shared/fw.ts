/** One Fabrication Worksheet as saved in a version snapshot. Terms follow CONTEXT.md. */
export type TestTick = "momTest" | "inHouseTest" | "supplierItems" | "tagOnly";

export const TEST_TICKS: { key: TestTick; label: string }[] = [
  { key: "momTest", label: "MOM Test" },
  { key: "inHouseTest", label: "In-House Test" },
  { key: "supplierItems", label: "Supplier Item(s)" },
  { key: "tagOnly", label: "Tag Only" },
];

export interface SlingDraft {
  /** Free-text description until the drawing modes exist. */
  description: string;
  quantity: string;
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

export interface FwVersionInfo {
  version: number;
  savedAt: string;
  note: string;
}

export interface FwDetail extends FwSummary {
  data: FwData;
  versions: FwVersionInfo[];
}
