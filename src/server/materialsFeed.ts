import { and, desc, eq } from "drizzle-orm";
import { slingLetter, type FwData, type SlingDraft } from "../shared/fw.js";
import { materialItems, slingCount, type MaterialItem } from "../shared/sling.js";
import { escapeXml, linkedWorkbook, REFRESH_MINUTES, type Cell, type Column } from "./linkedWorkbook.js";
import type { Db } from "./repo.js";
import { fws, fwVersions } from "./schema.js";

/** The columns of the linked Excel sheet. Staff's formulas go by their place, so add new ones at the end (ADR 0004). */
export const MATERIAL_COLUMNS: Column[] = [
  { name: "FW", width: 9 },
  { name: "Version", width: 8, numeric: true },
  { name: "D/O No.", width: 14 },
  { name: "Customer", width: 26 },
  { name: "Sling", width: 7 },
  { name: "Item", width: 40 },
  { name: "Size", width: 12 },
  { name: "Quantity", width: 10, numeric: true },
  { name: "Unit", width: 7 },
  { name: "Flag", width: 46 },
];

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

/** What to list for a sling: nothing until Guided is finished. A Custom drawing counts as it stands, even before it has a leg. */
const itemsOf = ({ drawing: d, quantity }: SlingDraft): MaterialItem[] =>
  d && (d.source !== "guided" || d.finished) ? materialItems(d.graph, quantity) : [];

/**
 * The Materials list of every saved FW's latest version, newest FW first: a row per item of each sling. An FW that
 * can't be read gets one row saying so, so it never holds up the others.
 */
export function materialRows(db: Db): Cell[][] {
  const saved = db
    .select({ id: fws.id, version: fws.currentVersion, doNo: fws.doNo, customer: fws.customer, data: fwVersions.data })
    .from(fws)
    .innerJoin(fwVersions, and(eq(fwVersions.fwId, fws.id), eq(fwVersions.version, fws.currentVersion)))
    .orderBy(desc(fws.id))
    .all();
  return saved.flatMap((f) => {
    const about = [`FW-${f.id}`, f.version, f.doNo, f.customer];
    const onlyFlag = (sling: string, flag: string): Cell[] => [...about, sling, "", "", null, "", flag];
    try {
      return (JSON.parse(f.data) as FwData).slings.flatMap((s, i) => {
        const items = itemsOf(s);
        if (!items.length) return [onlyFlag(slingLetter(i), "No finished drawing")];
        return items.map((m) => [...about, slingLetter(i), m.name, m.size, m.amount, m.unit, flagOf(m, s)]);
      });
    } catch {
      return [onlyFlag("", "This FW can't be read: its materials are missing here")];
    }
  });
}

/** The page the linked workbook pulls: one plain table. `\@` tells Excel a cell is text, so it never reads one as a date or a formula. */
export function materialsPage(rows: Cell[][]): string {
  const td = (v: Cell, c: Column) => (c.numeric ? `<td>${v ?? ""}</td>` : `<td style='mso-number-format:"\\@"'>${escapeXml(String(v ?? ""))}</td>`);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>FW materials</title></head><body><table>
<tr>${MATERIAL_COLUMNS.map((c) => `<th>${escapeXml(c.name)}</th>`).join("")}</tr>
${rows.map((r) => `<tr>${r.map((v, i) => td(v, MATERIAL_COLUMNS[i]!)).join("")}</tr>`).join("\n")}
</table></body></html>`;
}

export const materialsWorkbook = (rows: Cell[][], url: string) => linkedWorkbook({
  url, rows, columns: MATERIAL_COLUMNS,
  about: [
    "Materials of every saved FW",
    `The Materials sheet is linked to the FW tool at ${url}. It shows each FW's latest saved version.`,
    `It updates when you open this file, every ${REFRESH_MINUTES} minutes while it is open, and when you click Data > Refresh All.`,
    "If Excel shows a yellow bar when you open the file, click Enable Editing, then Enable Content. Until then the rows don't update.",
    "Don't type on the Materials sheet, or beside its rows: the next update writes over it, and rows move when FWs are added.",
    "Add your own sheets for notes and formulas. Updates never write on them.",
    "In formulas, look rows up by their FW number, for example with SUMIFS. Don't point at one cell, such as =Materials!C2: after the next update that row may belong to another FW.",
    "It works only where this computer can reach the FW tool. If it can't, the last rows stay.",
    "If it never updates on this computer, open the FW tool here in a browser and download the file again.",
  ],
});
