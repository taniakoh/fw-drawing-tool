import { describe, expect, it } from "vitest";
import type { SlingDraft } from "./fw.js";
import { advice, description, layout, newSpec, SAMPLE_SPECS, withLegs, withMaterial, withRopeSize, type Graph, type Spec } from "./sling.js";
import * as draft from "./slingDraft.js";

const { singmar, altechA, altechB, holeeA } = SAMPLE_SPECS; // 1-leg wire "2 lengths", 4-leg wire "2 sets", 4-leg chain "1 set", 4-leg wire in two lengths
const blank: SlingDraft = { description: "", quantity: "" };
/** A Sling finished in Guided, or changed in Custom since, with the line Guided wrote. */
const drawn = (spec: Spec, over: Partial<SlingDraft> = {}, source: "guided" | "custom" = "guided"): SlingDraft =>
  ({ description: description(spec), quantity: "2 sets", drawing: { source, spec, graph: layout(spec), finished: true }, ...over });
const inCustom = (spec: Spec, over: Partial<SlingDraft> = {}) => drawn(spec, over, "custom");
const unfinished = (s: SlingDraft): SlingDraft => ({ ...s, drawing: { ...s.drawing!, finished: false } });
/** Answer with the answers as they are now, changed by `f`. */
const answer = (s: SlingDraft, f: (spec: Spec) => Spec) => draft.answer(s, f(draft.answersOf(s)!));
const pickLegs = (s: SlingDraft, n: number) => answer(s, (spec) => withLegs(spec, n));
const longer = (s: Spec, m: number): Spec => ({ ...s, lengths: s.lengths.map(() => m) });
/** The same legs, put somewhere else on the drawing: an older layout, or parts moved in Custom. */
const moved = (g: Graph): Graph => ({ ...g, nodes: g.nodes.map((n) => ({ ...n, x: n.x + 10 })) });
const stretched = (g: Graph, m: number, only?: string): Graph => ({ ...g, legs: g.legs.map((l) => (!only || l.id === only ? { ...l, length: m } : l)) });

describe("answersOf", () => {
  it("starts from the usual answers and the quantity already typed; a Custom drawing from scratch has none", () => {
    expect(draft.answersOf(blank)).toEqual(newSpec());
    expect(draft.answersOf({ ...blank, quantity: "4 sets" })).toEqual({ ...newSpec(), qty: "4", unit: "sets" });
    expect(draft.answersOf(draft.startCustom(blank))).toBeNull();
  });

  it.each([
    ["5 lengths", "5", "lengths"], ["5", "5", "sets"], ["2Sets", "2", "sets"], ["as needed", "", "sets"], ["to be settled, 3 length", "", "lengths"],
  ] as const)("takes the quantity from the text %j, not the copy in the answers", (quantity, qty, unit) => {
    expect(draft.answersOf(drawn(altechA, { quantity }))).toEqual({ ...altechA, qty, unit });
  });

  it("gives the saved answers themselves when they agree with the text", () => {
    expect(draft.answersOf(drawn(altechA))).toBe(altechA);
  });
});

describe("answer", () => {
  it("draws the first answer as an unfinished Guided drawing, with no line yet", () => {
    const next = pickLegs({ ...blank, quantity: "4 lengths" }, 2);
    expect(next).toMatchObject({ description: "", quantity: "4 sets", drawing: { source: "guided", finished: false, spec: { legs: 2, qty: "4", unit: "sets" } } });
    expect(next.drawing!.graph).toEqual(layout(next.drawing!.spec!));
  });

  it("keeps a finished sling finished, and the line Guided wrote up to date", () => {
    const next = answer(drawn(singmar), (s) => longer(s, 5));
    expect(next.drawing).toMatchObject({ source: "guided", finished: true });
    expect(next.description).toBe(description(longer(singmar, 5)));
    expect(next.drawing!.graph.legs[0]!.length).toBe(5);
  });

  it.each([
    ["a stray space after it", (line: string) => `${line} `],
    ["other capitals", (line: string) => line.toUpperCase()],
    ["its length rounded, as before Dec 2026", (line: string) => line.replace("10.75 mtr", "10.8 mtr")],
    ["nothing in it", () => ""],
  ])("still writes a line with %s", (_, saved) => {
    const spec = longer(singmar, 10.75);
    expect(answer(drawn(spec, { description: saved(description(spec)) }), (s) => longer(s, 5)).description).toBe(description(longer(singmar, 5)));
  });

  it("keeps a line the requestor wrote", () => {
    expect(answer(drawn(singmar, { description: "Spare for Jurong yard" }), (s) => longer(s, 5)).description).toBe("Spare for Jurong yard");
  });

  it.each([
    ["5 sets", 4, "5 sets"], ["5 sets", 3, "5 sets"], ["5 sets", 1, "5 lengths"], ["1 set", 1, "1 length"], ["2 Sets", 1, "2 lengths"], ["2sets", 1, "2lengths"],
    ["5", 4, "5"], ["5", 1, "5 lengths"], ["2 sets + 1 spare", 1, "2 lengths + 1 spare"], ["as needed", 1, "as needed"], ["to be settled", 1, "to be settled"], ["", 1, ""],
  ] as const)("has %j on a 4-leg sling; picking %i legs: %j", (quantity, legs, after) => {
    const next = pickLegs(drawn(altechA, { quantity }), legs);
    expect(next.quantity).toBe(after);
    expect(draft.answersOf(next)!.unit).toBe(legs === 1 ? "lengths" : "sets");
  });

  it("writes the quantity from the How many question", () => {
    expect(answer(drawn(altechA), (s) => ({ ...s, qty: "1" })).quantity).toBe("1 set");
    expect(answer(drawn(altechA), (s) => ({ ...s, qty: "" })).quantity).toBe("");
    expect(answer(drawn(altechA), (s) => ({ ...s, unit: "lengths" })).quantity).toBe("2 lengths");
  });
});

describe("finishGuided", () => {
  it("finishes the drawing and writes the line, an empty one too", () => {
    const next = draft.finishGuided(unfinished(drawn(singmar, { description: "", quantity: "2 lengths" })));
    expect(next).toEqual(drawn(singmar, { quantity: "2 lengths" }));
  });

  it("keeps a line the requestor wrote", () => {
    expect(draft.finishGuided(unfinished(drawn(singmar, { description: "Tag in red" }))).description).toBe("Tag in red");
  });
});

describe("changeAnswers", () => {
  it("gives up Custom changes for the answers' own drawing, with the quantity and line as they are", () => {
    const s = inCustom(holeeA, { quantity: "5 sets", description: "Tag in red" });
    const next = draft.changeAnswers({ ...s, drawing: { ...s.drawing!, graph: { ...s.drawing!.graph, legs: s.drawing!.graph.legs.slice(0, 3) } } });
    expect(next).toEqual(drawn({ ...holeeA, qty: "5" }, { quantity: "5 sets", description: "Tag in red" }));
  });

  it("puts parts moved in Custom back where the answers draw them", () => {
    const s = inCustom(altechB);
    expect(draft.changeAnswers({ ...s, drawing: { ...s.drawing!, graph: moved(layout(altechB)) } }).drawing!.graph).toEqual(layout(altechB));
  });

  it("keeps lengths changed in Custom when the legs are the same", () => {
    const next = draft.changeAnswers(draft.editInCustom(drawn(altechB), stretched(layout(altechB), 10.5)));
    expect(next.drawing!.graph.legs.map((l) => l.length)).toEqual([10.5, 10.5, 10.5, 10.5]);
  });

  it("changes nothing on a sling still as Guided drew it, or one with no answers", () => {
    const s = drawn(altechA), own = draft.finishCustom(draft.startCustom(blank));
    expect(draft.changeAnswers(s)).toBe(s);
    expect(draft.changeAnswers(own)).toBe(own);
  });
});

describe("startCustom and clearDrawing", () => {
  it.each([
    ["startCustom", draft.startCustom, { source: "custom", spec: null, graph: { nodes: [], legs: [] }, finished: false }],
    ["clearDrawing", draft.clearDrawing, null],
  ] as const)("%s drops the drawing and the line Guided wrote for it, and keeps the quantity and a typed line (#95)", (_, change, drawing) => {
    expect(change(drawn(singmar))).toEqual({ description: "", quantity: "2 sets", drawing });
    expect(change(inCustom(singmar)).description).toBe("");
    expect(change(drawn(singmar, { description: "Tag in red" })).description).toBe("Tag in red");
  });
});

describe("editInCustom", () => {
  it("makes a Guided drawing a Custom one, still finished, and leaves the answers and line alone while no length changes", () => {
    const graph = moved(layout(altechB));
    expect(draft.editInCustom(drawn(altechB), graph)).toEqual({ ...drawn(altechB), drawing: { source: "custom", spec: altechB, graph, finished: true } });
  });

  it("follows the drawing's lengths, per leg once they differ, and writes Guided's line again", () => {
    const all = draft.editInCustom(drawn(altechB), stretched(layout(altechB), 10.5));
    expect(all.drawing!.spec!.lengths).toEqual([10.5, 10.5, 10.5, 10.5]);
    expect(all.drawing!.spec!.lengthsPerLeg).toBeFalsy();
    expect(all.description).toBe(description(longer(altechB, 10.5)));
    const one = draft.editInCustom(drawn(altechB), stretched(layout(altechB), 8, "l2"));
    expect(one.drawing!.spec).toMatchObject({ lengths: [6, 8, 6, 6], lengthsPerLeg: true });
    expect(one.description).toMatch(/, 3 × 6 mtr \+ 1 × 8 mtr$/);
  });

  it("leaves the lengths and line alone once a leg was added or removed", () => {
    const g = stretched(layout(altechB), 10.5);
    for (const legs of [g.legs.slice(0, 3), [...g.legs, { ...g.legs[0]!, id: "l5" }]]) {
      const next = draft.editInCustom(drawn(altechB), { ...g, legs });
      expect(next.drawing!.spec).toBe(altechB);
      expect(next.description).toBe(description(altechB));
    }
  });

  it.each([
    ["4-leg 16mm alloy chain, 6 mtr", "4-leg 16mm alloy chain, 10.5 mtr"],
    // said twice, not at all, or only inside another number: left to the requestor
    ["6 mtr, cut to 6 mtr", "6 mtr, cut to 6 mtr"],
    ["4-leg chain sling", "4-leg chain sling"],
    ["4-leg chain, 16 mtr", "4-leg chain, 16 mtr"],
  ])("on a typed line %j gives %j", (line, after) => {
    expect(draft.editInCustom(drawn(altechB, { description: line }), stretched(layout(altechB), 10.5)).description).toBe(after);
  });

  it("knows a length saved rounded to 10 cm, in Guided's line and a typed one", () => {
    const from = longer(singmar, 10.75), g = stretched(layout(from), 12.25);
    expect(draft.editInCustom(drawn(from, { description: description(from).replace("10.75", "10.8") }), g).description).toBe(description(longer(singmar, 12.25)));
    expect(draft.editInCustom(drawn(from, { description: "Spare rope, 10.8 mtr" }), g).description).toBe("Spare rope, 12.25 mtr");
  });

  it("does nothing to a sling with no drawing", () => {
    expect(draft.editInCustom(blank, layout(singmar))).toBe(blank);
  });
});

describe("finishCustom", () => {
  it("finishes the drawing and changes nothing else", () => {
    const s = unfinished(inCustom(altechA, { description: "" }));
    expect(draft.finishCustom(s)).toEqual({ ...s, drawing: { ...s.drawing, finished: true } });
    expect(draft.finishCustom(blank)).toBe(blank);
  });
});

describe("applyFix", () => {
  const wrong: Spec = { ...altechB, bottoms: altechB.bottoms.map((b, i) => (i === 2 ? { ...b, fittingSize: "13" } : b)) };
  const fix = advice(layout(wrong), "1 set").find((n) => n.text === "Leg 3: the clevis hook is 13mm but the chain is 16mm.")!.fix!;

  it("changes a Guided sling's answers, drawing and the line Guided wrote", () => {
    const next = draft.applyFix(drawn(wrong), fix);
    expect(next.drawing!.spec!.bottoms[2]!.fittingSize).toBe("16");
    expect(next.drawing!.graph.legs[2]!.endB.fittingSize).toBe("16");
    expect(next.description).toBe(description(next.drawing!.spec!));
    expect(next.description).not.toBe(description(wrong));
  });

  it("leaves a typed line alone, and an empty one unless Guided is open", () => {
    expect(draft.applyFix(drawn(wrong, { description: "Tag in red" }), fix, true).description).toBe("Tag in red");
    expect(draft.applyFix(drawn(wrong, { description: "" }), fix).description).toBe("");
    expect(draft.applyFix(drawn(wrong, { description: "" }), fix, true).description).toMatch(/^4-leg 16mm/);
    expect(draft.applyFix(unfinished(drawn(wrong, { description: "" })), fix).description).toBe("");
  });

  it("changes only the drawing in Custom", () => {
    const s = inCustom(wrong), next = draft.applyFix(s, fix);
    expect(next.drawing!.graph.legs[2]!.endB.fittingSize).toBe("16");
    expect(next).toEqual({ ...s, drawing: { ...s.drawing, graph: next.drawing!.graph } });
  });
});

describe("setQuantity and writeLine", () => {
  it("sets the number or the unit alone on a Guided sling, its answers following and an empty line staying empty", () => {
    const s = drawn(altechA, { description: "" });
    expect(draft.setQuantity(s, { qty: "1" })).toMatchObject({ quantity: "1 set", description: "", drawing: { finished: true, spec: { qty: "1", unit: "sets" } } });
    expect(draft.setQuantity(s, { unit: "lengths" })).toMatchObject({ quantity: "2 lengths", drawing: { spec: { qty: "2", unit: "lengths" } } });
    // a unit picked before any number is kept for the number to come
    expect(draft.setQuantity(draft.setQuantity(draft.setQuantity(s, { qty: "" }), { unit: "lengths" }), { qty: "3" }).quantity).toBe("3 lengths");
  });

  it("keeps the drawing as it was saved (#100)", () => {
    const s = drawn(altechA), graph = moved(layout(altechA));
    expect(draft.setQuantity({ ...s, drawing: { ...s.drawing!, graph } }, { qty: "5" }).drawing!.graph).toEqual(graph);
  });

  it("takes any text, and the answers read it from then on", () => {
    const s = draft.setQuantity(inCustom(altechA), "5 sets");
    expect(s).toEqual(inCustom(altechA, { quantity: "5 sets" }));
    expect(draft.answersOf(s)!.qty).toBe("5");
    expect(draft.setQuantity(blank, "as needed")).toEqual({ ...blank, quantity: "as needed" });
  });

  it("writes the line and nothing else", () => {
    expect(draft.writeLine(drawn(singmar), "Tag in red")).toEqual(drawn(singmar, { description: "Tag in red" }));
  });
});

describe("isGuidedLine", () => {
  it("knows a line Guided wrote with 0mm for a missing size, or Alloy chain with a capital", () => {
    const noSize = withMaterial(altechA, "chain"), sized = withRopeSize(noSize, 16);
    expect(draft.isGuidedLine(description(noSize), noSize)).toBe(true);
    expect(draft.isGuidedLine(description(noSize).replace("?mm", "0mm"), noSize)).toBe(true);
    expect(draft.isGuidedLine(description(sized).replace("alloy chain", "Alloy chain"), sized)).toBe(true);
    expect(draft.isGuidedLine("4-leg chain sling", noSize)).toBe(false);
  });
});
