import { describe, expect, it } from "vitest";
import { applyChange, checkChange, normalise, seedEntries, shown, visibleLists, type PartListsData } from "./parts.js";
import { layout, materials, reflagFitting, SAMPLE_SPECS, withMaterial, withRopeSize, newSpec, withLegs } from "./sling.js";

const start = (): PartListsData => ({ entries: seedEntries(), log: [] });
const idOf = (d: PartListsData, value: string) => d.entries.find((e) => e.value === value)!.id;

describe("Part lists", () => {
  it("keeps sizes in mm as plain numbers and shows them with mm", () => {
    expect(normalise("wireSizes", " 30 mm ")).toBe("30");
    expect(normalise("wireSizes", "030")).toBe("30");
    expect(normalise("wireSizes", "16.0")).toBe("16");
    expect(normalise("masterlinkSizes", "45B7")).toBe("45B7");
    expect(shown("wireSizes", "30")).toBe("30mm");
    expect(shown("shackleRatings", "4.75T")).toBe("4.75T");
  });

  it("adds, renames and hides entries, and logs each change in words", () => {
    let d = start();
    const step = (c: Parameters<typeof applyChange>[1]) => {
      const r = applyChange(d, c, "2026-12-05T08:00:00Z");
      if ("error" in r) throw new Error(r.error);
      d = r;
    };
    step({ kind: "add", list: "wireSizes", value: "30mm" });
    step({ kind: "rename", id: idOf(d, "16B7"), value: "16B7 Gunnebo" });
    step({ kind: "hide", id: idOf(d, "6x19 FC"), hidden: true });
    expect(visibleLists(d.entries).wireSizes).toContain("30");
    expect(visibleLists(d.entries).masterlinkSizes[0]).toBe("16B7 Gunnebo");
    expect(visibleLists(d.entries).constructions).not.toContain("6x19 FC");
    expect(d.log.map((l) => l.text)).toEqual([
      'Added "30mm" to Wire rope sizes',
      'Renamed "16B7" to "16B7 Gunnebo" on Masterlink sizes',
      'Hid "6x19 FC" on Wire rope constructions',
    ]);
    expect(d.log.every((l) => l.at === "2026-12-05T08:00:00Z")).toBe(true);
  });

  it("refuses an empty value, a size that isn't a number, and a value already on the list", () => {
    const d = start();
    expect(checkChange(d.entries, { kind: "add", list: "chainGrades", value: "  " })).toMatchObject({ ok: false });
    expect(checkChange(d.entries, { kind: "add", list: "wireSizes", value: "thick" })).toMatchObject({ ok: false, error: "Sizes on this list are numbers in mm, e.g. 30." });
    expect(checkChange(d.entries, { kind: "add", list: "wireSizes", value: "16mm" })).toMatchObject({ ok: false, error: '"16mm" is already on this list.' });
    const hidden = applyChange(d, { kind: "hide", id: idOf(d, "G100"), hidden: true }, "") as PartListsData;
    expect(checkChange(hidden.entries, { kind: "add", list: "chainGrades", value: "g100" }))
      .toMatchObject({ ok: false, error: '"G100" is already on this list (hidden): show it again instead.' });
  });

  it("flags not-stock items in the materials list", () => {
    const s = SAMPLE_SPECS.altechA;
    const g = layout({ ...s, headNotStock: true, rope: { ...s.rope, size: 30, notStock: ["size"] } });
    const lines = materials(g, "2 sets");
    expect(lines.find((l) => l.item.startsWith("Wire rope, 30mm"))!.notStock).toBe(true);
    expect(lines.find((l) => l.item.startsWith("Masterlink assembly"))!.notStock).toBe(true);
    expect(lines.find((l) => l.item.startsWith("Shackle"))!.notStock).toBeUndefined();
  });

  it("works out a fitting's not-stock flag again when it follows the chain size or changes kind", () => {
    const lists = visibleLists(seedEntries());
    const chain = withMaterial(withLegs(newSpec(), 2), "chain");
    // a 30mm chain is not stock, and so is the hammerlock that follows it
    const big = withRopeSize(chain, 30, lists);
    expect(big.top).toMatchObject({ fittingSize: "30", notStock: true });
    // back to 16mm: both are stock again
    expect(withRopeSize(big, 16, lists).top.notStock).toBeUndefined();
    // a hammerlock typed as 26 (not stock) that becomes a clevis hook: hooks come in 26, so it's stock
    const typed = { ...chain.top, fittingSize: "26", notStock: true };
    expect(reflagFitting({ ...typed, fitting: "clevis-hook" }, lists).notStock).toBeUndefined();
    expect(reflagFitting({ ...typed, fitting: "shackle" }, lists).notStock).toBe(true);
  });
});
