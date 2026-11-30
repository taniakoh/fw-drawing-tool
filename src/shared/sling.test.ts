import { describe, expect, it } from "vitest";
import { describe as describeSling, graphBounds, layout, materials, SAMPLE_SPECS, type Spec } from "./sling.js";

const singmar: Spec = {
  legs: 1,
  rope: { material: "wire", size: 20, construction: "6x24 FC", finish: "galv", grade: "" },
  head: "none", headSize: "", headCode: "",
  top: { term: "thimble-eye", fitting: "none", fittingSize: "", fittingCode: "" },
  bottoms: [{ term: "thimble-eye", fitting: "none", fittingSize: "", fittingCode: "" }],
  lengths: [4],
  qty: "2", unit: "lengths",
};

describe("layout", () => {
  it("draws Singmar as one free 4 m leg with thimble eyes at both ends", () => {
    const g = layout(SAMPLE_SPECS.singmar);
    expect(g.nodes).toEqual([]);
    expect(g.legs.map((l) => [l.length, l.endA.term, l.endB.term])).toEqual([[4, "thimble-eye", "thimble-eye"]]);
  });

  it("draws a 1-leg sling as one free leg carrying both ends and its length (SMS)", () => {
    const g = layout(SAMPLE_SPECS.sms);
    expect(g.nodes).toEqual([]);
    expect(g.legs).toHaveLength(1);
    expect(g.legs[0]!.length).toBe(6);
    expect(g.legs[0]!.endA.term).toBe("thimble-eye");
    expect(g.legs[0]!.endB.term).toBe("plain");
    expect("node" in g.legs[0]!.a || "node" in g.legs[0]!.b).toBe(false);
  });
});

describe("materials", () => {
  it("lists the rope and one thimble and ferrule per thimble eye (Singmar, 2 lengths)", () => {
    expect(materials(layout(singmar), "2")).toEqual([
      { item: "Wire rope 20mm 6x24 FC galv", qty: "8 m finished", note: "1 × 4 m, × 2" },
      { item: "Thimble 20mm (JIS)", qty: "4" },
      { item: "Ferrule 20mm aluminium", qty: "4" },
    ]);
  });

  it("adds nothing for the plain end, one thimble and ferrule for the eye (SMS, 1 length)", () => {
    const sms: Spec = {
      ...singmar,
      rope: { material: "wire", size: 10, construction: "6x37 FC", finish: "galv", grade: "" },
      bottoms: [{ ...singmar.bottoms[0]!, term: "plain" }],
      lengths: [6], qty: "1",
    };
    expect(materials(layout(sms), "1")).toEqual([
      { item: "Wire rope 10mm 6x37 FC galv", qty: "6 m finished", note: "1 × 6 m" },
      { item: "Thimble 10mm (JIS)", qty: "1" },
      { item: "Ferrule 10mm aluminium", qty: "1" },
    ]);
  });

  it("gives soft eyes a ferrule but no thimble, and lists sockets and solid thimbles", () => {
    const end = (term: Spec["top"]["term"]) => ({ term, fitting: "none" as const, fittingSize: "", fittingCode: "" });
    const soft: Spec = { ...singmar, rope: { ...singmar.rope, size: 26 }, top: end("soft-eye"), bottoms: [end("soft-eye")], lengths: [6] };
    expect(materials(layout(soft), "4").slice(1)).toEqual([{ item: "Ferrule 26mm aluminium", qty: "8" }]);
    const mixed: Spec = { ...singmar, top: end("solid-thimble"), bottoms: [end("closed-socket")] };
    expect(materials(layout(mixed), "1").slice(1)).toEqual([
      { item: "Solid thimble for 20mm rope", qty: "1" },
      { item: "Ferrule 20mm aluminium", qty: "1" },
      { item: "Closed spelter socket for 20mm rope", qty: "1" },
    ]);
  });
});

describe("describe", () => {
  it("words the sample slings like the paper FW", () => {
    expect(describeSling(SAMPLE_SPECS.singmar)).toBe("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr");
    expect(describeSling(SAMPLE_SPECS.sms)).toBe("10mm (6x37 FC) galv, thimble eye one end, plain other end, 6 mtr");
  });
  it("leaves the length out until one is given", () => {
    expect(describeSling({ ...SAMPLE_SPECS.singmar, lengths: [0] })).toBe("20mm (6x24 FC) galv, thimble eye both ends");
  });
});

describe("graphBounds", () => {
  it("crops a 1-leg drawing around its two ends, with room for labels", () => {
    expect(graphBounds(layout(SAMPLE_SPECS.singmar))).toBe("10 100 580 100");
  });
  it("has nothing to crop when nothing is drawn", () => {
    expect(graphBounds({ nodes: [], legs: [] })).toBeNull();
  });
});
