// @vitest-environment jsdom
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { linkedWorkbook, type Cell, type Column, type Look } from "./linkedWorkbook.js";

/** Unpacks a zip the way Excel does: from the index at its end to each file, checking what the two say about it. */
function unzip(zip: Buffer): Map<string, string> {
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  const count = zip.readUInt16LE(end + 10);
  let entry = zip.readUInt32LE(end + 16);
  expect(entry + zip.readUInt32LE(end + 12)).toBe(end);
  const files = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    expect(zip.readUInt32LE(entry)).toBe(0x02014b50);
    const at = zip.readUInt32LE(entry + 42), size = zip.readUInt32LE(entry + 24), pathLength = zip.readUInt16LE(entry + 28);
    const path = zip.toString("utf8", entry + 46, entry + 46 + pathLength);
    expect(zip.readUInt32LE(at)).toBe(0x04034b50);
    // the file's own header repeats its entry in the index: version, method, checksum, sizes and path length
    expect(zip.subarray(at + 4, at + 30).equals(zip.subarray(entry + 6, entry + 32))).toBe(true);
    expect(zip.toString("utf8", at + 30, at + 30 + pathLength)).toBe(path);
    expect(zip.readUInt16LE(entry + 10)).toBe(0); // stored, not compressed
    expect(zip.readUInt32LE(entry + 20)).toBe(size);
    const data = zip.subarray(at + 30 + pathLength, at + 30 + pathLength + size);
    expect(zip.readUInt32LE(entry + 16)).toBe(crc32(data));
    files.set(path, data.toString("utf8"));
    entry += 46 + pathLength;
  }
  expect(entry).toBe(end);
  return files;
}

const parse = (text: string) => {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  expect(doc.querySelector("parsererror")?.textContent).toBeUndefined();
  return doc;
};
const all = (doc: Document, tag: string) => [...doc.getElementsByTagName(tag)];
/** A sheet's cells as Excel reads them, each with the number of its style. */
const cellsOf = (doc: Document) => all(doc, "row").map((r) => [...r.children].map((c) => ({
  value: c.getAttribute("t") === "inlineStr" ? c.textContent : c.children.length ? Number(c.textContent) : null,
  style: Number(c.getAttribute("s")),
})));

const columns: Column[] = [{ name: "D/O No.", width: 14 }, { name: "Customer", width: 26 }, { name: "Quantity", width: 10, kind: "number" }];
const rows: Cell[][] = [["11/2208", `=1+1 <b>A&B</b> "x"`, 8.5], ["00974", "  two  spaces ", 0], ["", "bell\u0007", null]];
const looks: Look[] = [{ warn: false, first: true }, { warn: true, first: false }, { warn: false, first: false }];
const url = "http://fw-server:8787/api/materials?a=1&b=2";
const open = () => unzip(linkedWorkbook({ url, columns, rows, looks, about: [{ title: "Title" }, "A < B & C"] }));

describe("the linked workbook, unpacked and read as Excel would", () => {
  it("is a sound zip whose parts are all well-formed and all point at each other", () => {
    const files = open();
    for (const text of files.values()) parse(text);
    const named = all(parse(files.get("[Content_Types].xml")!), "Override").map((o) => o.getAttribute("PartName")!.slice(1));
    expect(named.sort()).toEqual([...files.keys()].filter((f) => !f.endsWith(".rels") && f !== "[Content_Types].xml").sort());
    for (const [path, text] of files) {
      if (!path.endsWith(".rels")) continue;
      const folder = path.replace(/_rels\/[^/]+$/, "");
      for (const r of all(parse(text), "Relationship")) expect(files.has(new URL(r.getAttribute("Target")!, `http://x/${folder}`).pathname.slice(1))).toBe(true);
    }
  });

  it("holds every cell as given: words as text, amounts as numbers", () => {
    const files = open();
    const read = cellsOf(parse(files.get("xl/worksheets/sheet1.xml")!));
    expect(read.map((r) => r.map((c) => c.value))).toEqual([
      ["D/O No.", "Customer", "Quantity"], ["11/2208", `=1+1 <b>A&B</b> "x"`, 8.5], ["00974", "  two  spaces ", 0], [null, "bell", null],
    ]);
    // number format 49 is Excel's "Text"
    const formats = all(parse(files.get("xl/styles.xml")!), "cellXfs")[0]!;
    const isText = (style: number) => formats.children[style]!.getAttribute("numFmtId") === "49";
    for (const r of read.slice(1)) expect(r.map((c) => isText(c.style))).toEqual([true, true, false]);
    expect(cellsOf(parse(files.get("xl/worksheets/sheet2.xml")!)).map((r) => r[0]!.value)).toEqual(["Title", "A < B & C"]);
  });

  it("shades rows to check, draws a stronger line above a new group, and colours the headings", () => {
    const files = open();
    const styles = parse(files.get("xl/styles.xml")!);
    for (const list of ["numFmts", "fonts", "fills", "borders", "cellXfs"]) {
      const el = all(styles, list)[0]!;
      expect(Number(el.getAttribute("count"))).toBe(el.children.length);
    }
    const xfs = all(styles, "cellXfs")[0]!, fills = all(styles, "fills")[0]!, borders = all(styles, "borders")[0]!;
    const seen = cellsOf(parse(files.get("xl/worksheets/sheet1.xml")!)).map((r) => [...new Set(r.map((c) => {
      const xf = xfs.children[c.style]!;
      const fill = fills.children[Number(xf.getAttribute("fillId"))]!.getElementsByTagName("fgColor")[0]!.getAttribute("rgb");
      return `${fill} ${borders.children[Number(xf.getAttribute("borderId") ?? 0)]!.getElementsByTagName("top")[0]?.getAttribute("style") ?? "none"}`;
    }))]);
    expect(seen).toEqual([["FF003DA5 none"], ["FFFFFFFF medium"], ["FFFFF4D6 thin"], ["FFFFFFFF thin"]]);
  });

  it("links the whole table to the address, keeps dates as text, and updates on opening and every 5 minutes", () => {
    const files = open();
    const name = all(parse(files.get("xl/workbook.xml")!), "definedName")[0]!;
    expect(name.textContent).toBe("Materials!$A$1:$C$4");
    // Excel refuses to refresh a query whose range name is hidden
    expect(name.hasAttribute("hidden")).toBe(false);
    const query = parse(files.get("xl/queryTables/queryTable1.xml")!).documentElement;
    expect(query.getAttribute("name")).toBe(name.getAttribute("name"));
    expect(query.getAttribute("growShrinkType")).toBe("overwriteClear");
    const connection = all(parse(files.get("xl/connections.xml")!), "connection")[0]!;
    expect(query.getAttribute("connectionId")).toBe(connection.getAttribute("id"));
    expect(["type", "refreshOnLoad", "interval", "saveData"].map((a) => connection.getAttribute(a))).toEqual(["4", "1", "5", "1"]);
    const web = connection.getElementsByTagName("webPr")[0]!;
    expect(web.getAttribute("url")).toBe(url);
    // textDates keeps "11/2208" as typed; htmlFormat makes Excel obey the page's own "this is text"
    expect(["textDates", "htmlTables", "htmlFormat"].map((a) => web.getAttribute(a))).toEqual(["1", "1", "all"]);
  });
});
