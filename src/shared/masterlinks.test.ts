// Masterlink size Suggestions from maker tables (#63); see docs/research/clips-and-masterlinks.md, Part 2.
import { describe, expect, it } from "vitest";
import { advice, layout, SAMPLE_SPECS, type Advice, type Spec } from "./sling.js";
import { addNode } from "./custom.js";

const each = <T,>(n: number, v: T) => Array.from({ length: n }, () => v);
/** A wire rope sling with a blank head of the usual kind for its legs. */
function wire(legs: number, size: number, construction: string, head: Spec["head"] = legs > 2 ? "assembly" : "masterlink"): Spec {
  const s = SAMPLE_SPECS.singmar;
  return { ...s, legs, rope: { ...s.rope, size, construction }, head, headSize: "", headCode: "", bottoms: each(legs, s.bottoms[0]!), lengths: each(legs, 4) };
}
/** An alloy chain sling with a blank head of the usual kind for its legs. */
function chain(legs: number, size: number, grade = "Alloy"): Spec {
  const s = SAMPLE_SPECS.altechB;
  return { ...s, legs, rope: { ...s.rope, size, grade }, head: legs > 2 ? "assembly" : "masterlink", headSize: "", headCode: "", bottoms: each(legs, s.bottoms[0]!), lengths: each(legs, 2), lengthsPerLeg: false };
}
const suggestions = (s: Spec): Advice[] => advice(layout(s), s.qty).filter((a) => a.level === "suggest" && a.about === "head");
const texts = (s: Spec) => suggestions(s).map((a) => a.text);

describe("Masterlink size Suggestions for wire rope (Pewag)", () => {
  it("suggests a Pewag AW link for a 1-leg sling, by the IWRC column", () => {
    expect(texts(wire(1, 20, "6x36 IWRC"))).toEqual([
      "Suggested masterlink: about 19mm bar, 5.0T (Pewag AW 18, for 1-leg 18-20mm IWRC wire rope).",
    ]);
  });

  it("reads the fibre core column for FC rope, and the 2-leg column for 2 legs", () => {
    expect(texts(wire(1, 18, "6x24 FC"))).toEqual(["Suggested masterlink: about 16mm bar, 3.5T (Pewag AW 16, for 1-leg 16-18mm FC wire rope)."]);
    expect(texts(wire(2, 20, "6x36 IWRC"))).toEqual(["Suggested masterlink: about 23mm bar, 7.6T (Pewag AW 22, for 2-leg 18-20mm IWRC wire rope)."]);
  });

  it("suggests a Pewag VAW assembly for 3 and 4 legs", () => {
    expect(texts(wire(4, 16, "6x36 IWRC"))).toEqual([
      "Suggested masterlink assembly: about 23mm master link, 6.3T (Pewag VAW 8, for 3- and 4-leg 16mm IWRC wire rope).",
    ]);
  });

  it("takes the next link up for a size between rows", () => {
    // IWRC 1-leg: AW 16 takes 16mm, AW 18 takes 18-20mm
    expect(texts(wire(1, 17, "6x36 IWRC"))[0]).toContain("Pewag AW 18");
  });

  it("goes by the IWRC column when the construction says neither", () => {
    expect(texts(wire(1, 20, "7x19"))[0]).toContain("IWRC");
  });

  it("suggests for every construction by its core, also those Pewag doesn't name (#99)", () => {
    for (const c of ["35x7 IWRC Left Hand", "19x7 IWRC", "7x7 IWRC"]) {
      expect(texts(wire(1, 18, c))).toEqual(["Suggested masterlink: about 19mm bar, 5.0T (Pewag AW 18, for 1-leg 18-20mm IWRC wire rope)."]);
    }
    expect(texts(wire(1, 18, "4x39 FC"))).toEqual(["Suggested masterlink: about 16mm bar, 3.5T (Pewag AW 16, for 1-leg 16-18mm FC wire rope)."]);
  });

  it("says nothing outside the table", () => {
    expect(texts(wire(1, 6, "6x36 IWRC"))).toEqual([]);
    expect(texts(wire(1, 60, "6x36 IWRC"))).toEqual([]);
  });
});

describe("Masterlink size Suggestions for alloy chain (Crosby)", () => {
  it("takes the smallest Crosby A-344 link listing the chain size for 1 and 2 legs", () => {
    expect(texts(chain(1, 13))).toEqual(["Suggested masterlink: about 19mm bar, 6.7T (Crosby A-344, for 1-leg 13mm alloy chain)."]);
    expect(texts(chain(2, 13))).toEqual(["Suggested masterlink: about 22mm bar, 8.8T (Crosby A-344, for 2-leg 13mm alloy chain)."]);
  });

  it("takes Crosby A-347 for 3 and 4 legs", () => {
    expect(texts(chain(4, 13))).toEqual(["Suggested masterlink assembly: about 28mm master link, 14.5T (Crosby A-347, for 3- and 4-leg 13mm alloy chain)."]);
  });

  it("reads an older FW's G80 chain the same, and says nothing for another grade or a size not listed", () => {
    expect(texts(chain(1, 13, "G80"))[0]).toContain("Crosby A-344");
    expect(texts(chain(1, 13, "G100"))).toEqual([]);
    // A-347 lists no 8mm chain
    expect(texts(chain(4, 8))).toEqual([]);
  });
});

describe("When the Suggestions show", () => {
  it("goes once the size is filled", () => {
    expect(texts({ ...wire(1, 20, "6x36 IWRC"), headSize: "20B7" })).toEqual([]);
    expect(texts({ ...chain(4, 13), headSize: "32B" })).toEqual([]);
  });

  it("says nothing about a 3- or 4-leg sling on a single masterlink (#7: C&C do that on purpose)", () => {
    expect(texts(wire(4, 16, "6x36 IWRC", "masterlink"))).toEqual([]);
  });

  it("gives no size for an assembly on 1 or 2 legs", () => {
    expect(texts(wire(2, 16, "6x36 IWRC", "assembly"))).toEqual([]);
  });

  it("has no Fix: C&C's own codes aren't confirmed yet", () => {
    expect(suggestions(wire(1, 20, "6x36 IWRC"))[0]?.fix).toBeUndefined();
  });

  it("works on a Custom drawing too", () => {
    const { graph: g, id } = addNode(layout(SAMPLE_SPECS.singmar), "masterlink", { x: 300, y: 40 });
    const g2 = { ...g, legs: g.legs.map((l) => ({ ...l, a: { node: id, slot: 0 } })) };
    expect(advice(g2, "1").filter((a) => a.level === "suggest" && a.about === "head").map((a) => a.text)).toEqual([
      "Suggested masterlink: about 19mm bar, 5.0T (Pewag AW 18, for 1-leg 20mm FC wire rope).",
    ]);
  });
});
