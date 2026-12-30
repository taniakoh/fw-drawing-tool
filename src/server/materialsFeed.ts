import { and, desc, eq } from "drizzle-orm";
import { slingLetter, type FwData, type SlingDraft } from "../shared/fw.js";
import { materialItems, slingCount, type MaterialItem } from "../shared/sling.js";
import { COLOR, escapeXml, excelDay, excelMoment, excelTime, FORMAT, linkedWorkbook, REFRESH_MINUTES, type Cell, type Column, type Kind, type Look } from "./linkedWorkbook.js";
import type { Db } from "./repo.js";
import { fws, fwVersions } from "./schema.js";

/** The columns of the linked Excel sheet. Staff's formulas go by their place, so add new ones at the end (ADR 0004). */
export const MATERIAL_COLUMNS: Column[] = [
  { name: "Required by", width: 13, kind: "date" },
  { name: "Required time", width: 14, kind: "time" },
  { name: "D/O No.", width: 14 },
  { name: "Customer", width: 26 },
  { name: "Sling", width: 7 },
  { name: "Item", width: 40 },
  { name: "Size", width: 12 },
  { name: "Quantity", width: 10, kind: "number" },
  { name: "Unit", width: 7 },
  { name: "Flag", width: 46 },
  { name: "FW date", width: 12, kind: "date" },
  { name: "FW", width: 9 },
  { name: "Version", width: 8, kind: "number" },
  { name: "Last refreshed", width: 17, kind: "moment" },
];

const TYPED_ONLY = "Typed line only: no materials listed";

/** What to look at before drawing the item from stock: "Not on list, no size". */
function flagOf(m: MaterialItem, { drawing, quantity }: SlingDraft): string {
  // a drawing needs a leg to be one: without it the app says the sling isn't finished, and it doesn't print
  const finished = drawing?.finished && drawing.graph.legs.length > 0;
  const flags = [
    !finished && "drawing not finished", m.notStock && "not on list", m.noType && "no type", m.size === "" && "no size", m.noLength && "no length",
    slingCount(quantity) === null && "no sling quantity (counted as 1)",
  ].filter(Boolean).join(", ");
  return flags.charAt(0).toUpperCase() + flags.slice(1);
}

/** The sling's flag, with any date on its FW that is filled in but can't be right: its cell is blank, so the flag says why. */
function withDates(flag: string, { date, requiredBy }: FwData): string {
  const wrong = [
    requiredBy && excelDay(requiredBy) === null && "check Required by date",
    date && excelDay(date) === null && "check FW date",
  ].filter(Boolean);
  const all = [flag, ...wrong].filter(Boolean).join(", ");
  return all.charAt(0).toUpperCase() + all.slice(1);
}

/** What to list for a sling: nothing until Guided is finished. A Custom drawing counts as it stands, even before it has a leg. */
const itemsOf = ({ drawing: d, quantity }: SlingDraft): MaterialItem[] =>
  d && (d.source !== "guided" || d.finished) ? materialItems(d.graph, quantity) : [];

/**
 * The Materials list of every saved FW's latest version, newest FW first: a row per item of each sling. An FW that
 * can't be read gets one row saying so, so it never holds up the others. Every row says when it was pulled (`now`):
 * if the server can't be reached the old rows stay in Excel, and only that shows their age.
 */
export function materialRows(db: Db, now = new Date()): Cell[][] {
  const refreshedAt = excelMoment(now);
  const saved = db
    .select({ id: fws.id, version: fws.currentVersion, doNo: fws.doNo, customer: fws.customer, data: fwVersions.data })
    .from(fws)
    .innerJoin(fwVersions, and(eq(fwVersions.fwId, fws.id), eq(fwVersions.version, fws.currentVersion)))
    .orderBy(desc(fws.id))
    .all();
  return saved.flatMap((f) => {
    /** A row in the order of MATERIAL_COLUMNS. An FW that can't be read has no data to take dates from. */
    const row = (data: Partial<FwData>, sling: string, flag: string, m?: MaterialItem): Cell[] => [
      excelDay(data.requiredBy), excelTime(data.requiredTime), f.doNo, f.customer, sling,
      m?.name ?? "", m?.size ?? "", m?.amount ?? null, m?.unit ?? "", flag,
      excelDay(data.date), `FW-${f.id}`, f.version, refreshedAt,
    ];
    try {
      const data = JSON.parse(f.data) as FwData;
      return data.slings.flatMap((s, i) => {
        const items = itemsOf(s);
        if (!items.length) {
          // a sling that is only typed words, such as a tag-only job, is complete without a drawing
          const typed = !s.drawing && s.description.trim() !== "";
          return [row(data, slingLetter(i), withDates(typed ? TYPED_ONLY : "No finished drawing", data))];
        }
        return items.map((m) => row(data, slingLetter(i), withDates(flagOf(m, s), data), m));
      });
    } catch {
      return [row({}, "", "This FW can't be read: its materials are missing here")];
    }
  });
}

const at = (name: string) => MATERIAL_COLUMNS.findIndex((c) => c.name === name);
const [FLAG, FW] = [at("Flag"), at("FW")];
/** How each row looks: shaded if its Flag is something to check, with a stronger line above where the next FW starts. */
export const rowLooks = (rows: Cell[][]): Look[] =>
  rows.map((r, i) => ({ warn: r[FLAG] !== "" && r[FLAG] !== TYPED_ONLY, first: r[FW] !== rows[i - 1]?.[FW] }));

/** Every cell says its own fill and line, plain ones too: rows move on a refresh, and must not keep the look of the row before. */
const lookCss = ({ warn, first }: Look) =>
  `background:${warn ? COLOR.warn : COLOR.plain};border-top:${first ? `1.0pt solid ${COLOR.groupLine}` : `.5pt solid ${COLOR.line}`}`;

/** How the page tells Excel to show a cell. Text (`\@`) is never read as a date or a formula; dates are sent as numbers, so no computer's regional settings can swap day and month. */
const formatCss = (kind: Kind) => (kind === "number" ? "" : `mso-number-format:"${FORMAT[kind].replace(/[@/:]/g, "\\$&")}";`);

/** The page the linked workbook pulls: one table. Its look is sent here, so it can change without staff downloading the file again. */
export function materialsPage(rows: Cell[][]): string {
  const looks = rowLooks(rows);
  const td = (v: Cell, c: Column, look: Look) => `<td style='${formatCss(c.kind ?? "text")}${lookCss(look)}'>${escapeXml(String(v ?? ""))}</td>`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>FW materials</title></head><body><table>
<tr>${MATERIAL_COLUMNS.map((c) => `<th style='background:${COLOR.head};color:${COLOR.headInk};font-weight:bold;text-align:left'>${escapeXml(c.name)}</th>`).join("")}</tr>
${rows.map((r, n) => `<tr>${r.map((v, i) => td(v, MATERIAL_COLUMNS[i]!, looks[n]!)).join("")}</tr>`).join("\n")}
</table></body></html>`;
}

export const materialsWorkbook = (rows: Cell[][], url: string) => linkedWorkbook({
  url, rows, looks: rowLooks(rows), columns: MATERIAL_COLUMNS,
  about: [
    { title: "Materials of every saved FW" },
    `The Materials sheet is linked to the FW tool at ${url}. It shows each FW's latest saved version.`,
    `It updates when you open this file, every ${REFRESH_MINUTES} minutes while it is open, and when you click Data > Refresh All.`,
    "The Last refreshed column says when this file last got its rows from the FW tool, not when an FW was changed. If that is long ago, the updates have stopped and the rows may be old.",
    "A shaded row has something to check first: the Flag column says what. A darker line shows where the next FW starts.",
    "",
    { title: "How to find something" },
    "1. Open the Materials sheet: click its name at the bottom of the window.",
    "2. If you are showing only some rows, bring every row back first (step 3 of the next list). Find doesn't look in hidden rows.",
    "3. Hold Ctrl and press F. Type a D/O No., customer, item or size, then click Find All.",
    "4. Click a line in the results to go to that row.",
    "",
    { title: "How to show only one customer" },
    "1. On the Materials sheet, click any cell in the table. Hold Ctrl and Shift and press L. A small arrow appears on each heading.",
    "2. Click the arrow on Customer, type the name in the search box, then click OK. The other rows are hidden, not deleted.",
    "3. To see every row again, hold Ctrl and Shift and press L once more.",
    "The rows can change when the file updates. If something looks missing, do step 3 to bring every row back, then start again.",
    "",
    { title: "Keeping it working" },
    "If Excel shows a yellow bar when you open the file, click Enable Editing, then Enable Content. Until then the rows don't update.",
    "Don't type on the Materials sheet, or beside its rows: the next update writes over it, and rows move when FWs are added.",
    "Add your own sheets for notes and formulas. Updates never write on them.",
    "In formulas, look rows up by their FW number, for example with SUMIFS. Don't point at one cell, such as =Materials!C2: after the next update that row may belong to another FW.",
    "It works only where this computer can reach the FW tool. If it can't, the last rows stay.",
    "If it never updates on this computer, open the FW tool here in a browser and download the file again.",
  ],
});
