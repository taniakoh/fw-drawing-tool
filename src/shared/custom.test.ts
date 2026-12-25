import { describe, expect, it } from "vitest";
import { addLeg, addNode, CANVAS, defaultSpot, DOUBLE_EVERY, dragLength, dropEnd, EMPTY_GRAPH, endAt, endUnder, fitView, moveEnd, moveNode, nudgeLength, parseMetres, putFitting, putTerm, remove, setEnd, setLengths, ropeFor, ropeForAll, stretchEnd, WHOLE, ZOOM, zoomView, clampView, widenView, outView, atOut, atIn, zoomPercent, zoomTo, pullEnd } from "./custom.js";
import { anchorPoint, end, endReach, layout, legReach, materials, SAMPLE_SPECS, toScale, withEyeSize, type Graph, type Leg } from "./sling.js";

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

  it("moves masterlinks with their legs, moves loose ends, and attaches a loose end let go on a masterlink", () => {
    const m = addNode(EMPTY_GRAPH, "masterlink", { x: 300, y: 70 });
    const l = addLeg(m.graph, "wire", { x: 300, y: 80 }, { x: 200, y: 360 });
    const moved = moveNode(l.graph, m.id, { x: 200, y: 90 });
    expect(anchorPoint(moved, moved.legs[0]!.a)).toEqual({ x: 200, y: 126 });
    // an end hung on a masterlink doesn't come off by dragging it
    expect(moveEnd(moved, l.id, "a", { x: 10, y: 10 })).toEqual(moved);
    const loose = addLeg(moved, "wire", { x: 450, y: 300 }, { x: 450, y: 480 });
    const dropped = dropEnd(moveEnd(loose.graph, loose.id, "a", { x: 205, y: 100 }), loose.id, "a", { x: 205, y: 100 });
    expect(dropped.legs[1]!.a).toEqual({ node: m.id, slot: 1 });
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
    const node = moveNode(m.graph, m.id, { x: -50, y: 9999 }).nodes[0]!;
    expect(node.x).toBeGreaterThanOrEqual(30);
    expect(node.y).toBeLessThanOrEqual(CANVAS.height - 80);
    const l = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    const b = moveEnd(l.graph, l.id, "b", { x: CANVAS.width + 40, y: -20 }).legs[0]!.b;
    expect(b).toEqual({ x: CANVAS.width - 48, y: 48 });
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
    const wide = widenView(v, 750, 300);
    expect(wide).toMatchObject({ x: -40, y: 2, h: 440 });
    expect(wide.w).toBeCloseTo(980);
    expect(zoomPercent(wide, 1050)).toBe(zoomPercent(v, 750));
    // no room to add, or no layout yet: the view as it is
    expect(widenView(v, 750, 0)).toEqual(v);
    expect(widenView(v, 0, 300)).toEqual(v);
  });
});

describe("Clicking a leg end", () => {
  it("finds the end whose parts pass nearest the point, anywhere along its fitting, not just at its tip", () => {
    // two legs side by side, 20 apart, each with a 46-long hook at its bottom end
    let g = addLeg(EMPTY_GRAPH, "wire", { x: 100, y: 100 }, { x: 100, y: 400 }).graph;
    g = addLeg(g, "wire", { x: 120, y: 100 }, { x: 120, y: 400 }).graph;
    g = putFitting(putFitting(g, g.legs[0]!.id, "b", "hook"), g.legs[1]!.id, "b", "hook");
    const [l1, l2] = g.legs;
    // 30 back from the first leg's tip, along its hook: the first leg's end, though the tip is 30 away
    expect(endUnder(g, { x: 102, y: 370 })).toEqual({ id: l1!.id, which: "b" });
    // between the two, nearer the second
    expect(endUnder(g, { x: 113, y: 380 })).toEqual({ id: l2!.id, which: "b" });
    // at the top
    expect(endUnder(g, { x: 100, y: 104 })).toEqual({ id: l1!.id, which: "a" });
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
    const r = dragLength(g, { legs: [lone], which: "b" }, DOUBLE_EVERY); // past its full reach: 4 m
    const reachOf = (x: typeof g, id: string) => legReach(x, x.legs.find((l) => l.id === id)!)!;
    expect(r.legs[0]!.length).toBe(4);
    // the pulled leg fills its reach; the others, still 2 m, now take about half theirs
    expect(reachOf(r, lone).drawn).toBeCloseTo(reachOf(r, lone).full, -1);
    const other = r.legs[1]!.id;
    // about half: never shorter than its own parts allow
    const share = reachOf(r, other).drawn / reachOf(r, other).full;
    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.6);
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

  it("never goes below 0.5 m, and the drawn leg stops at its full reach or where its ends would touch", () => {
    const g = handDrawnSingmar(); // thimble eyes both ends: 40 units each
    const held = { legs: ["l1"], which: "b" as const };
    // the longest leg already fills its space: the number keeps growing, the end stays at the edge
    expect(dragLength(g, held, 240).legs[0]).toMatchObject({ length: 16, b: { x: 530, y: 150 } });
    // far back: 0.5 m at the least, and the leg no shorter than its two eyes and a small gap
    expect(dragLength(g, held, -1000).legs[0]).toMatchObject({ length: 0.5, b: { x: 70 + 80 + 10, y: 150 } });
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

describe("Dragging a leg end", () => {
  // the drawing is to scale (#70): where an end is let go, the leg is that long
  it("changes a free leg's length to match how long it is now drawn", () => {
    const g = handDrawnSingmar(); // 4 m, from (70,150) to (530,150): 115 units to the metre
    expect(pullEnd(g, "l1", "b", { x: 415, y: 150 }).legs[0]).toMatchObject({ length: 3, b: { x: 415, y: 150 } });
    // the other end moves just as well
    expect(pullEnd(g, "l1", "a", { x: 185, y: 150 }).legs[0]).toMatchObject({ length: 3, a: { x: 185, y: 150 } });
    // in the same steps as a dragged length arrow: 10 cm under 5 m
    expect(pullEnd(g, "l1", "b", { x: 519, y: 150 }).legs[0]!.length).toBe(3.9);
  });

  it("reads a leg on a masterlink by how far it hangs: swung sideways it keeps its length, lifted it gets shorter", () => {
    const g = layout(SAMPLE_SPECS.altechA); // 4 legs at 2 m, ends level at y 360
    const l = g.legs[0]!;
    const b = anchorPoint(g, l.b), top = anchorPoint(g, l.a);
    expect(pullEnd(g, l.id, "b", { x: b.x + 30, y: b.y }).legs[0]!.length).toBe(2);
    const half = { x: Math.round((top.x + b.x) / 2), y: Math.round((top.y + b.y) / 2) };
    expect(pullEnd(g, l.id, "b", half).legs[0]!.length).toBe(1);
    // the others stay as they were
    expect(pullEnd(g, l.id, "b", half).legs.slice(1)).toEqual(g.legs.slice(1));
  });

  it("leaves a leg with no length yet, or a sling with none, at no length", () => {
    const { graph, id } = addLeg(EMPTY_GRAPH, "wire", { x: 70, y: 150 }, { x: 530, y: 150 });
    expect(pullEnd(graph, id, "b", { x: 300, y: 150 }).legs[0]).toMatchObject({ length: 0, b: { x: 300, y: 150 } });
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
  const two = (lengths: number[]) => layout({ ...SAMPLE_SPECS.altechA, legs: 2, head: "masterlink", lengths });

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

  it("rescales the whole sling when a leg would run off the drawing, or the longest would fill less than half", () => {
    const g = two([3, 3]);
    const longer = toScale(g, setLengths(g, ["l1"], 6));
    expect(drawn(longer, 0)).toBeCloseTo(drawn(g, 0), 0); // the 6 m leg takes the full length
    expect(drawn(longer, 1) / drawn(longer, 0)).toBeCloseTo(0.5, 2); // and the 3 m leg shrinks to half of it
    const shorter = toScale(g, setLengths(g, ["l1", "l2"], 1));
    expect(drawn(shorter, 0)).toBeCloseTo(drawn(g, 0), 0); // both 1 m: they fill the space again
  });

  it("stops a leg too short to draw to scale where its parts would touch, its number still right", () => {
    const g = two([10, 0.1]);
    expect(g.legs[1]!.length).toBe(0.1);
    // a thimble eye each end, the shackle on the bottom one, and a small gap
    expect(drawn(g, 1)).toBeCloseTo(endReach(g.legs[1]!.endA) + endReach(g.legs[1]!.endB) + 10, -0.5);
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
