import { mkdtempSync } from "node:fs";
import Database from "better-sqlite3";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { api } from "./app.js";
import { changeParts, createFw, deleteFw, duplicateFw, getFw, listFws, listParts, openDb, OutOfDate, recordPrint, revertFw, saveFw } from "./repo.js";
import { visibleLists, type PartListsData } from "../shared/parts.js";
import { emptyFw, localDay, type FwSort } from "../shared/fw.js";
import { layout, SAMPLE_SPECS } from "../shared/sling.js";

const fw = (doNo: string, customer: string) => ({ ...emptyFw("2026-09-16"), doNo, customer });

describe("FW versions", () => {
  it("adds a version on every save and keeps the old ones", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    const b = saveFw(db, a.id, { ...a.data, customer: "Singmar Pte Ltd" })!;
    expect(b.currentVersion).toBe(2);
    expect(b.customer).toBe("Singmar Pte Ltd");
    expect(b.versions.map((v) => v.version)).toEqual([2, 1]);
  });

  it("reverts by copying the old snapshot forward as a new version", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    saveFw(db, a.id, { ...a.data, customer: "Wrong" });
    const r = revertFw(db, a.id, 1)!;
    expect(r.currentVersion).toBe(3);
    expect(r.data.customer).toBe("Singmar");
    expect(r.versions[0]!.note).toBe("Reverted to version 1");
    expect(getFw(db, a.id)!.versions).toHaveLength(3);
  });

  it("deletes an FW with every version and print record, and nothing else", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    saveFw(db, a.id, fw("09/0974", "Singmar Pte"));
    recordPrint(db, a.id, 2);
    const b = createFw(db, fw("09/0953", "SMS"));
    expect(deleteFw(db, a.id)).toBe(true);
    expect(getFw(db, a.id)).toBeNull();
    expect(listFws(db).map((s) => s.id)).toEqual([b.id]);
    expect(getFw(db, b.id)!.versions).toHaveLength(1);
    expect(deleteFw(db, a.id)).toBe(false);
  });

  it("duplicates into a new FW with its own history", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    const d = duplicateFw(db, a.id)!;
    expect(d.id).not.toBe(a.id);
    expect(d.currentVersion).toBe(1);
    expect(d.data.customer).toBe("Singmar");
    // the old order's D/O No. and dates don't go with it
    expect([d.doNo, d.data.doNo, d.data.date, d.data.requiredBy]).toEqual(["", "", localDay(), ""]);
    expect(d.versions[0]!.note).toBe("Duplicated from 09/0974");
    expect(getFw(db, a.id)!.doNo).toBe("09/0974");
  });

  it("refuses a save or revert made from a version that is no longer the newest, and saves nothing", async () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    saveFw(db, a.id, { ...a.data, requestor: "Colleague" }, undefined, 1);
    expect(() => saveFw(db, a.id, { ...a.data, customer: "Mine" }, undefined, 1)).toThrow(OutOfDate);
    expect(() => revertFw(db, a.id, 1, 1)).toThrow(OutOfDate);
    expect(getFw(db, a.id)).toMatchObject({ currentVersion: 2, data: { requestor: "Colleague", customer: "Singmar" } });

    const put = (base: number) => api(db).request(`/fws/${a.id}?base=${base}`, { method: "PUT", body: JSON.stringify({ ...a.data, customer: "Mine" }) });
    expect((await put(1)).status).toBe(409);
    expect((await api(db).request(`/fws/${a.id}/revert/1?base=1`, { method: "POST" })).status).toBe(409);
    expect(getFw(db, a.id)!.versions).toHaveLength(2);
    expect((await put(2)).status).toBe(200);
    expect(getFw(db, a.id)!.versions).toHaveLength(3);
  });

  it("keeps each sling's drawing through save, reopen, revert and duplicate", () => {
    const db = openDb(":memory:");
    const spec = SAMPLE_SPECS.singmar;
    const drawn = { ...fw("09/0974", "Singmar"), slings: [{ description: "", quantity: "2 lengths", drawing: { source: "guided" as const, spec, graph: layout(spec), finished: true } }] };
    const a = createFw(db, fw("09/0974", "Singmar"));
    saveFw(db, a.id, drawn);
    expect(getFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawn.slings[0]!.drawing);
    saveFw(db, a.id, fw("09/0974", "Singmar"));
    expect(revertFw(db, a.id, 2)!.data.slings[0]!.drawing).toEqual(drawn.slings[0]!.drawing);
    expect(duplicateFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawn.slings[0]!.drawing);
  });

  it("keeps a soft eye's size with the FW version, through revert (#51)", () => {
    const db = openDb(":memory:");
    const spec = SAMPLE_SPECS.holeeB;
    const a = createFw(db, { ...fw("EXPRESS", "Ho Lee"), slings: [{ description: "", quantity: "4 lengths", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }] });
    saveFw(db, a.id, fw("EXPRESS", "Ho Lee"));
    const leg = revertFw(db, a.id, 1)!.data.slings[0]!.drawing!.graph.legs[0]!;
    expect([leg.endA.eyeSize, leg.endB.eyeSize]).toEqual([500, 500]);
  });

  it("keeps a Custom drawing like a Guided one: moved parts, an added leg and a loose end", () => {
    const db = openDb(":memory:");
    const g = layout(SAMPLE_SPECS.holeeA);
    const graph = { nodes: g.nodes.map((n) => ({ ...n, x: 250 })), legs: [...g.legs, { ...g.legs[0]!, id: "l5", a: { x: 80, y: 200 }, b: { x: 80, y: 420 } }] };
    const drawing = { source: "custom" as const, spec: null, graph, finished: true };
    const a = createFw(db, { ...fw("EXPRESS", "Ho Lee"), slings: [{ description: "Odd bridle", quantity: "1 set", drawing }] });
    expect(getFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawing);
    expect(duplicateFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawing);
  });

  it("lists at most the number asked for, last saved first, with the current version's required-by date", async () => {
    const db = openDb(":memory:");
    const a = createFw(db, { ...fw("1", "Altech"), requiredBy: "2026-09-17" });
    for (const n of ["2", "3"]) createFw(db, fw(n, "SMS"));
    saveFw(db, a.id, { ...a.data, requiredBy: "2026-09-20" });
    expect(listFws(db, "Altech")).toMatchObject([{ doNo: "1", requiredBy: "2026-09-20" }]);
    expect(listFws(db, "SMS").map((s) => [s.doNo, s.requiredBy])).toEqual([["3", ""], ["2", ""]]);
    const all = listFws(db).map((s) => s.id);
    expect(all).toHaveLength(3);
    expect(listFws(db, "", 2).map((s) => s.id)).toEqual(all.slice(0, 2));
    const rows = async (path: string) => ((await (await api(db).request(path)).json()) as unknown[]).length;
    expect([await rows("/fws?q=&limit=2"), await rows("/fws"), await rows("/fws?limit=x")]).toEqual([2, 3, 3]);
  });

  it("sorts by required by, customer or last saved, blanks last, before it cuts the list short", async () => {
    const db = openDb(":memory:");
    const add = (doNo: string, customer: string, requiredBy: string) => createFw(db, { ...fw(doNo, customer), requiredBy });
    add("past", "beta", "2026-12-01");
    add("blank", "", "");
    add("later", "Alpha", "2027-02-01");
    add("today", "Gamma", "2026-12-30");
    add("older", "alpha", "2026-11-01");
    const order = (sort: FwSort, limit?: number) => listFws(db, "", limit, sort, "2026-12-30").map((s) => s.doNo);
    expect(order("due")).toEqual(["today", "later", "past", "older", "blank"]);
    expect(order("due", 2)).toEqual(["today", "later"]);
    expect(order("dueLatest")).toEqual(["later", "today", "past", "older", "blank"]);
    expect(order("customer")).toEqual(["older", "later", "past", "today", "blank"]);
    expect(order("customerZa")).toEqual(["today", "past", "older", "later", "blank"]);
    expect(order("savedOldest")).toEqual(order("saved").reverse());
    const rows = async (sort: string) => ((await (await api(db).request(`/fws?sort=${sort}`)).json()) as { doNo: string }[]).map((r) => r.doNo);
    expect(await rows("customer")).toEqual(order("customer"));
    expect(await rows("nonsense")).toEqual(order("saved"));
  });

  it("finds FWs by D/O No. or customer", () => {
    const db = openDb(":memory:");
    createFw(db, fw("09/0974", "Singmar"));
    createFw(db, fw("09/1561", "Altech"));
    expect(listFws(db, "alt").map((f) => f.doNo)).toEqual(["09/1561"]);
    expect(listFws(db, "0974").map((f) => f.customer)).toEqual(["Singmar"]);
    expect(listFws(db)).toHaveLength(2);
  });
});

describe("Printing", () => {
  it("records which version was printed and when, and leaves the FW editable", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    saveFw(db, a.id, { ...a.data, requestor: "Tan" });
    const p = recordPrint(db, a.id, 2)!;
    expect(p.currentVersion).toBe(2);
    expect(p.versions[0]!.printedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(p.versions[1]!.printedAt).toBeUndefined();
    // a later save is a new, unprinted version; the printed one keeps its mark
    const b = saveFw(db, a.id, { ...a.data, requestor: "Lim" })!;
    expect(b.versions.map((v) => [v.version, !!v.printedAt])).toEqual([[3, false], [2, true], [1, false]]);
  });

  it("keeps the latest time when a version is printed again", async () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    const first = recordPrint(db, a.id, 1)!.versions[0]!.printedAt!;
    await new Promise((r) => setTimeout(r, 5));
    const again = recordPrint(db, a.id, 1)!.versions[0]!.printedAt!;
    expect(again > first).toBe(true);
  });

  it("is recorded through the API, and refuses a version that doesn't exist", async () => {
    const db = openDb(":memory:");
    const app = api(db);
    const a = createFw(db, fw("09/0974", "Singmar"));
    const ok = await app.request(`/fws/${a.id}/print/1`, { method: "POST" });
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { versions: { printedAt?: string }[] }).versions[0]!.printedAt).toBeTruthy();
    expect((await app.request(`/fws/${a.id}/print/9`, { method: "POST" })).status).toBe(404);
    expect((await app.request("/fws/99/print/1", { method: "POST" })).status).toBe(404);
  });
});

describe("Part lists", () => {
  it("are seeded on first run only, and served by the API", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "fw-parts-")), "fw.db");
    const db = openDb(file);
    const seeded = listParts(db).entries.length;
    expect(visibleLists(listParts(db).entries).masterlinkSizes).toEqual(['7/16"', '1/2" (13mm)', "16B7", "20B7", "22B7", "25B7", "28B7", "32B7", "38B7"]);
    // the constructions and finish C&C asked for in December (#99) are there from the start
    expect(visibleLists(listParts(db).entries).constructions).toHaveLength(16);
    expect(visibleLists(listParts(db).entries).finishes).toEqual(["galv", "ungalv", "S/S 304", "PVC Coated"]);
    // a fresh database has everything already: the top-ups find nothing to add
    expect(listParts(db).log).toEqual([]);
    changeParts(db, { kind: "add", list: "wireSizes", value: "30" });
    // opening the same database again keeps the lists as staff left them
    expect(listParts(openDb(file)).entries).toHaveLength(seeded + 1);

    const res = await api(db).request("/parts");
    expect(((await res.json()) as PartListsData).entries).toHaveLength(seeded + 1);
  });

  it("adds, renames and hides through the API, logging each change with its date; a refused change says why", async () => {
    const app = api(openDb(":memory:"));
    const post = (body: unknown) => app.request("/parts", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
    const added = (await (await post({ kind: "add", list: "chainSizes", value: "14" })).json()) as PartListsData;
    const id = added.entries.find((e) => e.list === "chainSizes" && e.value === "14")!.id;
    await post({ kind: "rename", id, value: "14mm" }); // same name once written as stored: refused
    await post({ kind: "rename", id, value: "15" });
    const last = (await (await post({ kind: "hide", id, hidden: true })).json()) as PartListsData;
    expect(last.log.map((l) => l.text)).toEqual(['Added "14mm" to Chain sizes', 'Renamed "14mm" to "15mm" on Chain sizes', 'Hid "15mm" on Chain sizes']);
    expect(last.log.every((l) => /^\d{4}-\d{2}-\d{2}T/.test(l.at))).toBe(true);

    const dup = await post({ kind: "add", list: "chainSizes", value: "16" });
    expect(dup.status).toBe(400);
    expect(await dup.json()).toEqual({ error: '"16mm" is already on this list.' });
    // written another way, still the same size
    expect((await post({ kind: "add", list: "chainSizes", value: "016.0" })).status).toBe(400);
    // a change that isn't one is refused, not a server error
    for (const bad of [{ kind: "add", list: "bogus", value: "x" }, { kind: "hide", id, hidden: "no" }, { kind: "drop", id }, null]) {
      expect((await post(bad)).status).toBe(400);
    }
  });

  it("tops up a database set up from the first spreadsheet, once, keeping what staff changed", () => {
    const file = join(mkdtempSync(join(tmpdir(), "fw-parts-")), "fw.db");
    // the tables as they were before Variants: no parent, shape or unit, and no meta table
    const old = new Database(file);
    old.exec(`CREATE TABLE part_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, list TEXT NOT NULL, value TEXT NOT NULL, hidden INTEGER NOT NULL);
      CREATE TABLE part_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, list TEXT NOT NULL, text TEXT NOT NULL);`);
    const put = old.prepare("INSERT INTO part_entries (list, value, hidden) VALUES (?, ?, ?)");
    for (const v of ["6", "8", "16", "40"]) put.run("wireSizes", v, 0);
    for (const v of ["galv", "ungalv", "stainless"]) put.run("finishes", v, 0);
    put.run("masterlinkSizes", "16B7 Gunnebo", 0); // renamed by staff from 16B7
    put.run("masterlinkSizes", "20B7", 1); // hidden by staff
    put.run("shackleRatings", "4.75T", 0);
    old.prepare("INSERT INTO part_log (at, list, text) VALUES (?, ?, ?)").run("2026-12-01T00:00:00Z", "masterlinkSizes", 'Hid "20B7" on Masterlink sizes');
    old.close();

    const db = openDb(file);
    const after = listParts(db);
    const of = (list: string) => after.entries.filter((e) => e.list === list);
    expect(of("finishes").map((e) => e.value)).toEqual(["galv", "ungalv", "S/S 304", "PVC Coated"]);
    // 16B7 comes back alongside the renamed one (the top-up can't know they are the same); 20B7 stays hidden
    expect(of("masterlinkSizes").map((e) => [e.value, e.hidden])).toEqual([
      ["16B7 Gunnebo", false], ["20B7", true], ['7/16"', false], ['1/2" (13mm)', false], ["16B7", false],
      ["22B7", false], ["25B7", false], ["28B7", false], ["32B7", false], ["38B7", false],
    ]);
    const lists = visibleLists(after.entries);
    expect(lists.stainlessWireSizes).toHaveLength(14);
    expect(lists.variants.find((v) => v.name === "Bow SP")).toMatchObject({ part: "shackle", shape: "bow", unit: "T" });
    expect(lists.variants.find((v) => v.name === "Eye hoist hook")!.sizes).toEqual(["3/4T", "1T", "1-1/2T", "2T", "3T", "5T"]);
    // the old shackle ratings stay stored, but pickers now use the shackle types' sizes
    expect(of("shackleRatings").map((e) => e.value)).toEqual(["4.75T"]);
    expect(lists.shackleRatings[0]).toBe("0.5T");
    expect(after.log[0]!.text).toBe('Hid "20B7" on Masterlink sizes');
    expect(after.log.slice(1).map((l) => l.text)).toContain('Renamed "stainless" to "S/S 304" on Wire rope finishes from C&C spreadsheet V01 (Dec 2026)');
    // what came from the feedback after it (#99) says so
    const feedback = after.log.filter((l) => l.text.endsWith("from C&C feedback (20 Dec 2026)"));
    expect(feedback.map((l) => l.list)).toEqual(["constructions", "finishes"]);
    expect(after.log.slice(1).filter((l) => !feedback.includes(l)).every((l) => l.text.endsWith("from C&C spreadsheet V01 (Dec 2026)"))).toBe(true);
    expect(after.log.filter((l) => l.text.includes("35x7") || l.text.includes("PVC"))).toEqual(feedback);

    // staff rename a type the top-up added, then the server restarts: nothing is put back
    const bow = after.entries.find((e) => e.value === "Bow SP")!;
    changeParts(db, { kind: "rename", id: bow.id, value: "Bow screw pin" });
    const again = listParts(openDb(file));
    expect(again.entries).toHaveLength(after.entries.length);
    expect(again.log).toHaveLength(after.log.length + 1);
  });

  it("adds the December feedback's constructions and PVC Coated to a database already set up, once, keeping what staff changed", () => {
    const file = join(mkdtempSync(join(tmpdir(), "fw-parts-")), "fw.db");
    openDb(file);
    // as it was before the feedback (#99): the spreadsheet's lists, topped up, then changed by staff
    const old = new Database(file);
    old.exec("DELETE FROM part_entries WHERE list IN ('constructions', 'finishes'); DELETE FROM meta WHERE key <> 'parts-top-up-2026-12'");
    const put = old.prepare("INSERT INTO part_entries (list, value, hidden) VALUES (?, ?, ?)");
    put.run("constructions", "6x24 FC", 0);
    put.run("constructions", "6x36 IWRC galv core", 0); // renamed by staff from 6x36 IWRC
    put.run("constructions", "6x19 FC", 1); // hidden by staff
    put.run("constructions", "35 x 7 iwrc left hand", 0); // added by staff, written their way
    put.run("constructions", "7x19 IWRC", 1); // added by staff, then hidden
    for (const v of ["galv", "S/S 304"]) put.run("finishes", v, 0);
    old.close();

    const db = openDb(file);
    const after = listParts(db);
    const of = (list: string) => after.entries.filter((e) => e.list === list).map((e) => [e.value, e.hidden]);
    expect(of("constructions").slice(0, 5)).toEqual([
      ["6x24 FC", false], ["6x36 IWRC galv core", false], ["6x19 FC", true], ["35 x 7 iwrc left hand", false], ["7x19 IWRC", true],
    ]);
    // the ten they didn't have; 6x36 IWRC and 6x37 FC aren't put back
    expect(of("constructions").slice(5).map(([v]) => v).sort()).toEqual([
      "19x7 IWRC", "35x7 IWRC Right Hand", "4x39 FC", "6x12 FC", "6x19 IWRC", "6x29 IWRC", "6x31 IWRC", "6x7 FC", "7x7 IWRC", "8x26 IWRC",
    ]);
    expect(of("finishes")).toEqual([["galv", false], ["S/S 304", false], ["PVC Coated", false]]);
    expect(after.log.map((l) => l.list)).toEqual(["constructions", "finishes"]);
    expect(after.log[0]!.text).toMatch(/^Added .*"35x7 IWRC Right Hand".* to Wire rope constructions from C&C feedback \(20 Dec 2026\)$/);
    expect(after.log[1]!.text).toBe('Added "PVC Coated" to Wire rope finishes from C&C feedback (20 Dec 2026)');

    // staff rename one it added, then the server restarts: nothing is put back
    changeParts(db, { kind: "rename", id: after.entries.find((e) => e.value === "PVC Coated")!.id, value: "PVC" });
    const again = listParts(openDb(file));
    expect(again.entries).toHaveLength(after.entries.length);
    expect(again.log).toHaveLength(after.log.length + 1);
  });

  it("adds a type with its shape, and sizes to it, through the API", async () => {
    const app = api(openDb(":memory:"));
    const post = async (body: unknown) => (await app.request("/parts", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } })).json();
    expect(await post({ kind: "add", list: "hookTypes", value: "Crosby S-320", shape: "eye" })).toEqual({ error: "Pick whether it's sized in mm or tonnes." });
    const d = (await post({ kind: "add", list: "hookTypes", value: "Crosby S-320", shape: "eye", unit: "T" })) as PartListsData;
    const hook = d.entries.find((e) => e.value === "Crosby S-320")!;
    expect(hook).toMatchObject({ list: "hookTypes", shape: "eye", unit: "T" });
    const e = (await post({ kind: "add", list: "variantSizes", parent: hook.id, value: "2 ton" })) as PartListsData;
    expect(e.entries.at(-1)).toMatchObject({ list: "variantSizes", parent: hook.id, value: "2T" });
    expect(e.log.at(-1)!.text).toBe('Added "2T" to Hook Crosby S-320 sizes');
    expect(visibleLists(e.entries).variants.find((v) => v.id === hook.id)!.sizes).toEqual(["2T"]);
  });

  it("hides a size from the pickers but leaves a saved FW using it unchanged", () => {
    const db = openDb(":memory:");
    const spec = { ...SAMPLE_SPECS.singmar, rope: { ...SAMPLE_SPECS.singmar.rope, construction: "6x19 FC" } };
    const drawing = { source: "guided" as const, spec, graph: layout(spec), finished: true };
    const a = createFw(db, { ...fw("09/0974", "Singmar"), slings: [{ description: "20mm (6x19 FC) galv", quantity: "2 lengths", drawing }] });

    const entry = listParts(db).entries.find((e) => e.value === "6x19 FC")!;
    changeParts(db, { kind: "hide", id: entry.id, hidden: true });
    changeParts(db, { kind: "rename", id: listParts(db).entries.find((e) => e.value === "20")!.id, value: "21" });

    expect(visibleLists(listParts(db).entries).constructions).not.toContain("6x19 FC");
    const after = getFw(db, a.id)!;
    expect(after.currentVersion).toBe(1);
    expect(after.data.slings[0]).toEqual({ description: "20mm (6x19 FC) galv", quantity: "2 lengths", drawing });
  });
});
