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
  /** The Printed line: words kept with this sling. The wording Guided wrote stays off the paper; the requestor's own prints (#95). */
  description: string;
  quantity: string;
  /** The drawing, once the sling has been started in Guided. */
  drawing?: SlingDrawing | null;
}

/** The letter a sling goes by, from its place on the FW: 0 is "A". */
export const slingLetter = (i: number) => String.fromCharCode(65 + i);

/** Whether a sling is drawn: finished, with a leg to show for it. Custom can be marked Done with nothing drawn, which prints nothing. */
export const isDrawn = ({ drawing }: SlingDraft): boolean => !!drawing?.finished && drawing.graph.legs.length > 0;

/**
 * The slings whose drawing doesn't print, by their place on the FW: the printed page leaves out a Guided drawing until
 * it is finished, and one with nothing drawn. A sling that is only typed text has no drawing to miss.
 */
export const unfinishedSlings = (slings: SlingDraft[]): number[] =>
  slings.flatMap((s, i) => {
    const d = s.drawing;
    const ok = d ? (d.source !== "guided" || d.finished) && d.graph.legs.length > 0 : s.description.trim() !== "";
    return ok ? [] : [i];
  });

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

/** A day as "2026-09-17" by this computer's own clock. (toISOString is UTC: before 8am in Singapore, still yesterday.) */
export function localDay(d = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** What a duplicate starts with: the slings, customer, tests and requestor. The D/O No. and dates belong to the old order,
 *  so the copy is dated today and the rest is keyed in again. */
export function copyOfFw(data: FwData, today: string): FwData {
  return { ...data, date: today, doNo: "", requiredBy: "", requiredTime: "" };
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
  /** What is on it, in words: see `slingsInWords`. */
  slings: string;
}

/**
 * The orders the FW list can be in. "due": what is required next comes first, from today on; dates already past follow,
 * latest first, as an FW isn't marked when it's done. Blank dates and customers always go last.
 */
export const FW_SORTS = ["saved", "savedOldest", "due", "dueLatest", "customer", "customerZa"] as const;
export type FwSort = (typeof FW_SORTS)[number];

/** What is on an FW, for its row on the list: "2 slings: 4-leg wire, 4-leg chain", or "2-leg wire and chain" when
 *  Custom mixed them; one sling goes without the count. */
export function slingsInWords(slings: SlingDraft[]): string {
  const unfinished = unfinishedSlings(slings);
  const words = slings.map((s, i) => {
    const legs = s.drawing?.graph.legs ?? [];
    if (!legs.length) return s.description.trim() || "not drawn yet";
    const both = legs.some((l) => l.rope.material !== legs[0]!.rope.material);
    return `${legs.length}-leg ${both ? "wire and chain" : legs[0]!.rope.material}${unfinished.includes(i) ? " (in progress)" : ""}`;
  }).join(", ");
  return slings.length > 1 ? `${slings.length} slings: ${words}` : words.charAt(0).toUpperCase() + words.slice(1);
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
