import { describe, expect, it } from "vitest";
import { createFw, duplicateFw, getFw, listFws, openDb, revertFw, saveFw } from "./repo.js";
import { emptyFw } from "../shared/fw.js";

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

  it("finds FWs by D/O No. or customer", () => {
    const db = openDb(":memory:");
    createFw(db, fw("09/0974", "Singmar"));
    createFw(db, fw("09/1561", "Altech"));
    expect(listFws(db, "alt").map((f) => f.doNo)).toEqual(["09/1561"]);
    expect(listFws(db, "0974").map((f) => f.customer)).toEqual(["Singmar"]);
    expect(listFws(db)).toHaveLength(2);
  });
});
