import { describe, expect, it } from "vitest";
import { applyChange, checkChange, normalise, normaliseIn, ropeSizeList, seedEntries, shown, topUpSpreadsheet, visibleLists, type PartEntry, type PartListsData } from "./parts.js";
import { layout, materials, reflagFitting, SAMPLE_SPECS, withFinish, withMaterial, withRopeSize, newSpec, withLegs } from "./sling.js";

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
    expect(visibleLists(d.entries).masterlinkSizes).toContain("16B7 Gunnebo");
    expect(visibleLists(d.entries).constructions).not.toContain("6x19 FC");
    expect(d.log.map((l) => l.text)).toEqual([
      'Added "30mm" to Wire rope sizes (galv)',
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

  it("writes sizes in tonnes one way: 0.5T, 1-1/2T", () => {
    expect(normaliseIn("T", "0.5 TON")).toBe("0.5T");
    expect(normaliseIn("T", "0.50t")).toBe("0.5T");
    expect(normaliseIn("T", "1-1/2 TON")).toBe("1-1/2T");
    expect(normaliseIn("T", "3/4")).toBe("3/4T");
    expect(normaliseIn("T", "heavy")).toBe("heavy");
  });

  it("starts each shackle, hook and clip type with its shape, unit and sizes from the spreadsheet", () => {
    const { variants, shackleRatings, hookSizes } = visibleLists(seedEntries());
    expect(variants.filter((v) => v.part === "shackle").map((v) => `${v.name} ${v.shape}`)).toEqual(["Bow SP bow", "Bow B/N bow", "Dee SP dee", "Dee B/N dee"]);
    expect(variants.find((v) => v.name === "Swivel hoist hook")).toMatchObject({ shape: "swivel", unit: "T", sizes: ["1T", "1-1/2T", "2T", "3T", "5T"] });
    expect(variants.find((v) => v.name === "Clevis grab hook")).toMatchObject({ shape: "grab", unit: "mm" });
    expect(variants.filter((v) => v.part === "clip").map((v) => v.name)).toEqual(["GALVD", "Drop forged", "S/S 304"]);
    // until the fitting pickers ask for a type (#54), shackles and hooks pick from every size their types come in
    expect(shackleRatings).toEqual(["0.5T", "1T", "1.5T", "2T", "3.25T", "4.75T", "6.5T", "8.5T", "9.5T", "12T", "13.5T", "17T", "25T", "35T"]);
    expect(hookSizes).toEqual(["6", "7", "8", "10", "13", "16", "18", "19", "20", "22", "26", "32"]);
  });

  it("adds a type only with a shape (and a unit for hooks); its sizes are its own and follow a rename", () => {
    let d = start();
    const step = (c: Parameters<typeof applyChange>[1]) => {
      const r = applyChange(d, c, "2026-12-10T08:00:00Z");
      if ("error" in r) throw new Error(r.error);
      d = r;
    };
    expect(checkChange(d.entries, { kind: "add", list: "shackleTypes", value: "Anchor" })).toMatchObject({ ok: false, error: "Pick the drawing it uses." });
    expect(checkChange(d.entries, { kind: "add", list: "shackleTypes", value: "Anchor", shape: "eye" })).toMatchObject({ ok: false, error: "Pick the drawing it uses." });
    expect(checkChange(d.entries, { kind: "add", list: "shackleTypes", value: "bow sp", shape: "bow" })).toMatchObject({ ok: false, error: '"Bow SP" is already on this list.' });
    step({ kind: "add", list: "shackleTypes", value: "Anchor", shape: "bow" });
    const anchor = d.entries.at(-1)!;
    expect(anchor).toMatchObject({ list: "shackleTypes", shape: "bow", unit: "T" });
    step({ kind: "add", list: "variantSizes", parent: anchor.id, value: "55" });
    expect(checkChange(d.entries, { kind: "add", list: "variantSizes", parent: anchor.id, value: "55 ton" })).toMatchObject({ ok: false, error: '"55T" is already on this list.' });
    expect(checkChange(d.entries, { kind: "add", list: "variantSizes", parent: anchor.id, value: "big" })).toMatchObject({ ok: false, error: "Sizes on this list are in tonnes, e.g. 4.75T or 1-1/2T." });
    // the same size on another type is fine: each type's sizes are its own
    const bowSp = d.entries.find((e) => e.value === "Bow SP")!;
    step({ kind: "add", list: "variantSizes", parent: bowSp.id, value: "55" });
    step({ kind: "rename", id: anchor.id, value: "Anchor SP" });
    const v = visibleLists(d.entries).variants.find((x) => x.id === anchor.id)!;
    expect(v).toMatchObject({ name: "Anchor SP", sizes: ["55T"] });
    expect(d.log.map((l) => l.text)).toEqual([
      'Added "Anchor" to Shackle types (bow, sized in tonnes)',
      'Added "55T" to Shackle Anchor sizes',
      'Added "55T" to Shackle Bow SP sizes',
      'Renamed "Anchor" to "Anchor SP" on Shackle types',
    ]);
    // a hidden type isn't offered, nor are its sizes
    step({ kind: "hide", id: anchor.id, hidden: true });
    expect(visibleLists(d.entries).variants.some((x) => x.id === anchor.id)).toBe(false);
  });

  it("offers S/S 304 rope its own sizes, and checks the size again when the finish changes", () => {
    expect(ropeSizeList("S/S 304")).toBe("stainlessWireSizes");
    expect(ropeSizeList("stainless")).toBe("stainlessWireSizes");
    expect(ropeSizeList("galv")).toBe("wireSizes");
    expect(ropeSizeList("ungalv")).toBe("wireSizes");
    expect(ropeSizeList("PVC Coated")).toBe("wireSizes");
    const lists = visibleLists(seedEntries());
    expect(lists.stainlessWireSizes).toEqual(["3", "4", "5", "6", "7", "8", "9", "12", "14", "16", "18", "20", "22", "24"]);
    const rope = { material: "wire" as const, size: 40, construction: "6x36 IWRC", finish: "galv", grade: "" };
    const ss = withFinish(rope, "S/S 304", false, lists);
    expect(ss).toMatchObject({ finish: "S/S 304", notStock: ["size"] });
    expect(withFinish(ss, "galv", false, lists).notStock).toBeUndefined();
  });

  it("tops up lists from the first spreadsheet once: adds what's missing, never un-hides, and a second run changes nothing", () => {
    let id = 1;
    const e = (list: PartEntry["list"], value: string, hidden = false): PartEntry => ({ id: id++, list, value, hidden });
    const old: PartListsData = {
      entries: [e("wireSizes", "16"), e("wireSizes", "40", true), e("finishes", "galv"), e("finishes", "stainless"), e("hookSizes", "13")],
      log: [{ id: 1, at: "2026-12-01T00:00:00Z", list: "wireSizes", text: 'Hid "40mm" on Wire rope sizes' }],
    };
    const once = topUpSpreadsheet(old, "2026-12-10T00:00:00Z");
    expect(once.entries.slice(0, 5)).toEqual([old.entries[0], old.entries[1], old.entries[2], { ...old.entries[3], value: "S/S 304" }, old.entries[4]]);
    expect(visibleLists(once.entries).wireSizes).not.toContain("40");
    expect(once.entries.filter((x) => x.list === "wireSizes" && x.value === "40")).toHaveLength(1);
    expect(once.log[0]).toEqual(old.log[0]);
    expect(once.log.map((l) => l.id)).toEqual(once.log.map((_, i) => i + 1));
    const texts = once.log.map((l) => l.text);
    // the types are logged before their sizes
    expect(texts.indexOf('Added "Bow SP", "Bow B/N", "Dee SP", "Dee B/N" to Shackle types from C&C spreadsheet V01 (Dec 2026)'))
      .toBeLessThan(texts.findIndex((t) => t.includes("to Shackle Bow SP sizes")));
    expect(topUpSpreadsheet(once, "2026-12-11T00:00:00Z")).toEqual(once);
    // the seed already has everything
    const fresh = start();
    expect(topUpSpreadsheet(fresh, "2026-12-10T00:00:00Z")).toEqual(fresh);
  });
});
