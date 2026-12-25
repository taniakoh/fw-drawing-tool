import { describe, expect, it } from "vitest";
import { emptyFw, type FwData, type SlingDraft } from "../shared/fw.js";
import { layout, materials, SAMPLE_SPECS, type Spec } from "../shared/sling.js";
import { api } from "./app.js";
import { MATERIAL_COLUMNS, materialRows } from "./materialsFeed.js";
import { createFw, deleteFw, openDb, saveFw } from "./repo.js";

const drawn = (spec: Spec, quantity: string): SlingDraft => ({ description: "", quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
const fw = (doNo: string, customer: string, slings: SlingDraft[]): FwData => ({ ...emptyFw("2026-12-25"), doNo, customer, slings });
const { singmar, altechB } = SAMPLE_SPECS;
/** The rows as objects, by column name. */
const rowsOf = (db: ReturnType<typeof openDb>) => materialRows(db).map((r) => Object.fromEntries(MATERIAL_COLUMNS.map((c, i) => [c.name, r[i]])));

describe("the materials of every saved FW (#97)", () => {
  it("has a row per item, saying which FW, version and sling it is for", () => {
    const db = openDb(":memory:");
    createFw(db, fw("09/0974", "Singmar", [drawn(singmar, "2 lengths")]));
    expect(rowsOf(db)).toEqual([
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Wire rope (6x24 FC galv)", Size: "20mm", Quantity: 8, Unit: "m", Flag: "" },
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Thimble (JIS)", Size: "20mm", Quantity: 4, Unit: "pcs", Flag: "" },
      { FW: "FW-1", Version: 1, "D/O No.": "09/0974", Customer: "Singmar", Sling: "A", Item: "Ferrule aluminium", Size: "20mm", Quantity: 4, Unit: "pcs", Flag: "" },
    ]);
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

  it("says so when a sling has no finished drawing, instead of leaving it out", () => {
    const db = openDb(":memory:");
    createFw(db, fw("1", "X", [
      { description: "tag only", quantity: "1" },
      { ...drawn(singmar, "1 length"), drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: false } },
    ]));
    expect(rowsOf(db).map((r) => [r.Sling, r.Item, r.Quantity, r.Flag])).toEqual([["A", "", null, "No finished drawing"], ["B", "", null, "No finished drawing"]]);
  });
});

describe("the page and workbook Excel reads", () => {
  const app = () => {
    const db = openDb(":memory:");
    createFw(db, fw("11/2208", "=1+1 <b>A&B</b>", [drawn(singmar, "2 lengths")]));
    return api(db);
  };

  it("serves the rows as a table, with words as text and quantities as numbers", async () => {
    const res = await app().request("/materials");
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    expect(html).toContain(`<td style='mso-number-format:"\\@"'>11/2208</td>`);
    expect(html).toContain(`<td style='mso-number-format:"\\@"'>=1+1 &lt;b&gt;A&amp;B&lt;/b&gt;</td>`);
    expect(html).toContain("<td>8</td>");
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

  it("links by https when staging's tunnel says the visitor came by https", async () => {
    const res = await app().request("http://demo.example/materials.xlsx", { headers: { "x-forwarded-proto": "https" } });
    expect(Buffer.from(await res.arrayBuffer()).toString("utf8")).toContain('url="https://demo.example/materials"');
  });
});
