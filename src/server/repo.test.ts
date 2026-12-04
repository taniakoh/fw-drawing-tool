import { describe, expect, it } from "vitest";
import { createFw, duplicateFw, getFw, listFws, openDb, revertFw, saveFw } from "./repo.js";
import { emptyFw } from "../shared/fw.js";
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

  it("duplicates into a new FW with its own history", () => {
    const db = openDb(":memory:");
    const a = createFw(db, fw("09/0974", "Singmar"));
    const d = duplicateFw(db, a.id)!;
    expect(d.id).not.toBe(a.id);
    expect(d.currentVersion).toBe(1);
    expect(d.data.customer).toBe("Singmar");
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

  it("keeps a Custom drawing like a Guided one: moved parts, an added leg and a loose end", () => {
    const db = openDb(":memory:");
    const g = layout(SAMPLE_SPECS.holeeA);
    const graph = { nodes: g.nodes.map((n) => ({ ...n, x: 250 })), legs: [...g.legs, { ...g.legs[0]!, id: "l5", a: { x: 80, y: 200 }, b: { x: 80, y: 420 } }] };
    const drawing = { source: "custom" as const, spec: null, graph, finished: true };
    const a = createFw(db, { ...fw("EXPRESS", "Ho Lee"), slings: [{ description: "Odd bridle", quantity: "1 set", drawing }] });
    expect(getFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawing);
    expect(duplicateFw(db, a.id)!.data.slings[0]!.drawing).toEqual(drawing);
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
