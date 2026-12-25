import { describe, expect, it } from "vitest";
import { addLeg, addNode, dragLength, dragPart, EMPTY_GRAPH, setLengths } from "./custom.js";
import { anchorPoint, end, endReach, layout, layoutAgain, newSpec, SAMPLE_SPECS, SHORT_ROPE, toScale, WIRE_ADDONS, WIRE_TERMS, withClutch, withLegs, withMaterial, withRopeSize, type End, type Graph, type Spec } from "./sling.js";

/** C&C's sling (#100): 8mm chain on a masterlink assembly. */
const chain = (lengths: number[], head: Spec["head"] = "assembly"): Spec =>
  ({ ...withRopeSize(withMaterial(withLegs(newSpec(), lengths.length), "chain"), 8), head, headSize: "13", lengthsPerLeg: true, lengths });
const wire = (lengths: number[], term: End, head: Spec["head"] = "assembly"): Spec =>
  ({ ...withLegs(newSpec(), lengths.length), head, headSize: "13", lengthsPerLeg: true, lengths, top: end("thimble-eye"), bottoms: lengths.map(() => term) });
const ends = (g: Graph, i: number) => { const l = g.legs[i]!; return { l, a: anchorPoint(g, l.a), b: anchorPoint(g, l.b) }; };
const drawn = (g: Graph, i: number) => { const { a, b } = ends(g, i); return Math.hypot(b.x - a.x, b.y - a.y); };
const drop = (g: Graph, i: number) => { const { a, b } = ends(g, i); return b.y - a.y; };
/** How much rope or chain shows between a leg's end parts. */
const shows = (g: Graph, i: number) => { const { l } = ends(g, i); return drawn(g, i) - endReach(l.endA) - endReach(l.endB) - (l.clutch ? 26 : 0); };
const bottoms = (g: Graph) => g.legs.map((l) => l.b);
/** No leg on the masterlink is drawn longer than one with a greater length. */
const inOrder = (g: Graph) => g.legs.every((l, i) => g.legs.every((m, j) => l.length >= m.length || drop(g, i) <= drop(g, j)));

describe("Short legs keep some rope or chain showing (#100)", () => {
  it("draws C&C's 0.8 m legs beside 3 m ones with chain between hammerlock and hook, level", () => {
    const g = layout(chain([0.8, 0.8, 3, 3]));
    for (const i of [0, 1]) expect(shows(g, i)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
    expect(drop(g, 0)).toBe(drop(g, 1));
    expect(bottoms(g).slice(2)).toEqual([{ x: 365, y: 360 }, { x: 495, y: 360 }]);
  });

  it.each([[[0.5, 30]], [[30, 0.5]], [[0.5, 0.5, 30]], [[0.5, 1, 2, 30]], [[1, 1, 1, 1.2]], [[0.8, 3, 3, 0.8]]])("in every mix of lengths, a shorter leg never longer than a longer one: %j", (lengths) => {
    for (const head of ["masterlink", "assembly", "none"] as const) {
      const g = layout(chain(lengths, head));
      expect(inOrder(g)).toBe(true);
      lengths.forEach((_, i) => expect(shows(g, i)).toBeGreaterThanOrEqual(SHORT_ROPE - 1));
      expect(g.legs.map((l) => l.length)).toEqual(lengths);
    }
  });

  it("fills the space with a single leg, or legs of one length, as before", () => {
    expect(bottoms(layout(chain([0.5], "none")))).toEqual([{ x: 530, y: 150 }]);
    expect(bottoms(layout(chain([0.5, 0.5], "masterlink"))).map((b) => "y" in b && b.y)).toEqual([360, 360]);
  });

  it("holds for every rope end and fitting, below every masterlink; at least a gap where parts leave no room", () => {
    for (const head of ["masterlink", "assembly"] as const) for (const term of WIRE_TERMS) for (const fitting of WIRE_ADDONS) {
      const g = layout(wire([0.5, 30, 30], end(term, fitting), head));
      expect(shows(g, 0), `${head} ${term} ${fitting}`).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
      expect(inOrder(g)).toBe(true);
    }
    const clutch = layout(withClutch(chain([0.5, 3, 3, 3]), 0, true));
    expect(shows(clutch, 0)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
  });

  it("draws a longer leg with small parts at least as long as a shorter one with big parts", () => {
    const s = wire([0.5, 0.6, 10], end("plain"));
    const g = layout({ ...s, bottomsPerLeg: true, bottoms: [end("clipped-eye", "shackle"), end("plain"), end("plain")] });
    expect(shows(g, 0)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
    expect(inOrder(g)).toBe(true);
  });

  it("keeps a loose leg's rope showing too", () => {
    const one = addLeg(EMPTY_GRAPH, "wire", { x: 60, y: 100 }, { x: 520, y: 100 });
    const two = addLeg(one.graph, "wire", { x: 60, y: 300 }, { x: 520, y: 300 });
    const g = setLengths(two.graph, [one.id], 30);
    const r = toScale(g, setLengths(g, [two.id], 0.5));
    expect(shows(r, 1)).toBeCloseTo(SHORT_ROPE, -0.5);
  });

  it("leaves a leg with no length, and one between two masterlinks, where they are", () => {
    expect(bottoms(layout(chain([0, 3], "masterlink")))[0]).toEqual({ x: 205, y: 360 });
    const m1 = addNode(EMPTY_GRAPH, "masterlink", { x: 150, y: 70 }), m2 = addNode(m1.graph, "masterlink", { x: 250, y: 70 });
    const l = addLeg(m2.graph, "wire", { x: 150, y: 80 }, { x: 250, y: 80 });
    expect(bottoms(toScale(l.graph, setLengths(l.graph, [l.id], 0.5)))).toEqual(bottoms(l.graph));
  });
});

describe("Changing a short leg's length (#100)", () => {
  it("moves no other leg", () => {
    const g = layout(chain([1, 1, 1, 3]));
    const r = toScale(g, setLengths(g, ["l4"], 1.2));
    expect(bottoms(r).slice(0, 3)).toEqual(bottoms(g).slice(0, 3));
    expect(shows(r, 3)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
    expect(inOrder(r)).toBe(true);
    const s = toScale(g, setLengths(g, ["l2"], 0.5));
    expect(bottoms(s)).toEqual(bottoms(g)); // both already as short as they are drawn
  });

  it("keeps a leg no longer than a longer one drawn short, when the longest has big parts", () => {
    const s = wire([1, 1.1, 1.2, 10], end("plain"));
    let g = layout({ ...s, bottomsPerLeg: true, bottoms: [end("plain"), end("plain"), end("clipped-eye", "shackle"), end("plain")] });
    g = toScale(g, setLengths(g, ["l4"], 0.9));
    const r = toScale(g, setLengths(g, ["l4"], 1));
    expect(inOrder(r)).toBe(true);
    expect(bottoms(r).slice(0, 3)).toEqual(bottoms(g).slice(0, 3));
  });

  it("lengthens only the longer legs that would end up shorter than it, when its own parts are bigger", () => {
    const s = wire([1, 1.2, 10], end("plain"));
    const g = layout({ ...s, bottomsPerLeg: true, bottoms: [end("plain"), end("clipped-eye", "shackle"), end("plain")] });
    const r = toScale(g, setLengths(g, ["l2"], 0.9));
    expect(shows(r, 1)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
    expect(inOrder(r)).toBe(true);
    expect(bottoms(r)[2]).toEqual(bottoms(g)[2]);
  });

  it("stops at the same place while its arrow is dragged as when it is let go", () => {
    const g = layout(chain([0.8, 0.8, 3, 3]));
    const pulled = dragLength(g, { legs: ["l3"], which: "b" }, -400);
    expect(bottoms(toScale(g, pulled, "b"))).toEqual(bottoms(pulled));
  });

  it("swings level all the way in, as there is room for its parts straight down", () => {
    const g = layout(chain([0.8, 0.8, 3, 3]));
    const r = dragPart(g, { type: "leg", id: "l1" }, { x: 80, y: 0 });
    expect(drop(r, 0)).toBe(drop(g, 0));
  });
});

describe("Saved drawings stay as saved (ADR 0003)", () => {
  /** C&C's sling as main drew it before short legs kept their chain. */
  const saved: Graph = (() => {
    const g = layout(chain([0.8, 0.8, 3, 3]));
    const at = [{ x: 234, y: 202 }, { x: 266, y: 218 }, { x: 365, y: 360 }, { x: 495, y: 360 }];
    return { ...g, legs: g.legs.map((l, i) => ({ ...l, b: at[i]! })) };
  })();

  it("until a length changes: moving a masterlink or swinging a leg doesn't redraw the short ones", () => {
    expect(toScale(saved, saved)).toBe(saved);
    const swung = dragPart(saved, { type: "leg", id: "l4" }, { x: -30, y: 0 });
    expect(bottoms(swung).slice(0, 3)).toEqual(bottoms(saved).slice(0, 3));
    const moved = dragPart(saved, { type: "node", id: "n1" }, { x: 20, y: 0 });
    expect(bottoms(moved)).toEqual(bottoms(saved).map((b) => ("x" in b ? { x: b.x + 20, y: b.y } : b)));
  });

  it("and then only the leg changed is redrawn", () => {
    const r = toScale(saved, setLengths(saved, ["l1"], 0.9));
    expect(bottoms(r).slice(1)).toEqual(bottoms(saved).slice(1));
    expect(shows(r, 0)).toBeGreaterThanOrEqual(SHORT_ROPE - 1);
  });

  it("and in Guided, whatever else is answered: quantity, sizes, a hook's type", () => {
    const spec = chain([0.8, 0.8, 3, 3]);
    for (const s of [spec, { ...spec, qty: "5" }, withRopeSize(spec, 10), { ...spec, headSize: "16" }]) {
      const r = layoutAgain(saved, s);
      expect(bottoms(r)).toEqual(bottoms(saved));
      expect({ ...r, legs: r.legs.map((l) => ({ ...l, b: null })) }).toEqual({ ...layout(s), legs: layout(s).legs.map((l) => ({ ...l, b: null })) });
    }
    // another length, number of legs, masterlink, or parts of another size: laid out afresh
    for (const s of [chain([0.9, 0.8, 3, 3]), chain([0.8, 0.8, 3]), chain([0.8, 0.8, 3, 3], "masterlink"), withClutch(spec, 0, true)]) expect(layoutAgain(saved, s)).toEqual(layout(s));
    expect(layoutAgain(undefined, spec)).toEqual(layout(spec));
  });

  it("keeps the sample FWs' drawings, none of which has a leg that short", () => {
    expect(bottoms(layout(SAMPLE_SPECS.holeeA)).every((b) => "y" in b && b.y > 270)).toBe(true);
  });
});
