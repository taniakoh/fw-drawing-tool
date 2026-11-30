import { describe, expect, it } from "vitest";
import { advice, fixGraph, fixSpec, layout, SAMPLE_SPECS, type Advice, type Spec } from "./sling.js";

const altechB = SAMPLE_SPECS.altechB;
const texts = (a: Advice[]) => a.map((x) => `${x.level}: ${x.text}`);

describe("rule notes", () => {
  it("checks a 13mm hook on 16mm chain, and its Fix sets the hook to 16mm", () => {
    const s: Spec = { ...altechB, bottoms: altechB.bottoms.map((b, i) => (i === 2 ? { ...b, fittingSize: "13" } : b)) };
    const notes = advice(layout(s), "1 set");
    const check = notes.find((n) => n.level === "warn")!;
    expect(check.text).toBe("Leg 3: the clevis hook is 13mm but the chain is 16mm.");
    expect(check.about).toBe("bottom");
    expect(check.fix?.label).toBe("Make it 16mm");
    // the fix works on the Guided answers and on a drawing
    expect(advice(layout(fixSpec(s, check.fix!)), "1 set").filter((n) => n.level === "warn")).toEqual([]);
    expect(advice(fixGraph(layout(s), check.fix!), "1 set").filter((n) => n.level === "warn")).toEqual([]);
  });

  it("checks a top fitting once for all the legs it joins", () => {
    const s: Spec = { ...altechB, top: { ...altechB.top, fittingSize: "13" } };
    const warns = advice(layout(s), "1 set").filter((n) => n.level === "warn");
    expect(texts(warns)).toEqual(["warn: Legs 1-4: the hammerlock is 13mm but the chain is 16mm."]);
    expect(fixSpec(s, warns[0]!.fix!).top.fittingSize).toBe("16");
  });

  it("checks a leg with no length, a fitting with no size and a missing quantity", () => {
    const s: Spec = { ...SAMPLE_SPECS.altechA, lengths: [2, 2, 0, 2], bottoms: SAMPLE_SPECS.altechA.bottoms.map((b) => ({ ...b, fittingSize: "" })) };
    expect(texts(advice(layout(s), "").filter((n) => n.level === "warn"))).toEqual([
      "warn: Legs 1-4: the shackle has no size.",
      "warn: Leg 3 has no length.",
      "warn: Enter the quantity.",
    ]);
  });

  it("checks a masterlink with no size", () => {
    expect(texts(advice(layout({ ...SAMPLE_SPECS.holeeA, headSize: "" }), "1 set"))).toContain("warn: The masterlink has no size.");
  });

  it("suggests a hammerlock of the chain size for chain hung straight on a masterlink, with a Fix", () => {
    const s: Spec = { ...altechB, top: { term: "none", fitting: "none", fittingSize: "", fittingCode: "" } };
    const tip = advice(layout(s), "1 set").find((n) => n.level === "suggest")!;
    expect(tip.text).toBe("Join the chain to the masterlink assembly with a 16mm hammerlock.");
    expect(tip.about).toBe("top");
    expect(fixSpec(s, tip.fix!).top).toMatchObject({ fitting: "hammerlock", fittingSize: "16" });
  });

  it("notes the ferrules added, times the quantity", () => {
    expect(advice(layout(SAMPLE_SPECS.singmar), "2 lengths")).toEqual([
      { level: "info", about: "terminations", text: "4 ferrules added for the eyes (not drawn)." },
    ]);
  });

  it("says nothing about a single masterlink on 4 legs (Ho Lee A)", () => {
    expect(texts(advice(layout(SAMPLE_SPECS.holeeA), "1 set"))).toEqual(["info: 8 ferrules added for the eyes (not drawn)."]);
  });

  it("has nothing to say about Altech B as drawn", () => {
    expect(advice(layout(altechB), "1 set")).toEqual([]);
  });
});
