import { describe, expect, it } from "vitest";
import { addLeg, addNode, CANVAS, defaultSpot, DOUBLE_EVERY, dragLength, EMPTY_GRAPH, dragPart, endAt, evenMarks, fitView, legsShrunk, nudgeLength, nudgePart, partUnder, stepLength, parseMetres, putFitting, putTerm, remove, setEnd, setLengths, ropeFor, ropeForAll, stretchEnd, WHOLE, ZOOM, zoomView, clampView, widenView, resizeView, inView, outView, atOut, atIn, zoomPercent, zoomTo } from "./custom.js";
import { anchorPoint, end, endReach, layout, legReach, materials, SAMPLE_SPECS, SHORT_ROPE, toScale, withEyeSize, type Graph, type Leg } from "./sling.js";

/** Draw by hand what Guided draws for Singmar: one 20mm 6x24 FC galv leg, thimble eye both ends, 4 m. */
function handDrawnSingmar(): Graph {
  const { graph, id } = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
  return { ...graph, legs: graph.legs.map((l) => (l.id === id ? { ...l, length: 4, rope: { ...l.rope, size: 20, construction: "6x24 FC" } } : l)) };
}

describe("Custom drawing", () => {
  it("works out the same materials as the same sling drawn in Guided", () => {
    expect(materials(handDrawnSingmar(), "2 lengths")).toEqual(materials(layout(SAMPLE_SPECS.singmar), "2 lengths"));
  });

  it("hangs a leg on the masterlink it starts on, and leaves it loose when it starts in the open", () => {
    const m = addNode(EMPTY_GRAPH, "assembly", { x: 300, y: 70 });
    const hung = addLeg(m.graph, "wire", { x: 300, y: 80 }, { x: 200, y: 360 });
    expect(hung.graph.legs[0]!.a).toEqual({ node: m.id, slot: 0 });
    const loose = addLeg(hung.graph, "chain", { x: 60, y: 300 }, { x: 60, y: 480 });
    expect(loose.graph.legs[1]!.a).toEqual({ x: 60, y: 300 });
    // the second leg on a masterlink takes the next slot
    const second = addLeg(hung.graph, "wire", { x: 300, y: 80 }, { x: 400, y: 360 });
    expect(second.graph.legs[1]!.a).toEqual({ node: m.id, slot: 1 });
  });

  it("never loops a leg back onto the masterlink it hangs from", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const r = addLeg(m.graph, "wire", { x: 300, y: 80 }, { x: 302, y: 90 });
    expect(r.graph.legs[0]!.b).toEqual({ x: 302, y: 90 });
  });

  it("gives new legs the rope of the last leg of the same kind, and thimble eyes on wire", () => {
    const a = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const sized = { ...a.graph, legs: a.graph.legs.map((l) => ({ ...l, rope: { ...l.rope, size: 24 } })) };
    const b = addLeg(sized, "wire", { x: 70, y: 220 }, { x: 530, y: 220 });
    expect(b.graph.legs[1]!.rope.size).toBe(24);
    expect(b.graph.legs[1]!.endA.term).toBe("thimble-eye");
    const c = addLeg(b.graph, "chain", { x: 70, y: 290 }, { x: 530, y: 290 });
    expect(c.graph.legs[2]!.rope.material).toBe("chain");
    expect(c.graph.legs[2]!.endA.term).toBe("none");
  });

  it("puts rope ends and fittings on the leg end they are dropped on; chain takes fittings only, at its size", () => {
    const w = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const at = endAt(w.graph, { x: 520, y: 155 })!;
    expect(at).toEqual({ id: w.id, which: "b" });
    expect(putTerm(w.graph, at.id, at.which, "soft-eye").legs[0]!.endB.term).toBe("soft-eye");
    const c = addLeg(EMPTY_GRAPH, "chain", { x: 300, y: 100 }, { x: 300, y: 400 });
    expect(putTerm(c.graph, c.id, "b", "soft-eye")).toBe(c.graph);
    expect(putFitting(c.graph, c.id, "b", "grab-hook").legs[0]!.endB).toMatchObject({ fitting: "grab-hook", fittingSize: "16" });
  });

  it("drops a soft eye's size when another rope end is dropped on it (#51)", () => {
    const w = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const soft = setEnd(putTerm(w.graph, w.id, "b", "soft-eye"), w.id, "b", (e) => withEyeSize(e, 500));
    expect(soft.legs[0]!.endB.eyeSize).toBe(500);
    expect(putTerm(soft, w.id, "b", "thimble-eye").legs[0]!.endB).toEqual(end("thimble-eye"));
  });

  it("deletes a masterlink but keeps its legs where they hung; deletes legs; clears an end", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const a = addLeg(m.graph, "wire", { x: 300, y: 80 }, { x: 200, y: 360 });
    const b = addLeg(a.graph, "wire", { x: 300, y: 80 }, { x: 400, y: 360 });
    const noNode = remove(b.graph, { type: "node", id: m.id });
    expect(noNode.nodes).toHaveLength(0);
    expect(noNode.legs[0]!.a).toEqual(anchorPoint(b.graph, b.graph.legs[0]!.a));
    // the leg left on the masterlink moves into the first slot
    const oneLeg = remove(b.graph, { type: "leg", id: a.id });
    expect(oneLeg.legs.map((l) => l.a)).toEqual([{ node: m.id, slot: 0 }]);
    expect(remove(b.graph, { type: "end", id: a.id, which: "b" }).legs[0]!.endB.term).toBe("plain");
  });

  it("uses one leg's rope for every leg of the same kind, filling missing lengths", () => {
    const a = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const b = addLeg(a.graph, "wire", { x: 70, y: 220 }, { x: 530, y: 220 });
    const first = { ...b.graph, legs: b.graph.legs.map((l, i) => (i === 0 ? { ...l, length: 3, rope: { ...l.rope, size: 26, construction: "6x37 FC" } } : l)) };
    const all = ropeForAll(first, a.id);
    expect(all.legs[1]!.rope).toEqual(all.legs[0]!.rope);
    expect(all.legs[1]!.length).toBe(3);
  });

  it("places parts without pointing: masterlinks along the top, legs hung from the first masterlink", () => {
    expect(defaultSpot(EMPTY_GRAPH, "node").from).toEqual({ x: 300, y: 70 });
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const spot = defaultSpot(m.graph, "leg");
    expect(addLeg(m.graph, "wire", spot.from, spot.to).graph.legs[0]!.a).toEqual({ node: m.id, slot: 0 });
  });
});

describe("Custom chain (#46)", () => {
  it("draws a first chain leg in alloy chain", () => {
    expect(ropeFor(EMPTY_GRAPH, "chain").grade).toBe("Alloy");
  });
});

describe("Custom drawing view", () => {
  it("keeps a part dragged to the edge inside the drawing", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const node = dragPart(m.graph, { type: "node", id: m.id }, { x: -350, y: 9999 }).nodes[0]!;
    expect(node.x).toBeGreaterThanOrEqual(30);
    expect(node.y).toBeLessThanOrEqual(CANVAS.height - 80);
    const l = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const { a, b } = dragPart(l.graph, { type: "leg", id: l.id }, { x: 900, y: -900 }).legs[0]!;
    expect({ a, b }).toEqual({ a: { x: CANVAS.width - 48 - 460, y: 48 }, b: { x: CANVAS.width - 48, y: 48 } });
  });

  it("fits a sling with a margin, in the frame's shape, and zooms about a point that stays put", () => {
    const v = fitView({ x: 100, y: 50, w: 400, h: 300 }, 2);
    expect(v.w / v.h).toBeCloseTo(2);
    expect(v.x).toBeLessThan(100);
    expect(v.y).toBeLessThan(50);
    expect(v.x + v.w).toBeGreaterThan(500);
    expect(v.y + v.h).toBeGreaterThan(350);
    // nothing drawn: the whole drawing area, with its margin
    expect(fitView(null, CANVAS.width / CANVAS.height)).toEqual(outView(CANVAS.width / CANVAS.height));

    const about = { x: 150, y: 100 };
    const z = zoomView(WHOLE, 2, about);
    expect(z.w).toBe(CANVAS.width / 2);
    // the point keeps its place in the frame
    expect((about.x - z.x) / z.w).toBeCloseTo((about.x - WHOLE.x) / WHOLE.w);
    expect((about.y - z.y) / z.h).toBeCloseTo((about.y - WHOLE.y) / WHOLE.h);
    // and zoom stops at its limits
    expect(zoomView(WHOLE, 100).w).toBe(ZOOM.minW);
    expect(atIn(zoomView(WHOLE, 100))).toBe(true);
    expect(zoomView(WHOLE, 0.01)).toEqual(outView(WHOLE.w / WHOLE.h));
  });

  it("zooms out no further than the whole drawing area and a margin, kept in the middle of a frame of any shape", () => {
    const m = ZOOM.margin;
    // a wide frame: the drawing area's full height and margin, centred across
    const wide = zoomView({ x: 0, y: 0, w: 400, h: 200 }, 0.01);
    expect(wide.h).toBeCloseTo(CANVAS.height + 2 * m);
    expect(wide.y).toBeCloseTo(-m);
    expect(wide.x + wide.w / 2).toBeCloseTo(CANVAS.width / 2);
    expect(atOut(wide)).toBe(true);
    // a tall frame: its full width and margin, centred up and down
    const tall = zoomView({ x: 0, y: 0, w: 200, h: 400 }, 0.01);
    expect(tall.w).toBeCloseTo(CANVAS.width + 2 * m);
    expect(tall.y + tall.h / 2).toBeCloseTo(CANVAS.height / 2);
    // zooming out about a corner still ends centred
    const corner = zoomView({ x: 0, y: 0, w: 150, h: 120 }, 0.01, { x: 0, y: 0 });
    expect(corner.x + corner.w / 2).toBeCloseTo(CANVAS.width / 2);
    expect(corner.y + corner.h / 2).toBeCloseTo(CANVAS.height / 2);
  });

  it("can't be panned off the drawing area into empty space", () => {
    const m = ZOOM.margin;
    // zoomed in, panned far past each edge: it stops at the margin
    const v = { x: 0, y: 0, w: 200, h: 170 };
    expect(clampView({ ...v, x: -1000, y: -1000 })).toEqual({ ...v, x: -m, y: -m });
    expect(clampView({ ...v, x: 5000, y: 5000 })).toEqual({ ...v, x: CANVAS.width + m - 200, y: CANVAS.height + m - 170 });
    // a view inside the area is left as it is
    expect(clampView({ ...v, x: 100, y: 100 })).toEqual({ ...v, x: 100, y: 100 });
    // fully out: panning does nothing, the area stays in the middle
    const out = outView(2);
    expect(clampView({ ...out, x: out.x + 300, y: out.y - 80 })).toEqual(out);
    // too big a view is brought back to the furthest out
    expect(clampView({ x: -2000, y: -2000, w: 4800, h: 2400 })).toEqual(outView(2));
  });

  it("gives the zoom level as a percentage, 100% being a drawing unit to a screen pixel, and zooms to one", () => {
    expect(zoomPercent({ x: 0, y: 0, w: 400, h: 300 }, 800)).toBe(200);
    const z = zoomTo({ x: 0, y: 0, w: 400, h: 300 }, 100, 300);
    expect(z.w).toBeCloseTo(300);
    expect(zoomPercent(z, 300)).toBe(100);
    // the middle stays put
    expect(z.x + z.w / 2).toBeCloseTo(200);
    // a level past the limits stops at them
    expect(zoomTo(WHOLE, 10, 600).w).toBeCloseTo(outView(WHOLE.w / WHOLE.h).w);
  });
});

describe("The room kept for the details panel", () => {
  it("shows more on the right at the same scale, from the same left edge", () => {
    const v = { x: -40, y: 2, w: 700, h: 440 };
    const wide = widenView(v, 750, { right: 300, bottom: 0 });
    expect(wide).toMatchObject({ x: -40, y: 2, h: 440 });
    expect(wide.w).toBeCloseTo(980);
    expect(zoomPercent(wide, 1050)).toBe(zoomPercent(v, 750));
    // no room to add, or no layout yet: the view as it is
    expect(widenView(v, 750, { right: 0, bottom: 0 })).toEqual(v);
    expect(widenView(v, 0, { right: 300, bottom: 0 })).toEqual(v);
  });

  it("shows more underneath at the same scale, from the same top edge", () => {
    const v = { x: -40, y: 2, w: 700, h: 440 };
    const tall = widenView(v, 350, { right: 0, bottom: 100 });
    expect(tall).toEqual({ ...v, h: 640 });
  });
});

describe("Resizing the drawing's frame (a window resized, a tablet turned)", () => {
  const none = { right: 0, bottom: 0 };
  const box = { x: 100, y: 60, w: 500, h: 380 };
  const wide = { w: 740, h: 440, room: none }, narrow = { w: 400, h: 700, room: none };

  it("fits a sling that showed whole again when it would be cut off", () => {
    const v = fitView(box, wide.w / wide.h);
    const next = resizeView(v, box, wide, narrow);
    expect(next).toEqual(fitView(box, narrow.w / narrow.h));
    expect(inView(box, next)).toBe(true);
  });

  it("keeps the drawing's size when the sling still shows whole", () => {
    const v = fitView(box, wide.w / wide.h);
    const next = resizeView(v, box, wide, { ...wide, w: 720 });
    expect(zoomPercent(next, 720)).toBe(zoomPercent(v, wide.w));
    expect(inView(box, next)).toBe(true);
  });

  it("keeps the zoom of someone who had zoomed in on a part", () => {
    const v = zoomView(fitView(box, wide.w / wide.h), 2.5);
    expect(inView(box, v)).toBe(false);
    expect(zoomPercent(resizeView(v, box, wide, narrow), narrow.w)).toBe(zoomPercent(v, wide.w));
  });

  it("fits again rather than leave part of the sling where the details panel opens", () => {
    // turned from upright to on its side in full screen: whole on screen either way, but only with the panel closed
    const upright = { w: 536, h: 524, room: { right: 0, bottom: 300 } }, side = { w: 496, h: 618, room: { right: 296, bottom: 0 } };
    const v = fitView(box, upright.w / upright.h);
    const next = resizeView(v, box, upright, side);
    expect(inView(box, next)).toBe(true);
  });

  it("counts the room kept for the details panel as showing", () => {
    // the sling's right side is over the panel's room: whole on screen before, and after
    const v = { x: 80, y: 0, w: 400, h: 440 };
    const from = { w: 400, h: 440, room: { right: 296, bottom: 0 } };
    expect(resizeView(v, box, from, { ...from, w: 390 }).w).toBeCloseTo(390);
  });
});

describe("Pressing a leg", () => {
  it("finds the leg end whose parts pass nearest the point, anywhere along its fitting, not just at its tip", () => {
    // two legs side by side, 20 apart, each with a 46-long hook at its bottom end
    let g = addLeg(EMPTY_GRAPH, "wire", { x: 100, y: 100 }, { x: 100, y: 400 }).graph;
    g = addLeg(g, "wire", { x: 120, y: 100 }, { x: 120, y: 400 }).graph;
    g = putFitting(putFitting(g, g.legs[0]!.id, "b", "hook"), g.legs[1]!.id, "b", "hook");
    const [l1, l2] = g.legs;
    // 30 back from the first leg's tip, along its hook: the first leg's end, though the tip is 30 away
    expect(partUnder(g, { x: 102, y: 370 })).toEqual({ type: "end", id: l1!.id, which: "b" });
    // between the two, nearer the second
    expect(partUnder(g, { x: 113, y: 380 })).toEqual({ type: "end", id: l2!.id, which: "b" });
    // at the top
    expect(partUnder(g, { x: 100, y: 104 })).toEqual({ type: "end", id: l1!.id, which: "a" });
    // away from the ends, the leg itself
    expect(partUnder(g, { x: 102, y: 250 })).toEqual({ type: "leg", id: l1!.id });
    // asked for one leg only: that one if it is within reach, however near another is
    expect(partUnder(g, { x: 113, y: 250 }, l1!.id, 16)).toEqual({ type: "leg", id: l1!.id });
    expect(partUnder(g, { x: 118, y: 250 }, l1!.id, 16)).toBeNull();
  });
});

describe("Dragging a length arrow", () => {
  // the drawing is to scale within the sling (#70): Singmar's one 4 m leg fills its 460 units, 115 to the metre
  it("changes a free leg's length in proportion to how far its held end is pulled, the end staying under the pointer", () => {
    const g = handDrawnSingmar(); // 4 m, from (70,150) to (530,150)
    const shorter = dragLength(g, { legs: ["l1"], which: "b" }, -120); // to 340 of its 460 units: 2.96 m, snapped to 3
    expect(shorter.legs[0]).toMatchObject({ length: 3, a: { x: 70, y: 150 }, b: { x: 415, y: 150 } });
    // the top end can be held instead: it moves, the bottom stays
    const fromTop = dragLength(g, { legs: ["l1"], which: "a" }, -115);
    expect(fromTop.legs[0]).toMatchObject({ length: 3, a: { x: 185, y: 150 }, b: { x: 530, y: 150 } });
    // a short pull already shows: 0.1 m on a leg under 5 m
    expect(dragLength(g, { legs: ["l1"], which: "b" }, -12).legs[0]).toMatchObject({ length: 3.9, b: { x: 519, y: 150 } });
    // less than half a step: nothing yet
    expect(dragLength(g, { legs: ["l1"], which: "b" }, -2)).toBe(g);
  });

  it("past the edge of the drawing, keeps growing, doubling every DOUBLE_EVERY units, so a long chain is a pull or two away", () => {
    const g = handDrawnSingmar(); // 4 m already fills its space
    const held = { legs: ["l1"], which: "b" as const };
    expect(dragLength(g, held, DOUBLE_EVERY).legs[0]).toMatchObject({ length: 8, b: { x: 530, y: 150 } });
    // 2⁴ × 4 m: 64 m, in whole metres once past 20
    expect(dragLength(g, held, DOUBLE_EVERY * 4).legs[0]!.length).toBe(64);
    expect(dragLength(g, held, DOUBLE_EVERY * 2.2).legs[0]!.length).toBe(18.5); // 18.38 m, in half metres from 5 to 20
  });

  it("redraws the rest of the sling smaller, as it goes, when the leg pulled outgrows the drawing", () => {
    const g = layout({ ...SAMPLE_SPECS.altechA }); // 4 legs at 2 m on a masterlink, each with its own dimension once they differ
    const lone = g.legs[0]!.id;
    const reach = legReach(g, g.legs[0]!)!;
    // into the empty paper under the sling first: no other leg moves
    const some = dragLength(g, { legs: [lone], which: "b" }, reach.drawn * 0.25);
    expect(some.legs[0]!.length).toBe(2.5);
    expect(some.legs.slice(1)).toEqual(g.legs.slice(1));
    const r = dragLength(g, { legs: [lone], which: "b" }, reach.most - reach.drawn + DOUBLE_EVERY * 0.7); // well past that
    const reachOf = (x: typeof g, id: string) => legReach(x, x.legs.find((l) => l.id === id)!)!;
    const long = r.legs[0]!, down = (id: string) => { const q = reachOf(r, id); return q.drawn * q.uy; };
    expect(long.length).toBeGreaterThan(3);
    // the pulled leg goes as far down as there is room; the others, still 2 m, in proportion, or what their parts and some rope need
    expect(anchorPoint(r, long.b).y).toBe(CANVAS.height - 80);
    const other = r.legs[1]!.id;
    expect(down(other)).toBeCloseTo(Math.max((down(lone) * 2) / long.length, reachOf(r, other).least * reachOf(r, other).uy), -0.5);
    expect(r.legs.slice(1).every((l) => l.length === 2)).toBe(true);
  });

  it("stretches every leg on a masterlink together when they share one dimension, from their free ends, still level (Altech A)", () => {
    const g = layout(SAMPLE_SPECS.altechA); // 4 legs, all 2 m, ending level at y 360
    const ids = g.legs.map((l) => l.id);
    const top = (l: Leg) => anchorPoint(g, l.a);
    const hang = (l: Leg) => 360 - top(l).y;
    // a quarter of the outer left leg's hang is half a metre (it fills its hang at 2 m); which end is held makes
    // no difference on a masterlink: the top stays on it
    const outer = g.legs[0]!;
    const r = dragLength(g, { legs: ids, which: "a" }, -Math.hypot(anchorPoint(g, outer.b).x - top(outer).x, hang(outer)) / 4);
    for (const [i, l] of r.legs.entries()) {
      const before = g.legs[i]!;
      expect(l.length).toBe(1.5);
      expect(l.a).toEqual(before.a);
      const now = anchorPoint(r, l.b), was = anchorPoint(g, before.b);
      // three quarters of the way down, level with the others
      expect(now.y).toBeCloseTo(top(before).y + hang(before) * 0.75, -0.5);
      // along the leg's own line
      expect(Math.atan2(now.y - top(before).y, now.x - top(before).x)).toBeCloseTo(Math.atan2(was.y - top(before).y, was.x - top(before).x), 1);
    }
  });

  it("never goes below 0.5 m, and the drawn leg stops at its full reach or with a little rope between its ends", () => {
    const g = handDrawnSingmar(); // thimble eyes both ends: 40 units each
    const held = { legs: ["l1"], which: "b" as const };
    // the longest leg already fills its space: the number keeps growing, the end stays at the edge
    expect(dragLength(g, held, 240).legs[0]).toMatchObject({ length: 16, b: { x: 530, y: 150 } });
    // far back: 0.5 m at the least, and the leg no shorter than its two eyes and the rope kept between them (#100)
    expect(dragLength(g, held, -1000).legs[0]).toMatchObject({ length: 0.5, b: { x: 70 + 80 + SHORT_ROPE, y: 150 } });
  });

  it("starts a leg with no length yet from 0, so a drag never leaves it at \"? m\"", () => {
    const g = { ...handDrawnSingmar(), legs: handDrawnSingmar().legs.map((l) => ({ ...l, length: 0 })) };
    expect(dragLength(g, { legs: ["l1"], which: "b" }, 12).legs[0]!.length).toBe(0.5);
    expect(dragLength(g, { legs: ["l1"], which: "b" }, -60).legs[0]!.length).toBe(0.5);
  });

  it("leaves a leg hung between two masterlinks alone: neither end is free to stretch", () => {
    const m1 = addNode(EMPTY_GRAPH, "masterlink", { x: 150, y: 70 });
    const m2 = addNode(m1.graph, "masterlink", { x: 450, y: 70 });
    const leg = addLeg(m2.graph, "wire", { x: 150, y: 80 }, { x: 450, y: 80 });
    const g = { ...leg.graph, legs: leg.graph.legs.map((l) => ({ ...l, length: 3 })) };
    expect(dragLength(g, { legs: [leg.id], which: "b" }, 48)).toEqual(g);
    expect(stretchEnd(g.legs[0]!, "b")).toBeNull();
  });
});

describe("Dragging moves, and never changes a length (#100)", () => {
  /** C&C's sling: 4-leg 8mm chain on a masterlink assembly, two legs of 0.8 m and two of 3 m, hooks at the bottom. */
  const client = () => layout({ ...SAMPLE_SPECS.altechA, rope: { ...SAMPLE_SPECS.altechA.rope, material: "chain", size: 8 }, top: end("none", "hammerlock", "8"),
    bottoms: [end("none", "hook", "8")], head: "assembly", lengths: [0.8, 3, 3, 0.8] });
  const lengths = (g: Graph) => g.legs.map((l) => l.length);
  const tip = (g: Graph, id: string, which: "a" | "b" = "b") => { const l = g.legs.find((x) => x.id === id)!; return anchorPoint(g, which === "a" ? l.a : l.b); };
  const drawn = (g: Graph, id: string) => { const a = tip(g, id, "a"), b = tip(g, id); return Math.hypot(b.x - a.x, b.y - a.y); };
  const leg = (id: string) => ({ type: "leg", id }) as const;
  const at = (id: string, which: "a" | "b") => ({ type: "end", id, which }) as const;

  it("changes no length and no other leg, whatever part of a leg is dragged and however unsteadily", () => {
    const g = client();
    for (const l of g.legs) for (const t of [leg(l.id), at(l.id, "a"), at(l.id, "b")]) {
      for (const by of [{ x: 60, y: 0 }, { x: -60, y: 25 }, { x: 3, y: 2 }, { x: 0, y: -150 }, { x: 900, y: 900 }, { x: -900, y: -900 }]) {
        const r = dragPart(g, t, by);
        expect(lengths(r)).toEqual([0.8, 3, 3, 0.8]);
        expect(r.legs.filter((x) => x.id !== l.id)).toEqual(g.legs.filter((x) => x.id !== l.id));
      }
    }
  });

  it("swings a leg on a masterlink left and right only, its bottom staying level", () => {
    const g = client(), was = tip(g, "l3");
    expect(tip(dragPart(g, leg("l3"), { x: 40, y: 30 }), "l3")).toEqual({ x: was.x + 40, y: was.y });
    expect(tip(dragPart(g, at("l3", "a"), { x: 40, y: -30 }), "l3")).toEqual({ x: was.x + 40, y: was.y });
    // straight up or down: nothing at all, so no step to undo
    expect(dragPart(g, leg("l3"), { x: 0, y: 30 })).toBe(g);
  });

  it("keeps the spot a hanging leg was taken hold of under the pointer", () => {
    const g = client(), a = tip(g, "l3", "a"), b = tip(g, "l3");
    const spot = (r: Graph, k: number) => { const p = tip(r, "l3", "a"), q = tip(r, "l3"); return p.x + (q.x - p.x) * k; };
    for (const k of [0.5, 0.75, 1]) {
      const grab = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      expect(Math.abs(spot(dragPart(g, leg("l3"), { x: 30, y: 0 }, undefined, grab), k) - grab.x - 30)).toBeLessThanOrEqual(0.25);
    }
    // held right at the top, the bottom isn't flung out: at most two and a half times the hand's move
    expect(tip(dragPart(g, leg("l3"), { x: 20, y: 0 }, undefined, a), "l3").x).toBe(b.x + 50);
  });

  it("stops a leg at the edge of the drawing area", () => {
    const g = client(), was = tip(g, "l3");
    expect(tip(dragPart(g, leg("l3"), { x: 900, y: 0 }), "l3")).toEqual({ x: CANVAS.width - 48, y: was.y });
  });

  it("never squashes a short leg's parts together: swung under its masterlink it hangs straight down", () => {
    // as saved before short legs kept some chain showing: its parts all but touching
    const now = client(), top = tip(now, "l1", "a");
    const g = { ...now, legs: now.legs.map((l) => (l.id === "l1" ? { ...l, b: { x: 234, y: 202 } } : l)) };
    const r = dragPart(g, leg("l1"), { x: top.x - tip(g, "l1").x, y: 0 });
    expect(drawn(r, "l1")).toBeGreaterThanOrEqual(drawn(g, "l1") - 1);
    expect(tip(r, "l1").y).toBeGreaterThan(top.y);
  });

  it("catches lightly at even spacing: between two legs, a gap on from them, or mirroring one", () => {
    const g = layout(SAMPLE_SPECS.altechA); // bottoms at 105, 235, 365, 495
    const swung = (by: number, id = "l2") => tip(dragPart(g, leg(id), { x: by, y: 0 }), id).x;
    expect(swung(24)).toBe(259);
    // where it already hangs it doesn't catch: it sets off with the hand, with no sticking and no jump
    expect(swung(-3)).toBe(232);
    expect(swung(4)).toBe(239);
    // between legs 2 and 3
    expect(swung(-192, "l4")).toBe(300);
    // drawn in and let go smoothly: no small move of the hand makes the leg jump
    for (let by = -230; by < -150; by += 0.5) expect(Math.abs(swung(by + 0.5, "l4") - swung(by, "l4"))).toBeLessThanOrEqual(1);
    // the arrow keys and buttons go where they are told
    expect(tip(nudgePart(g, leg("l2"), { x: 4, y: 0 }), "l2").x).toBe(239);
    // a leg on its own catches straight down
    const one = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const l = addLeg(one.graph, "wire", { x: 300, y: 80 }, { x: 240, y: 360 });
    expect(tip(dragPart(l.graph, leg(l.id), { x: 57, y: 0 }), l.id).x).toBe(300);
  });

  it("says why a leg rests where it does: the equal gaps it makes, or hanging straight down", () => {
    const g = layout(SAMPLE_SPECS.altechA); // bottoms at 105, 235, 365, 495
    expect(evenMarks(g, "l2")).toEqual({ gaps: [[105, 235], [235, 365]] });
    expect(evenMarks(g, "l4")).toEqual({ gaps: [[235, 365], [365, 495]] });
    expect(evenMarks(dragPart(g, leg("l2"), { x: 10, y: 0 }), "l2")).toBeNull();
    // passing over another leg, nothing: it doesn't rest there
    expect(evenMarks(dragPart(g, leg("l1"), { x: 130, y: 0 }), "l1")).toBeNull();
    // out as far as leg 4 on the other side, though its neighbours are no longer even
    const uneven = nudgePart(g, leg("l2"), { x: 40, y: 0 });
    expect(evenMarks(uneven, "l1")).toEqual({ gaps: [[105, 300], [300, 495]] });
    const one = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const l = addLeg(one.graph, "wire", { x: 300, y: 80 }, { x: 300, y: 360 });
    expect(evenMarks(l.graph, l.id)).toMatchObject({ gaps: [], plumb: expect.any(Number) });
  });

  it("moves a loose leg whole by its middle, and stops it whole at the edge", () => {
    const l = addLeg(EMPTY_GRAPH, "wire", { x: 100, y: 150 }, { x: 300, y: 200 });
    const g = setLengths(l.graph, [l.id], 3);
    expect(dragPart(g, leg(l.id), { x: 50, y: 60 }).legs[0]).toMatchObject({ length: 3, a: { x: 150, y: 210 }, b: { x: 350, y: 260 } });
    expect(dragPart(g, leg(l.id), { x: -900, y: 0 }).legs[0]).toMatchObject({ length: 3, a: { x: 48, y: 150 }, b: { x: 248, y: 200 } });
  });

  it("turns a loose leg by its end about the other end, as long as before, inside the drawing area", () => {
    const l = addLeg(EMPTY_GRAPH, "wire", { x: 100, y: 150 }, { x: 300, y: 150 });
    const g = setLengths(l.graph, [l.id], 3);
    const r = dragPart(g, at(l.id, "b"), { x: -200, y: 200 });
    expect(r.legs[0]).toMatchObject({ length: 3, a: { x: 100, y: 150 }, b: { x: 100, y: 350 } });
    // pulled along its own line: nothing
    expect(dragPart(g, at(l.id, "b"), { x: 80, y: 0 })).toBe(g);
    const up = dragPart(g, at(l.id, "b"), { x: -200, y: -200 }); // straight up would leave the drawing
    expect(tip(up, l.id).y).toBeGreaterThanOrEqual(47);
    expect(drawn(up, l.id)).toBeCloseTo(200, -0.5);
    // the top end turns about the bottom
    expect(dragPart(g, at(l.id, "a"), { x: 200, y: 200 }).legs[0]).toMatchObject({ a: { x: 300, y: 350 }, b: { x: 300, y: 150 } });
  });

  it("hangs a loose end dropped on a masterlink, drawn to scale, its length unchanged", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const l = addLeg(m.graph, "wire", { x: 70, y: 200 }, { x: 530, y: 200 });
    const g = setLengths(l.graph, [l.id], 4);
    const r = dragPart(g, at(l.id, "a"), { x: 230, y: -110 });
    expect(r.legs[0]).toMatchObject({ length: 4, a: { node: m.id, slot: 0 } });
    // it hangs, at the full depth of the sling's only leg, so it can be swung from here
    expect(tip(r, l.id)).toEqual({ x: 530, y: 360 });
    // the pointer on the masterlink counts too, though the end can't turn that far
    expect(dragPart(g, at(l.id, "a"), { x: 180, y: -110 }, { x: 300, y: 80 }).legs[0]!.a).toEqual({ node: m.id, slot: 0 });
    // a nudge from the keys never hangs it
    expect(nudgePart(g, at(l.id, "a"), { x: 230, y: -110 }).legs[0]!.a).not.toHaveProperty("node");
  });

  it("moves a masterlink with the legs hung on it, and stops the lot at the edge", () => {
    const g = client(), node = g.nodes[0]!;
    const r = dragPart(g, { type: "node", id: node.id }, { x: 20, y: 10 });
    expect(r.nodes[0]).toMatchObject({ x: node.x + 20, y: node.y + 10 });
    expect(lengths(r)).toEqual(lengths(g));
    for (const l of g.legs) expect(tip(r, l.id)).toEqual({ x: tip(g, l.id).x + 20, y: tip(g, l.id).y + 10 });
    const far = dragPart(g, { type: "node", id: node.id }, { x: 900, y: 900 });
    for (const l of far.legs) { expect(tip(far, l.id).x).toBeLessThanOrEqual(552); expect(tip(far, l.id).y).toBeLessThanOrEqual(462); }
    for (const l of far.legs) expect(drawn(far, l.id)).toBeCloseTo(drawn(g, l.id), 5);
  });

  it("leaves a leg between two masterlinks where it is; moving a masterlink moves its end", () => {
    const m1 = addNode(EMPTY_GRAPH, "masterlink", { x: 150, y: 70 });
    const m2 = addNode(m1.graph, "masterlink", { x: 450, y: 70 });
    const l = addLeg(m2.graph, "wire", { x: 150, y: 80 }, { x: 450, y: 80 });
    const g = setLengths(l.graph, [l.id], 3);
    for (const t of [leg(l.id), at(l.id, "a"), at(l.id, "b")]) expect(dragPart(g, t, { x: 50, y: 50 })).toBe(g);
    const r = dragPart(g, { type: "node", id: m2.id }, { x: 20, y: 30 });
    expect(tip(r, l.id)).toEqual({ x: 470, y: 136 });
    expect(r.legs).toEqual(g.legs);
  });

  it("turns a leg lying sideways off a masterlink, so it can be brought down to hang", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const l = addLeg(m.graph, "wire", { x: 300, y: 80 }, { x: 500, y: 106 });
    const r = dragPart(l.graph, leg(l.id), { x: -200, y: 200 });
    expect(tip(r, l.id)).toEqual({ x: 300, y: 306 });
  });
});

describe("Changing one length moves no other leg (#100)", () => {
  const bottoms = (g: Graph) => g.legs.map((l) => l.b);
  const mixed = (n: number[]) => layout({ ...SAMPLE_SPECS.altechA, lengths: n });

  it("keeps the others put however short the longest leg becomes", () => {
    const g = mixed([2, 2, 2, 8]);
    const r = toScale(g, setLengths(g, ["l4"], 2.5));
    expect(bottoms(r).slice(0, 3)).toEqual(bottoms(g).slice(0, 3));
    expect(legsShrunk(g, r)).toBe(false);
  });

  it("keeps them put after legs were swung, wide or narrow", () => {
    let g = mixed([4, 6, 6, 6]);
    g = dragPart(g, { type: "leg", id: "l4" }, { x: 900, y: 0 });
    g = dragPart(g, { type: "leg", id: "l1" }, { x: -900, y: 0 });
    const r = toScale(g, setLengths(g, ["l1"], 6));
    expect(bottoms(r).slice(1)).toEqual(bottoms(g).slice(1));
    // legs of one length end level, even where the line would run off the side
    expect(anchorPoint(r, r.legs[0]!.b).y).toBeCloseTo(360, -0.5);
    expect(anchorPoint(r, r.legs[0]!.b).x).toBe(48);
  });

  it("redraws the whole sling smaller only when the leg no longer fits, and can say so", () => {
    const g = mixed([3, 3, 3, 3]);
    const r = toScale(g, setLengths(g, ["l4"], 6));
    expect(legsShrunk(g, r)).toBe(true);
    expect(legsShrunk(g, g)).toBe(false);
    // a leg swung in under its masterlink isn't one drawn smaller
    expect(legsShrunk(g, dragPart(g, { type: "leg", id: "l1" }, { x: 60, y: 0 }))).toBe(false);
  });

  it("steps a length 0.1 m at a time, down to 0.5 m, and starts one with none at 0.5 m", () => {
    expect(stepLength(0.8, -0.1)).toBe(0.7);
    expect(stepLength(2.9, 0.1)).toBe(3);
    expect(stepLength(0.5, -0.1)).toBe(0.5);
    expect(stepLength(0.3, -0.1)).toBe(0.3); // typed shorter: never made longer by −
    expect(stepLength(0.3, 0.1)).toBe(0.4);
    expect(stepLength(0, 0.1)).toBe(0.5);
  });
});

describe("Changing a length from the keyboard", () => {
  it("steps the number only, never below 0.5 m, every leg of a shared dimension together", () => {
    const g = layout(SAMPLE_SPECS.altechA); // 4 legs, all 2 m
    const ids = g.legs.map((l) => l.id);
    const up = nudgeLength(g, ids, 5);
    expect(up.legs.map((l) => l.length)).toEqual([7, 7, 7, 7]);
    // the drawing doesn't move
    expect(up.legs.map((l) => l.b)).toEqual(g.legs.map((l) => l.b));
    expect(nudgeLength(g, [ids[0]!], -0.5).legs.map((l) => l.length)).toEqual([1.5, 2, 2, 2]);
    expect(nudgeLength(g, ids, -5).legs.map((l) => l.length)).toEqual([0.5, 0.5, 0.5, 0.5]);
  });
});

describe("typing a length (#69)", () => {
  it("reads metres as people type them", () => {
    for (const [text, m] of [["2.5", 2.5], ["2,5", 2.5], ["2.5 m", 2.5], ["2.5m", 2.5], [" 4 mtr ", 4], ["6 metres", 6], [".5", 0.5], ["1.234", 1.23]] as const) expect(parseMetres(text)).toBe(m);
    for (const text of ["", "abc", "0", "0.0", "-2", "2 ft", "2.5.1", "1e3"]) expect(parseMetres(text)).toBeNull();
  });

  it("sets the length of just the legs named", () => {
    const g = layout({ ...SAMPLE_SPECS.altechA, lengths: [2, 2, 2, 2] });
    const ids = g.legs.map((l) => l.id);
    expect(setLengths(g, [ids[1]!, ids[2]!], 7).legs.map((l) => l.length)).toEqual([2, 7, 7, 2]);
  });
});

describe("Legs to scale within a sling (#70)", () => {
  /** How long a leg is drawn, anchor to anchor. */
  const drawn = (g: Graph, i: number) => { const l = g.legs[i]!; const a = anchorPoint(g, l.a), b = anchorPoint(g, l.b); return Math.hypot(b.x - a.x, b.y - a.y); };
  const two = (lengths: number[]) => layout({ ...SAMPLE_SPECS.altechA, legs: 2, head: "masterlink", bottoms: [end("thimble-eye"), end("thimble-eye")], lengths });

  it("draws Guided legs in proportion: a 3 m leg half as long as a 6 m one beside it", () => {
    const g = two([3, 6]);
    expect(drawn(g, 0) / drawn(g, 1)).toBeCloseTo(1 / 2, 2);
  });

  it("draws legs of one length as before: level, at full length", () => {
    expect(layout(SAMPLE_SPECS.altechA).legs.map((l) => l.b)).toEqual([{ x: 105, y: 360 }, { x: 235, y: 360 }, { x: 365, y: 360 }, { x: 495, y: 360 }]);
    expect(layout(SAMPLE_SPECS.singmar).legs[0]).toMatchObject({ a: { x: 70, y: 150 }, b: { x: 530, y: 150 } });
  });

  it("keeps the sling's scale when a length changes and it still fits: 3 m to 6 m doubles the leg", () => {
    const g = two([6, 3]);
    const r = toScale(g, setLengths(g, ["l2"], 6));
    expect(drawn(r, 1) / drawn(g, 1)).toBeCloseTo(2, 2);
    expect(r.legs[0]).toEqual(g.legs[0]); // the other leg stays put
    // and a shorter one shrinks in step
    expect(drawn(toScale(g, setLengths(g, ["l1"], 4.5)), 0) / drawn(g, 0)).toBeCloseTo(0.75, 2);
  });

  it("grows a leg into the empty paper under the sling before any other leg is redrawn, and has no jump where that runs out", () => {
    const g = layout(SAMPLE_SPECS.altechA), at = (m: number) => toScale(g, setLengths(g, ["l4"], m));
    for (const m of [2.1, 2.3, 2.6]) expect(at(m).legs.slice(0, 3)).toEqual(g.legs.slice(0, 3));
    expect(drawn(at(2.5), 3) / drawn(g, 3)).toBeCloseTo(1.25, 1);
    const y = (m: number) => anchorPoint(g, at(m).legs[0]!.b).y;
    for (let m = 2; m < 4; m += 0.05) expect(Math.abs(y(m + 0.05) - y(m))).toBeLessThan(8);
    // every leg at once has none to keep still: they fill the usual space
    expect(toScale(g, setLengths(g, g.legs.map((l) => l.id), 2.4)).legs.map((l) => anchorPoint(g, l.b).y)).toEqual([360, 360, 360, 360]);
  });

  it("rescales the whole sling when a leg would run off the drawing, or the longest would fill less than half", () => {
    const g = two([3, 3]);
    const longer = toScale(g, setLengths(g, ["l1"], 6));
    expect(anchorPoint(longer, longer.legs[0]!.b).y).toBe(CANVAS.height - 80); // the 6 m leg takes all the room there is
    expect(drawn(longer, 1) / drawn(longer, 0)).toBeCloseTo(0.5, 2); // and the 3 m leg shrinks to half of it
    const shorter = toScale(g, setLengths(g, ["l1", "l2"], 1));
    expect(drawn(shorter, 0)).toBeCloseTo(drawn(g, 0), 0); // both 1 m: they fill the space again
  });

  it("keeps some rope showing on a leg too short to draw to scale, its number still right (#100)", () => {
    const g = two([10, 0.1]);
    expect(g.legs[1]!.length).toBe(0.1);
    // a thimble eye each end and SHORT_ROPE between them, straight down
    const l = g.legs[1]!, down = anchorPoint(g, l.b).y - anchorPoint(g, l.a).y;
    expect(down).toBeCloseTo(endReach(l.endA) + endReach(l.endB) + SHORT_ROPE, -0.5);
  });

  it("leaves a leg with no length, or hung between two masterlinks, where it is", () => {
    const g = two([4, 0]);
    expect(g.legs[1]!.b).toEqual({ x: 395, y: 360 });
    const m1 = addNode(EMPTY_GRAPH, "masterlink", { x: 150, y: 70 });
    const m2 = addNode(m1.graph, "masterlink", { x: 450, y: 70 });
    const leg = addLeg(m2.graph, "wire", { x: 150, y: 80 }, { x: 450, y: 80 });
    const between = { ...leg.graph, legs: leg.graph.legs.map((l) => ({ ...l, length: 3 })) };
    expect(toScale(between, setLengths(between, [leg.id], 6)).legs[0]).toMatchObject({ a: between.legs[0]!.a, b: between.legs[0]!.b });
  });
});
