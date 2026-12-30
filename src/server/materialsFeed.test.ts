import { hostname } from "node:os";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { emptyFw, type FwData, type SlingDraft } from "../shared/fw.js";
import { layout, materials, SAMPLE_SPECS, type Spec } from "../shared/sling.js";
import { api } from "./app.js";
import { MATERIAL_COLUMNS, materialRows, rowLooks } from "./materialsFeed.js";
import { excelDay, excelMoment, excelTime } from "./linkedWorkbook.js";
import { createFw, deleteFw, openDb, revertFw, saveFw } from "./repo.js";
import { fwVersions } from "./schema.js";

const drawn = (spec: Spec, quantity: string): SlingDraft => ({ description: "", quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
const fw = (doNo: string, customer: string, slings: SlingDraft[]): FwData => ({ ...emptyFw("2026-12-25"), doNo, customer, slings });
const { singmar, altechB } = SAMPLE_SPECS;
const NOW = new Date(2026, 11, 30, 12, 0);
/** The rows as objects, by column name. */
const rowsOf = (db: ReturnType<typeof openDb>) => materialRows(db, NOW).map((r) => Object.fromEntries(MATERIAL_COLUMNS.map((c, i) => [c.name, r[i]])));

describe("the materials of every saved FW (#97)", () => {
  it("has a row per item, saying which FW, version and sling it is for", () => {
    const db = openDb(":memory:");
    createFw(db, fw("09/0974", "Singmar", [drawn(singmar, "2 lengths")]));
    const dates = { "FW date": 46381, "Required by": null, "Required time": null, "Last refreshed": 46386.5 };
    expect(rowsOf(db)).toEqual([
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Wire rope (6x24 FC galv)", Size: "20mm", Quantity: 8, Unit: "m", Flag: "", ...dates },
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Thimble (JIS)", Size: "20mm", Quantity: 4, Unit: "pcs", Flag: "", ...dates },
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Ferrule aluminium", Size: "20mm", Quantity: 4, Unit: "pcs", Flag: "", ...dates },
    ]);
  });

  it("keeps its columns in this order: files already downloaded, and the formulas in them, rely on it (ADR 0004)", () => {
    const db = openDb(":memory:");
    createFw(db, fw("09/0974", "Singmar", [drawn(singmar, "2 lengths")]));
    // a new column goes at the end; nothing here moves
    expect(MATERIAL_COLUMNS.map((c) => c.name).slice(0, 14)).toEqual(["Required by", "Required time", "D/O No.", "Customer", "Sling", "Item", "Size", "Quantity", "Unit", "Flag", "FW date", "FW", "Version", "Last refreshed"]);
    expect(materialRows(db, NOW)[0]!.slice(0, 14)).toEqual([null, null, "09/0974", "Singmar", "A", "Wire rope (6x24 FC galv)", "20mm", 8, "m", "", 46381, "FW-1", 1, 46386.5]);
  });

  it("keeps slings apart, with the lines and quantities of the materials list on screen", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "Altech", [drawn(altechB, "1 set"), drawn(altechB, "3 sets")]));
    const rows = rowsOf(db);
    for (const [letter, qty] of [["A", "1 set"], ["B", "3 sets"]] as const) {
      const shown = materials(layout(altechB), qty).map((l) => l.qty.replace(" total", ""));
      expect(rows.filter((r) => r.Sling === letter).map((r) => (r.Unit === "m" ? `${r.Quantity} m` : String(r.Quantity)))).toEqual(shown);
    }
  });

  it("lists only the latest version, newest FW first, and drops a deleted FW", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("1", "First", [drawn(singmar, "2 lengths")]));
    const b = createFw(db, fw("2", "Second", [drawn(singmar, "1 length")]));
    saveFw(db, a.id, fw("1", "First", [drawn(singmar, "5 lengths")]));
    expect(rowsOf(db).filter((r) => r.Unit === "m").map((r) => [r.FW, r.Version, r.Quantity])).toEqual([["FW-2", 1, 4], ["FW-1", 2, 20]]);
    deleteFw(db, b.id);
    expect(new Set(rowsOf(db).map((r) => r.FW))).toEqual(new Set(["FW-1"]));
  });

  it("flags what is not on the lists or not picked yet", () => {
    const db = openDb(":memory:");
    const g = layout(altechB);
    g.nodes[0] = { ...g.nodes[0]!, size: "", code: "" };
    g.legs = [{ ...g.legs[0]!, length: 0, rope: { ...g.legs[0]!.rope, notStock: ["size"] }, endA: { term: "none", fitting: "none", fittingSize: "", fittingCode: "" }, endB: { term: "none", fitting: "shackle", fittingSize: "4.75T", fittingCode: "Gunnebo", variant: { name: "" } } }];
    createFw(db, fw("1", "X", [{ description: "", quantity: "", drawing: { source: "custom", spec: null, graph: g, finished: true } }]));
    expect(rowsOf(db).map((r) => [r.Item, r.Size, r.Quantity, r.Flag])).toEqual([
      ["Chain (alloy)", "16mm", 0, "Not on list, no length, no sling quantity (counted as 1)"],
      ["Masterlink assembly", "", 1, "No size, no sling quantity (counted as 1)"],
      ["Shackle ? Gunnebo", "4.75T", 1, "No type, no sling quantity (counted as 1)"],
    ]);
  });

  it("flags one leg without a length among others, and clips without a type", () => {
    const db = openDb(":memory:");
    const g = layout(altechB);
    const leg = layout(singmar).legs[0]!;
    g.legs = [{ ...g.legs[0]!, length: 2 }, { ...g.legs[1]!, length: 0 }, { ...leg, id: "w", endA: { ...leg.endA, term: "clipped-eye", clips: { count: 3, type: "", size: "20mm" } } }];
    createFw(db, fw("1", "X", [{ description: "", quantity: "1", drawing: { source: "custom", spec: null, graph: g, finished: true } }]));
    const flags = Object.fromEntries(rowsOf(db).map((r) => [r.Item, r.Flag]));
    expect(flags["Chain (alloy)"]).toBe("No length");
    expect(flags["Wire rope clip ?"] ?? flags).toBe("No type");
  });

  it("follows an FW through an edit and a revert, always matching the list on screen", () => {
    const db = openDb(":memory:");
    expect(rowsOf(db)).toEqual([]);
    const { id } = createFw(db, fw("1", "X", [drawn(singmar, "2 lengths")]));
    const shown = (spec: Spec, qty: string) => materials(layout(spec), qty).map((l) => parseFloat(l.qty));
    const now = () => ({ version: rowsOf(db)[0]!.Version, amounts: rowsOf(db).map((r) => r.Quantity) });
    saveFw(db, id, fw("1", "X", [drawn(altechB, "3 sets")]));
    expect(now()).toEqual({ version: 2, amounts: shown(altechB, "3 sets") });
    revertFw(db, id, 1);
    expect(now()).toEqual({ version: 3, amounts: shown(singmar, "2 lengths") });
  });

  it("lists a Custom sling's parts as it stands, flagged until it has a leg and Done was pressed", () => {
    const db = openDb(":memory:");
    const custom = (finished: boolean, graph = layout(altechB)): SlingDraft => ({ description: "", quantity: "1 set", drawing: { source: "custom", spec: null, graph, finished } });
    const noLegs = { ...layout(altechB), legs: [] };
    createFw(db, fw("1", "X", [custom(true, noLegs), custom(false, noLegs), custom(true, { nodes: [], legs: [] }), custom(false), custom(true)]));
    const rows = rowsOf(db);
    const of = (l: string) => rows.filter((r) => r.Sling === l);
    expect(of("A").map((r) => [r.Item, r.Quantity, r.Flag])).toEqual([["Masterlink assembly", 1, "Drawing not finished"]]);
    expect(of("B").map((r) => [r.Item, r.Quantity, r.Flag])).toEqual([["Masterlink assembly", 1, "Drawing not finished"]]);
    expect(of("C").map((r) => [r.Item, r.Flag])).toEqual([["", "No finished drawing"]]);
    expect(of("D")).toHaveLength(materials(layout(altechB), "1 set").length);
    expect(of("D").every((r) => r.Flag === "Drawing not finished")).toBe(true);
    expect(of("E").every((r) => r.Flag === "")).toBe(true);
  });

  it("gives an FW it can't read one row saying so, and still lists the others", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "Good", [drawn(singmar, "1 length")]));
    for (const data of ["{}", "not JSON", '{"slings":[{"quantity":"1","drawing":{"source":"custom","finished":true}}]}']) {
      const bad = createFw(db, fw("2", "Bad", [drawn(singmar, "1 length")]));
      db.update(fwVersions).set({ data }).where(eq(fwVersions.fwId, bad.id)).run();
      const rows = rowsOf(db);
      expect(rows.filter((r) => r.Customer === "Good")).toHaveLength(3);
      expect(rows.filter((r) => r.FW === `FW-${bad.id}`).map((r) => [r["D/O No."], r.Item, r.Flag])).toEqual([["2", "", "This FW can't be read: its materials are missing here"]]);
    }
  });

  it("says which size is the rope's and not the part's own", () => {
    const db = openDb(":memory:");
    const g = layout(singmar);
    g.legs = [{ ...g.legs[0]!, endA: { ...g.legs[0]!.endA, term: "closed-socket" }, endB: { ...g.legs[0]!.endB, term: "solid-thimble" } }];
    createFw(db, fw("1", "X", [{ description: "", quantity: "1", drawing: { source: "custom", spec: null, graph: g, finished: true } }]));
    const sizes = rowsOf(db).filter((r) => /socket|Solid/.test(String(r.Item))).map((r) => r.Size);
    expect(sizes).toEqual(["for 20mm rope", "for 20mm rope"]);
  });

  it("says so when a sling has no finished drawing, instead of leaving it out", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", [
      { description: "", quantity: "1" },
      { ...drawn(singmar, "1 length"), drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: false } },
    ]));
    expect(rowsOf(db).map((r) => [r.Sling, r.Item, r.Quantity, r.Flag])).toEqual([["A", "", null, "No finished drawing"], ["B", "", null, "No finished drawing"]]);
  });
});

describe("the dates in the linked Excel", () => {
  it("gives the FW's date, when it is required and when the rows were pulled, as Excel's own dates", () => {
    const db = openDb(":memory:");
    createFw(db, { ...fw("1", "X", [drawn(singmar, "1 length")]), requiredBy: "2026-12-28", requiredTime: "12:00" });
    expect(rowsOf(db).every((r) => r["FW date"] === 46381 && r["Required by"] === 46384 && r["Required time"] === 0.5 && r["Last refreshed"] === 46386.5)).toBe(true);
  });

  it("leaves a date blank when it isn't set or isn't one", () => {
    for (const v of ["", undefined, null, "soon", "2026-13-40", "2026-02-30", "2027-02-29", "0026-12-28", "1999-12-31"]) expect(excelDay(v)).toBeNull();
    for (const v of ["", undefined, null, "noon", "25:00"]) expect(excelTime(v)).toBeNull();
    expect(excelTime("00:00")).toBe(0);
    expect([excelDay("2000-01-01"), excelDay("2028-02-29"), excelDay("2099-12-31")]).toEqual([36526, 46812, 73050]);
  });

  it("says when the rows were pulled even on an FW it can't read", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", []));
    db.update(fwVersions).set({ data: "{}" }).run();
    expect(rowsOf(db)[0]).toMatchObject({ "FW date": null, "Last refreshed": excelMoment(NOW) });
  });

  it("flags a date that can't be right, such as a year typed as 26, and shades the row", () => {
    const db = openDb(":memory:");
    const slings = [drawn(singmar, "1 length"), { description: "Tag only", quantity: "1" }, { description: "", quantity: "1" }];
    createFw(db, { ...fw("1", "X", slings), requiredBy: "0026-12-28" });
    const rows = rowsOf(db);
    expect(new Set(rows.map((r) => r["Required by"]))).toEqual(new Set([null]));
    expect(rows.map((r) => r.Flag)).toEqual([
      "Check Required by date", "Check Required by date", "Check Required by date",
      "Typed line only: no materials listed, check Required by date", "No finished drawing, check Required by date",
    ]);
    expect(rowLooks(materialRows(db, NOW)).every((l) => l.warn)).toBe(true);
    createFw(db, { ...fw("2", "Y", [drawn(singmar, "")]), date: "0026-12-28", requiredBy: "0026-12-28" });
    expect(rowsOf(db)[0]!.Flag).toBe("No sling quantity (counted as 1), check Required by date, check FW date");
  });

  it("calls a Guided drawing that isn't finished unfinished, even with words typed beside it", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", [{ ...drawn(singmar, "1 length"), description: "As sample", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: false } }]));
    expect(rowsOf(db).map((r) => r.Flag)).toEqual(["No finished drawing"]);
  });

  it("doesn't call a sling that is only typed words unfinished", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", [{ description: "Tag only, 5T", quantity: "1" }, { description: "  ", quantity: "1", drawing: null }]));
    expect(rowsOf(db).map((r) => r.Flag)).toEqual(["Typed line only: no materials listed", "No finished drawing"]);
  });
});

describe("how the rows look", () => {
  it("shades what needs checking, not a typed-only sling, and marks where each FW starts", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", [{ description: "Tag only", quantity: "1" }, { description: "", quantity: "1" }]));
    createFw(db, fw("2", "Y", [drawn(singmar, "")]));
    const plain = { warn: false, first: false };
    expect(rowLooks(materialRows(db, NOW))).toEqual([
      { warn: true, first: true }, { warn: true, first: false }, { warn: true, first: false }, // no sling quantity
      { ...plain, first: true }, { ...plain, warn: true },
    ]);
  });
});

describe("the page and workbook Excel reads", () => {
  const app = () => {
    const db = openDb(":memory:");
    createFw(db, { ...fw("11/2208", "=1+1 <b>A&B</b>", [drawn(singmar, "2 lengths")]), requiredTime: "12:00" });
    return api(db);
  };

  it("serves the rows as a table, with words as text and quantities as numbers", async () => {
    const res = await app().request("/materials");
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    const first = "background:#ffffff;border-top:1.0pt solid #59626e";
    expect(html).toContain(`<td style='mso-number-format:"\\@";${first}'>11/2208</td>`);
    expect(html).toContain(`<td style='mso-number-format:"\\@";${first}'>=1+1 &lt;b&gt;A&amp;B&lt;/b&gt;</td>`);
    expect(html).toContain(`<td style='${first}'>8</td>`);
    expect(html).toContain(`<td style='mso-number-format:"dd\\/mm\\/yyyy";${first}'>46381</td>`);
    expect(html).toContain(`<td style='mso-number-format:"hh\\:mm";${first}'>0.5</td>`);
    expect(html).toContain(`<td style='mso-number-format:"dd\\/mm\\/yyyy hh\\:mm";${first}'>`);
  });

  it("downloads a workbook linked to the address it was opened from, with today's rows in it", async () => {
    const res = await app().request("http://fw-server:8787/materials.xlsx");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="FW materials.xlsx"');
    const file = Buffer.from(await res.arrayBuffer()).toString("utf8");
    expect(file.startsWith("PK")).toBe(true);
    expect(file).toContain('url="http://fw-server:8787/materials"');
    expect(file).toContain('refreshOnLoad="1" interval="5"');
    expect(file).toContain("11/2208");
    // Excel refuses to refresh a query whose range name is hidden
    expect(file).not.toContain('hidden="1"');
  });

  it("names this computer in the link when downloaded from localhost, so the file works on others", async () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      const res = await app().request(`http://${host}:8787/materials.xlsx`);
      expect(Buffer.from(await res.arrayBuffer()).toString("utf8")).toContain(`url="http://${hostname().toLowerCase()}:8787/materials"`);
    }
  });

  it("links by https when staging's tunnel says the visitor came by https", async () => {
    const res = await app().request("http://demo.example/materials.xlsx", { headers: { "x-forwarded-proto": "https" } });
    expect(Buffer.from(await res.arrayBuffer()).toString("utf8")).toContain('url="https://demo.example/materials"');
  });
});
