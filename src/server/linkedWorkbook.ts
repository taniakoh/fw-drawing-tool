import { crc32 } from "node:zlib";

/**
 * An .xlsx whose first sheet is linked to a page on this server: Excel pulls the page's table when the file opens,
 * every few minutes after, and on Data > Refresh All. It is written by hand (a zip of small XML files) so the link, a
 * web query, can go in it.
 */

export type Cell = string | number | null;
/** What a column holds: text unless it says otherwise. Dates and times are Excel's own numbers (`excelDay`, `excelTime`), shown as dates. */
export type Kind = "text" | "number" | "date" | "time" | "moment";
export interface Column { name: string; width: number; kind?: Kind }

/** How Excel shows each kind. Text keeps "11/2208" from being read as a date. */
export const FORMAT: Record<Kind, string> = { text: "@", number: "General", date: "dd/mm/yyyy", time: "hh:mm", moment: "dd/mm/yyyy hh:mm" };

const DAY_MS = 86_400_000;
/** 1 January 1970 as Excel counts days. */
const EPOCH = 25_569;
/**
 * "2026-09-17" as Excel counts days, or null if it isn't a day in the 2000s: a date box takes a year typed as "26" for
 * the year 26, which Excel can't show, and `Date` turns 30 February into 2 March.
 */
export function excelDay(day: unknown): number | null {
  if (typeof day !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) return null;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(day) ? d.getTime() / DAY_MS + EPOCH : null;
}
/** "14:30" as Excel counts times, a part of a day, or null if it isn't a time. */
export function excelTime(time: unknown): number | null {
  const m = typeof time === "string" ? /^([01]\d|2[0-3]):([0-5]\d)/.exec(time) : null;
  return m && (Number(m[1]) * 60 + Number(m[2])) / 1440;
}
/** A moment to the minute, by this computer's own clock. */
export const excelMoment = (d: Date) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / DAY_MS + EPOCH;

/** How often an open workbook asks for the latest rows. */
export const REFRESH_MINUTES = 5;
const LINKED_SHEET = "Materials";
/** The name Excel gives a query's cells; it ties the query to its range on the sheet. Never hidden: Excel then refuses to refresh it. */
const QUERY = "ExternalData_1";

/** XML can't hold most control characters: Excel would refuse the file. */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;
/** Text for XML or HTML. */
export const escapeXml = (s: string) =>
  s.replace(CONTROL, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${body}`;
const rels = (list: [id: string, type: string, target: string][]) =>
  xml(`<Relationships xmlns="${PKG}/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"/>`).join("")}</Relationships>`);
const override = ([part, type]: [string, string]) => `<Override PartName="/xl/${part}.xml" ContentType="${TYPE}.${type}+xml"/>`;

/** How a row looks: `warn` has something to check, `first` starts a new group and gets a stronger line above it. */
export interface Look { warn: boolean; first: boolean }
/** The sheet's colours, as in the app (DESIGN.md). The file and the page it pulls both use them, so a refresh doesn't change the look. */
export const COLOR = { head: "#003da5", headInk: "#ffffff", plain: "#ffffff", warn: "#fff4d6", line: "#e1e4e9", groupLine: "#59626e" };
const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`;

/** Cell styles, by their place in styles.xml: three fixed ones, a bare one for each kind, then each kind in each look. */
const STYLE = { none: 0, title: 1, head: 2 };
const KINDS: Kind[] = ["number", "text", "date", "time", "moment"];
const FORMAT_ID: Record<Kind, number> = { number: 0, text: 49, date: 164, time: 165, moment: 166 };
const LOOKS: Look[] = [{ warn: false, first: false }, { warn: false, first: true }, { warn: true, first: false }, { warn: true, first: true }];
const styleOf = ({ kind = "text" }: Column, look?: Look) =>
  3 + KINDS.indexOf(kind) + (look ? KINDS.length * (1 + LOOKS.findIndex((l) => l.warn === look.warn && l.first === look.first)) : 0);
const solid = (hex: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${argb(hex)}"/></patternFill></fill>`;
const lineAbove = (weight: string, hex: string) => `<border><top style="${weight}"><color rgb="${argb(hex)}"/></top></border>`;
const STYLES = [
  `<numFmts count="3">${(["date", "time", "moment"] as const).map((k) => `<numFmt numFmtId="${FORMAT_ID[k]}" formatCode="${FORMAT[k]}"/>`).join("")}</numFmts>`,
  `<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="${argb(COLOR.headInk)}"/><name val="Calibri"/></font></fonts>`,
  `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${solid(COLOR.head)}${solid(COLOR.plain)}${solid(COLOR.warn)}</fills>`,
  `<borders count="3"><border/>${lineAbove("thin", COLOR.line)}${lineAbove("medium", COLOR.groupLine)}</borders>`,
  `<cellStyleXfs count="1"><xf/></cellStyleXfs>`,
  `<cellXfs count="${3 + KINDS.length * (1 + LOOKS.length)}"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/>`,
  ...KINDS.map((k) => `<xf numFmtId="${FORMAT_ID[k]}" applyNumberFormat="1"/>`),
  ...LOOKS.flatMap((l) => KINDS.map((k) => `<xf numFmtId="${FORMAT_ID[k]}" fillId="${l.warn ? 4 : 3}" borderId="${l.first ? 2 : 1}" applyNumberFormat="1" applyFill="1" applyBorder="1"/>`)),
  `</cellXfs>`,
].join("");
const cell = (v: Cell, style: number) => {
  if (v === null || v === "") return `<c s="${style}"/>`;
  if (typeof v === "number") return `<c s="${style}"><v>${v}</v></c>`;
  return `<c s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(v)}</t></is></c>`;
};
const row = (cells: string[]) => `<row>${cells.join("")}</row>`;
/** "A" for column 1; a linked sheet has fewer than 26 columns. */
const letter = (n: number) => String.fromCharCode(64 + n);

/** A line on the About sheet: plain words, or a title in bold. */
export type AboutLine = string | { title: string };

export function linkedWorkbook({ url, columns, rows, looks, about }: { url: string; columns: Column[]; rows: Cell[][]; looks: Look[]; about: AboutLine[] }): Buffer {
  const sheet = [columns.map((c) => cell(c.name, STYLE.head)), ...rows.map((r, n) => r.map((v, i) => cell(v, styleOf(columns[i]!, looks[n]))))];
  const cols = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" style="${styleOf(c)}" customWidth="1"/>`).join("");
  const range = `${LINKED_SHEET}!$A$1:$${letter(columns.length)}$${sheet.length}`;
  const overrides: [string, string][] = [
    ["workbook", "sheet.main"], ["worksheets/sheet1", "worksheet"], ["worksheets/sheet2", "worksheet"],
    ["styles", "styles"], ["connections", "connections"], ["queryTables/queryTable1", "queryTable"],
  ];
  return zip([
    ["[Content_Types].xml", xml(`<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.map(override).join("")}</Types>`)],
    ["_rels/.rels", rels([["rId1", "officeDocument", "xl/workbook.xml"]])],
    ["xl/workbook.xml", xml(`<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="${LINKED_SHEET}" sheetId="1" r:id="rId1"/><sheet name="About" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="${QUERY}" localSheetId="0">${range}</definedName></definedNames></workbook>`)],
    ["xl/_rels/workbook.xml.rels", rels([["rId1", "worksheet", "worksheets/sheet1.xml"], ["rId2", "worksheet", "worksheets/sheet2.xml"], ["rId3", "styles", "styles.xml"], ["rId4", "connections", "connections.xml"]])],
    ["xl/worksheets/sheet1.xml", xml(`<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${sheet.map(row).join("")}</sheetData></worksheet>`)],
    ["xl/worksheets/_rels/sheet1.xml.rels", rels([["rId1", "queryTable", "../queryTables/queryTable1.xml"]])],
    ["xl/worksheets/sheet2.xml", xml(`<worksheet xmlns="${NS}"><cols><col min="1" max="1" width="110" customWidth="1"/></cols><sheetData>${about.map((t) => row([typeof t === "string" ? cell(t, STYLE.none) : cell(t.title, STYLE.title)])).join("")}</sheetData></worksheet>`)],
    // overwriteClear: a refresh writes over the old rows and clears any left over, so formulas on other sheets keep their references
    ["xl/queryTables/queryTable1.xml", xml(`<queryTable xmlns="${NS}" name="${QUERY}" growShrinkType="overwriteClear" refreshOnLoad="1" adjustColumnWidth="0" connectionId="1"/>`)],
    // textDates: a D/O No. like "11/2208" stays as written
    ["xl/connections.xml", xml(`<connections xmlns="${NS}"><connection id="1" name="FW materials" description="Materials of every saved FW, from the FW tool" type="4" refreshedVersion="8" background="1" refreshOnLoad="1" interval="${REFRESH_MINUTES}" saveData="1"><webPr parsePre="1" consecutive="1" xl2000="1" textDates="1" url="${escapeXml(url)}" htmlTables="1" htmlFormat="all"/></connection></connections>`)],
    ["xl/styles.xml", xml(`<styleSheet xmlns="${NS}">${STYLES}</styleSheet>`)],
  ]);
}

/** A zip with its files stored as they are, not compressed: that is all an .xlsx needs. */
function zip(files: [name: string, text: string][]): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const [name, text] of files) {
    const path = Buffer.from(name), data = Buffer.from(text);
    // what a file's own header and its entry in the index share: version, flags (UTF-8), method (stored), date (1 Jan 1980), checksum, sizes
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(0x800, 2);
    shared.writeUInt16LE(0x21, 8);
    shared.writeUInt32LE(crc32(data), 10);
    shared.writeUInt32LE(data.length, 14);
    shared.writeUInt32LE(data.length, 18);
    shared.writeUInt16LE(path.length, 22);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(at, 10);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), shared, path, data);
    index.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), shared, place, path);
    at += 30 + path.length + data.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.set([0x50, 0x4b, 5, 6]);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, directory, end]);
}
