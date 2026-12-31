import { describe, expect, it } from "vitest";
import { advice, quantityIn, withQuantity, description, end, isGuidedLine, lengthsFromGraph, lineAfterLengths, parseEyeSize, layout, materials, newSpec, SAMPLE_SPECS, withClutch, withEyeSize, withFitting, withLegs, withMaterial, withRopeSize, withTerm, type Spec } from "./sling.js";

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
    expect(materials(layout(singmar), "2 lengths")).toEqual([
      { item: "Wire rope, 20mm thick (6x24 FC galv)", qty: "8 m total", note: "1 leg × 4 m, × 2 lengths, measured end to end" },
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
    expect(materials(layout(sms), "1 length")).toEqual([
      { item: "Wire rope, 10mm thick (6x37 FC galv)", qty: "6 m total", note: "1 leg × 6 m, measured end to end" },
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

describe("multi-leg and chain slings (sample FWs)", () => {
  it("lays Altech B out on an assembly with the grab hooks on legs 1-2 (left) and clevis hooks on 3-4", () => {
    const g = layout(SAMPLE_SPECS.altechB);
    expect(g.nodes.map((n) => [n.kind, n.size])).toEqual([["assembly", "38"]]);
    expect(g.legs.every((l) => "node" in l.a && l.a.node === g.nodes[0]!.id)).toBe(true);
    expect(g.legs.map((l) => l.endB.fitting)).toEqual(["grab-hook", "grab-hook", "clevis-hook", "clevis-hook"]);
    const xs = g.legs.map((l) => ("x" in l.b ? l.b.x : NaN));
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(g.legs.map((l) => l.endA.fitting)).toEqual(["hammerlock", "hammerlock", "hammerlock", "hammerlock"]);
  });

  it("lists Altech B's chain, assembly, 4 hammerlocks, 2 grab hooks (LHS) and 2 clevis hooks Bk", () => {
    expect(materials(layout(SAMPLE_SPECS.altechB), "1 set")).toEqual([
      { item: "Chain, 16mm thick (alloy)", qty: "24 m total", note: "4 legs × 6 m, chain only, without fittings" },
      { item: "Masterlink assembly 38mm", qty: "1" },
      { item: "Hammerlock 16mm + 3 link", qty: "4" },
      { item: "Clevis grab hook 16mm (LHS)", qty: "2" },
      { item: "Clevis hook 16mm Bk", qty: "2" },
    ]);
  });

  it("lists Ho Lee A's rope as 2 × 6 m + 2 × 8.5 m on a single 45mm Gunnebo PO masterlink", () => {
    const g = layout(SAMPLE_SPECS.holeeA);
    expect(g.nodes.map((n) => [n.kind, n.size, n.code])).toEqual([["masterlink", "45", "Gunnebo PO"]]);
    expect(materials(g, "1 set")).toEqual([
      { item: "Wire rope, 24mm thick (6x36 IWRC galv)", qty: "29 m total", note: "2 legs × 6 m + 2 legs × 8.5 m, measured end to end" },
      { item: "Masterlink 45mm Gunnebo PO", qty: "1" },
      { item: "Thimble 24mm (JIS)", qty: "8" },
      { item: "Ferrule 24mm aluminium", qty: "8" },
    ]);
  });

  it("multiplies Altech A's materials by 2 sets", () => {
    expect(materials(layout(SAMPLE_SPECS.altechA), "2 sets")).toEqual([
      { item: "Wire rope, 16mm thick (6x36 IWRC galv)", qty: "16 m total", note: "4 legs × 2 m, × 2 sets, measured end to end" },
      { item: "Masterlink assembly 25mm", qty: "2" },
      { item: "Thimble 16mm (JIS)", qty: "16" },
      { item: "Ferrule 16mm aluminium", qty: "16" },
      { item: "Shackle 4.75T Bow Sp", qty: "8" },
    ]);
  });

  it("gives Ho Lee B four lengths' worth of soft-eye ferrules", () => {
    expect(materials(layout(SAMPLE_SPECS.holeeB), "4 lengths")).toEqual([
      { item: "Wire rope, 26mm thick (6x36 IWRC galv)", qty: "24 m total", note: "1 leg × 6 m, × 4 lengths, measured end to end, 500mm soft eye both ends" },
      { item: "Ferrule 26mm aluminium", qty: "8" },
    ]);
  });

  it("draws longer legs lower when lengths differ, and all legs level when they match", () => {
    const y = (s: Spec) => layout(s).legs.map((l) => ("y" in l.b ? l.b.y : NaN));
    const [a, b, c, d] = y(SAMPLE_SPECS.holeeA);
    expect(a).toBe(b);
    expect(c).toBe(d);
    expect(c!).toBeGreaterThan(a!);
    expect(new Set(y(SAMPLE_SPECS.altechA)).size).toBe(1);
  });
});

describe("description line", () => {
  it.each([
    ["singmar", "20mm (6x24 FC) galv, thimble eye both ends, 4 mtr"],
    ["sms", "10mm (6x37 FC) galv, thimble eye top, plain bottom, 6 mtr"],
    ["holeeA", "4-leg 24mm (6x36 IWRC) galv, 45mm masterlink Gunnebo PO, thimble eye both ends, 2 × 6 mtr + 2 × 8.5 mtr"],
    ["holeeB", "26mm (6x36 IWRC) galv, 500mm soft eye both ends, 6 mtr"],
    ["altechA", "4-leg 16mm (6x36 IWRC) galv, 25mm masterlink assembly, thimble eye both ends, 4.75T shackle Bow Sp on each leg, 2 mtr"],
    ["altechB", "4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, legs 1-2 16mm clevis grab hook (LHS), legs 3-4 16mm clevis hook Bk, 6 mtr"],
  ] as const)("describes %s from its answers", (k, text) => {
    expect(description(SAMPLE_SPECS[k])).toBe(text);
  });
});

describe("lengths print as entered", () => {
  const holeeA = SAMPLE_SPECS.holeeA;
  const uneven: Spec = { ...holeeA, lengths: [12.5, 10.5, 10.75, 12.25], lengthsPerLeg: true };

  it("keeps the centimetres in the description and the materials", () => {
    expect(description(uneven)).toMatch(/, 1 × 12\.5 mtr \+ 1 × 10\.5 mtr \+ 1 × 10\.75 mtr \+ 1 × 12\.25 mtr$/);
    expect(materials(layout(uneven), "1 set")[0]).toMatchObject({
      qty: "46 m total", note: "1 leg × 12.5 m + 1 leg × 10.5 m + 1 leg × 10.75 m + 1 leg × 12.25 m, measured end to end",
    });
    expect(description({ ...SAMPLE_SPECS.singmar, lengths: [10.75] })).toMatch(/, 10\.75 mtr$/);
    expect(materials(layout({ ...SAMPLE_SPECS.singmar, lengths: [10.75] }), "3 lengths")[0]!.qty).toBe("32.25 m total");
  });

  it("adds lengths up without floating-point noise", () => {
    const legs2: Spec = { ...holeeA, legs: 2, lengths: [0.1, 0.2], lengthsPerLeg: true };
    expect(materials(layout(legs2), "1 set")[0]!.qty).toBe("0.3 m total");
    expect(materials(layout({ ...legs2, lengths: [1.1, 2.2] }), "3 sets")[0]!.qty).toBe("9.9 m total");
  });

  it("still knows a line saved when lengths were rounded to 10 cm as Guided's own", () => {
    const from: Spec = { ...SAMPLE_SPECS.singmar, lengths: [10.75] }, to: Spec = { ...from, lengths: [12.25] };
    const saved = description(from).replace("10.75 mtr", "10.8 mtr");
    expect(lineAfterLengths(saved, from, to)).toBe(description(to));
    expect(lineAfterLengths("Spare rope, 10.8 mtr", from, to)).toBe("Spare rope, 12.25 mtr");
    const savedUneven = description(uneven).replace("10.75", "10.8").replace("12.25", "12.3");
    const next: Spec = { ...uneven, lengths: [12.5, 10.5, 10.75, 13] };
    expect(lineAfterLengths(savedUneven, uneven, next)).toBe(description(next));
  });
});

describe("alloy chain (#46)", () => {
  it("starts new chain as alloy chain: nobody picks a grade", () => {
    expect(withMaterial(newSpec(), "chain").rope.grade).toBe("Alloy");
  });

  it("keeps the grade an older FW was saved with, in the description and materials", () => {
    const old: Spec = { ...SAMPLE_SPECS.altechB, rope: { ...SAMPLE_SPECS.altechB.rope, grade: "G80" } };
    expect(description(old)).toMatch(/^4-leg 16mm G80 chain, /);
    expect(materials(layout(old), "1 set")[0]!.item).toBe("Chain, 16mm thick (G80)");
  });
});

describe("answer helpers", () => {
  it("defaults a masterlink for 2 legs and an assembly for 3 or 4, and lets a changed head stand", () => {
    expect(withLegs(newSpec(), 2).head).toBe("masterlink");
    expect(withLegs(newSpec(), 3).head).toBe("assembly");
    const four = withLegs(newSpec(), 4);
    expect(four.head).toBe("assembly");
    expect(four.bottoms).toHaveLength(4);
    expect(four.lengths).toHaveLength(4);
    expect(four.unit).toBe("sets");
    const single = { ...four, head: "masterlink" as const };
    expect(withLegs(single, 4).head).toBe("masterlink");
    expect(withLegs(four, 1)).toMatchObject({ head: "none", unit: "lengths", bottoms: [four.bottoms[0]], lengths: [0] });
  });

  it("keeps a head the requestor chose when the leg count changes, and follows the usual one otherwise", () => {
    expect(withLegs(SAMPLE_SPECS.holeeA, 3).head).toBe("masterlink");
    expect(withLegs(withLegs(newSpec(), 2), 4).head).toBe("assembly");
  });

  it("keeps a unit chosen by hand when the same leg count is picked again", () => {
    const four = { ...withLegs(newSpec(), 4), unit: "lengths" as const };
    expect(withLegs(four, 4).unit).toBe("lengths");
  });

  it("gives chain a hammerlock of the chain size at the top, and follows a chain size change", () => {
    const fresh = withMaterial(withLegs(newSpec(), 4), "chain");
    expect(fresh.rope.material).toBe("chain");
    // no chain size picked yet, so the hammerlock has none either; it takes the chain's size when that is picked
    expect(fresh.rope.size).toBe(0);
    expect(fresh.top).toMatchObject({ term: "none", fitting: "hammerlock", fittingSize: "" });
    const chain = withRopeSize(fresh, 16);
    expect(chain.top.fittingSize).toBe("16");
    const bigger = withRopeSize(chain, 20);
    expect(bigger.top.fittingSize).toBe("20");
    expect(bigger.bottoms.every((b) => b.fitting === "none" || b.fittingSize === "20")).toBe(true);
    // a size typed by hand is left alone
    const odd = withRopeSize({ ...chain, top: { ...chain.top, fittingSize: "13" } }, 22);
    expect(odd.top.fittingSize).toBe("13");
    const wire = withMaterial(chain, "wire");
    expect(wire.top).toMatchObject({ term: "thimble-eye", fitting: "none" });
  });
});

describe("eye sizes on soft eyes (#51)", () => {
  const soft = (mm?: number) => withEyeSize(end("soft-eye"), mm);
  const holeeB = SAMPLE_SPECS.holeeB;

  it("keeps a soft eye's size in whole millimetres, and none when it is left empty", () => {
    expect(withEyeSize(end("soft-eye"), 500)).toEqual({ ...end("soft-eye"), eyeSize: 500 });
    expect(withEyeSize(end("soft-eye"), 499.6)).toEqual({ ...end("soft-eye"), eyeSize: 500 });
    expect(withEyeSize(soft(500), undefined)).toEqual(end("soft-eye"));
    expect(withEyeSize(soft(500), 0)).toEqual(end("soft-eye"));
  });

  it("gives only a soft eye a size: a thimble eye's comes from the thimble", () => {
    expect(withEyeSize(end("thimble-eye"), 500)).toEqual(end("thimble-eye"));
  });

  it("drops the size when a soft eye is changed to another termination", () => {
    expect(withTerm(soft(500), "thimble-eye")).toEqual(end("thimble-eye"));
    expect(withTerm(soft(500), "soft-eye")).toEqual(soft(500));
  });

  it("reads an eye size typed in: whole millimetres, nothing for empty or nonsense", () => {
    expect(parseEyeSize("500")).toBe(500);
    expect(parseEyeSize(" 450.4 ")).toBe(450);
    expect(parseEyeSize("")).toBeUndefined();
    expect(parseEyeSize("abc")).toBeUndefined();
    expect(parseEyeSize("-5")).toBeUndefined();
  });

  it("says the size in the description line: both ends when they match, otherwise top or bottom", () => {
    expect(description({ ...holeeB, top: soft(500), bottoms: [soft(500)] })).toBe("26mm (6x36 IWRC) galv, 500mm soft eye both ends, 6 mtr");
    expect(description({ ...holeeB, top: soft(500), bottoms: [soft(300)] })).toBe("26mm (6x36 IWRC) galv, 500mm soft eye top, 300mm soft eye bottom, 6 mtr");
    expect(description({ ...holeeB, top: soft(500), bottoms: [soft()] })).toBe("26mm (6x36 IWRC) galv, 500mm soft eye top, soft eye bottom, 6 mtr");
    expect(description({ ...holeeB, top: soft(), bottoms: [soft()] })).toBe("26mm (6x36 IWRC) galv, soft eye both ends, 6 mtr");
  });

  it("groups legs by their bottom eye size too", () => {
    const s: Spec = { ...holeeB, legs: 2, head: "masterlink", headSize: "32", top: soft(500), bottoms: [soft(300), soft(400)], lengths: [6, 6], bottomsPerLeg: true };
    expect(description(s)).toBe("2-leg 26mm (6x36 IWRC) galv, 32mm masterlink, 500mm soft eye top, leg 1 300mm soft eye bottom, leg 2 400mm soft eye bottom, 6 mtr");
  });

  it("says the sizes on the rope's materials line, leg by leg where legs differ", () => {
    const s: Spec = { ...holeeB, legs: 2, head: "masterlink", headSize: "32", top: soft(500), bottoms: [soft(500), soft()], lengths: [6, 6], bottomsPerLeg: true };
    expect(materials(layout(s), "1 set")[0]!.note).toBe("2 legs × 6 m, measured end to end, leg 1 500mm soft eye both ends, leg 2 500mm soft eye top");
    expect(materials(layout({ ...holeeB, top: soft(), bottoms: [soft()] }), "4")[0]!.note).toBe("1 leg × 6 m, × 4, measured end to end");
  });
});

describe("a Guided sling's lengths changed in Custom", () => {
  const altech = SAMPLE_SPECS.altechB;
  const stretched = (g: ReturnType<typeof layout>, m: number, only?: string) =>
    ({ ...g, legs: g.legs.map((l) => (!only || l.id === only ? { ...l, length: m } : l)) });

  it("follows the drawing's lengths, per leg once they differ", () => {
    const g = layout(altech);
    expect(lengthsFromGraph(altech, g)).toBeNull();
    const all = lengthsFromGraph(altech, stretched(g, 10.5))!;
    expect(all.lengths.slice(0, 4)).toEqual([10.5, 10.5, 10.5, 10.5]);
    expect(all.lengthsPerLeg).toBeFalsy();
    const one = lengthsFromGraph(altech, stretched(g, 8, "l2"))!;
    expect(one.lengths.slice(0, 4)).toEqual([6, 8, 6, 6]);
    expect(one.lengthsPerLeg).toBe(true);
  });

  it("leaves the lengths alone once a leg was added or removed", () => {
    const g = layout(altech);
    expect(lengthsFromGraph(altech, { ...g, legs: g.legs.slice(0, 3) })).toBeNull();
  });

  it("rewrites the printed line Guided wrote, and swaps the length in a typed one", () => {
    const to = lengthsFromGraph(altech, stretched(layout(altech), 10.5))!;
    expect(lineAfterLengths(description(altech), altech, to)).toBe(description(to));
    expect(lineAfterLengths("4-leg 16mm alloy chain, clevis hook, 6 mtr", altech, to)).toBe("4-leg 16mm alloy chain, clevis hook, 10.5 mtr");
    // said twice, not at all, or only inside another number: left to the requestor
    expect(lineAfterLengths("6 mtr, cut to 6 mtr", altech, to)).toBe("6 mtr, cut to 6 mtr");
    expect(lineAfterLengths("4-leg chain sling", altech, to)).toBe("4-leg chain sling");
    expect(lineAfterLengths("4-leg chain, 16 mtr", altech, to)).toBe("4-leg chain, 16 mtr");
  });
});

describe("a rope or chain with no size", () => {
  const toChain = withMaterial(SAMPLE_SPECS.altechA, "chain");
  const toWire = withMaterial(SAMPLE_SPECS.altechB, "wire");
  const checks = (s: Spec) => advice(layout(s), "2 sets").filter((a) => a.level === "warn");

  it("gets a Check about the size question, first in the list so the fittings that follow it come after", () => {
    expect(checks(toChain)[0]).toEqual({ level: "warn", missing: true, about: "size", text: "Legs 1-4: the chain has no size." });
    expect(checks(toWire)[0]).toEqual({ level: "warn", missing: true, about: "size", text: "Legs 1-4: the wire rope has no size." });
    expect(checks(withMaterial(SAMPLE_SPECS.singmar, "chain"))[0]!.text).toBe("The chain has no size.");
  });

  it("names only the legs without one when a Custom drawing mixes sizes", () => {
    const g = layout(SAMPLE_SPECS.altechB);
    const legs = g.legs.map((l, i) => (i === 1 ? { ...l, rope: { ...l.rope, size: 0 } } : l));
    expect(advice({ ...g, legs }, "1 set")[0]!.text).toBe("Leg 2: the chain has no size.");
  });

  it("no longer gets the Check once the size is picked", () => {
    expect(checks(withRopeSize(toChain, 13)).some((a) => a.about === "size")).toBe(false);
    expect(checks(SAMPLE_SPECS.altechA)).toEqual([]);
  });

  it("says the size is missing on the materials list, never 0mm", () => {
    expect(materials(layout(toChain), "2 sets")[0]).toMatchObject({ item: "Chain, no size (alloy)", qty: "16 m total" });
    const wire = materials(layout(toWire), "1 set").map((l) => l.item);
    expect(wire).toEqual(["Wire rope, no size (6x24 FC galv)", "Masterlink assembly 38mm", "Thimble (no size)", "Ferrule aluminium (no size)"]);
    for (const term of ["solid-thimble", "closed-socket", "open-socket", "stopper", "clipped-eye"] as const) {
      const s = { ...toWire, top: withTerm(toWire.top, term, toWire.rope) };
      for (const l of materials(layout(s), "1 set")) expect(l.item).not.toMatch(/\b0mm/);
    }
  });

  it("leaves the parts sized to it without a size too, until it is picked", () => {
    const clutched = withClutch(toChain, "all", true);
    expect(clutched.clutches![0]!.size).toBe("");
    expect(withRopeSize(clutched, 13).clutches![0]!.size).toBe("13");
    const clips = withTerm(toWire.top, "clipped-eye", toWire.rope).clips!;
    expect(clips.size).toBe("");
  });

  it("doesn't compare a fitting with a size that isn't there, or suggest a 0mm hammerlock", () => {
    const s: Spec = { ...toChain, top: withFitting(toChain.top, "none"), bottoms: toChain.bottoms.map((b) => ({ ...b, fittingSize: "16" })) };
    const texts = advice(layout(s), "1 set").map((a) => `${a.text} ${a.fix?.label ?? ""}`);
    expect(texts.filter((t) => /\b0mm/.test(t))).toEqual([]);
    expect(texts).toContain("Join the chain to the masterlink assembly with a hammerlock. Add hammerlock");
  });

  it("writes ? in the printed line, and still knows a line Guided wrote with 0mm", () => {
    expect(description(toChain)).toMatch(/^4-leg \?mm alloy chain, /);
    expect(isGuidedLine(description(toChain).replace("?mm", "0mm"), toChain)).toBe(true);
    expect(isGuidedLine("4-leg chain sling", toChain)).toBe(false);
  });
});

describe("the quantity as typed is the real one (#133)", () => {
  const s = SAMPLE_SPECS.altechA; // "2 sets"

  it("reads the answers' quantity from the text, and changes nothing when they agree", () => {
    expect(withQuantity(s, "2 sets")).toBe(s);
    expect(withQuantity(s, "5 lengths")).toMatchObject({ qty: "5", unit: "lengths" });
    expect(withQuantity(s, "5")).toMatchObject({ qty: "5", unit: "sets" });
    expect(withQuantity(s, "as needed")).toMatchObject({ qty: "", unit: "sets" });
  });

  it.each([
    ["5 sets", "lengths", "5 lengths"], ["1 set", "lengths", "1 length"], ["2 Lengths", "sets", "2 sets"], ["5", "sets", "5 sets"], ["2sets", "lengths", "2lengths"],
    ["2 sets + 1 spare", "lengths", "2 lengths + 1 spare"], ["as needed", "sets", "as needed"], ["to be settled", "lengths", "to be settled"], ["", "sets", ""],
  ] as const)("counts %j in %s: %j", (text, unit, after) => expect(quantityIn(text, unit)).toBe(after));
});
