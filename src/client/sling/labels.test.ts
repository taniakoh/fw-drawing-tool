import { describe, expect, it } from "vitest";
import { addLeg, addNode, EMPTY_GRAPH } from "../../shared/custom";
import { anchorPoint, end, FIT_LEN, layout, SAMPLE_SPECS, withEyeSize, type End, type Graph, type Leg, type Spec } from "../../shared/sling";
import { eyeDimensions, legGeometry, lengthDimensions } from "./geometry";
import { partLabels, placeLabels, type Box, type PlacedLabel } from "./labels";
import { steadyViewBox } from "./SlingSvg";

/** The sling on the client's marked-up print (#96): 2 legs of 10mm chain on a 20B7 masterlink. */
const client: Spec = {
  ...SAMPLE_SPECS.altechB, legs: 2, rope: { ...SAMPLE_SPECS.altechB.rope, size: 10 }, head: "masterlink", headSize: "20B7", headCode: "",
  top: end("none", "hammerlock", "10"), bottoms: [end("none", "eye-hook", "10"), end("none", "eye-hook", "10")], lengths: [2.4, 2.4],
};
const named = (g: Graph, apart = false) => partLabels(g, apart).map((l) => `${l.lines.join(" ")} [${l.legs.join()}]`);

describe("What a sling's labels name (#96)", () => {
  it("names each part once when the legs match: masterlink, hammerlock, hook, and the chain with its length and material", () => {
    expect(named(layout(client))).toEqual([
      "20B7 masterlink []", "10mm hammerlock [l1,l2]", "10mm eye hook [l1,l2]", "10mm × 2.4 mtr alloy chain [l1,l2]",
    ]);
  });

  it("names each top fitting when the legs differ, and a shortening clutch on one leg", () => {
    const g = layout(client);
    g.legs[1] = { ...g.legs[1]!, endA: end("none", "link", "10"), clutch: { size: "10" } };
    expect(named(g)).toEqual([
      "20B7 masterlink []", "10mm hammerlock [l1]", "10mm link [l2]", "10mm shortening clutch [l2]", "10mm eye hook [l1,l2]", "10mm × 2.4 mtr alloy chain [l1,l2]",
    ]);
  });

  it("points one arrow at a part every leg has, and one at each when only some legs have it (Altech B)", () => {
    const arrows = partLabels(layout(SAMPLE_SPECS.altechB)).map((l) => [l.lines.join(" "), l.arrows]);
    expect(arrows).toEqual([
      ["38mm masterlink assembly", 1], ["16mm hammerlock + 3 link", 1], ["16mm grab hook (LHS)", 2], ["16mm clevis hook Bk", 2],
      ["16mm × 6 mtr alloy chain", 0], // it stands on its dimension
    ]);
  });

  it("gives each leg of mixed lengths its own label, with an arrow where the leg has no dimension line (Ho Lee A)", () => {
    const ropes = partLabels(layout(SAMPLE_SPECS.holeeA)).filter((l) => l.part === "rope");
    expect(ropes.map((l) => [l.legs.join(), l.lines, l.arrows])).toEqual([
      ["l1", ["24mm × 6 mtr", "6x36 IWRC galv"], 0], ["l2", ["24mm × 6 mtr", "6x36 IWRC galv"], 1],
      ["l3", ["24mm × 8.5 mtr", "6x36 IWRC galv"], 1], ["l4", ["24mm × 8.5 mtr", "6x36 IWRC galv"], 0],
    ]);
  });

  it("in Custom, where every leg keeps its own length, writes matching legs' size and material once", () => {
    const ropes = partLabels(layout(SAMPLE_SPECS.altechA), true).filter((l) => l.part === "rope");
    expect(ropes.map((l) => [l.legs.join(), l.lines.join(" ")])).toEqual([["l1", "16mm × 2 mtr 6x36 IWRC galv"], ["l2", "2 mtr"], ["l3", "2 mtr"], ["l4", "2 mtr"]]);
  });

  /** The sling with some legs in another rope of the same length. */
  const reroped = (spec: Spec, sizes: Record<string, number>) => {
    const g = layout(spec);
    return { ...g, legs: g.legs.map((l) => (sizes[l.id] ? { ...l, rope: { ...l.rope, size: sizes[l.id]! } } : l)) };
  };

  it("names every leg's rope when legs of one length have different ropes", () => {
    expect(named(reroped(client, { l2: 13 })).filter((t) => t.includes("mtr"))).toEqual(["10mm × 2.4 mtr alloy chain [l1]", "13mm × 2.4 mtr alloy chain [l2]"]);
    const four = named(reroped(SAMPLE_SPECS.altechA, { l3: 20, l4: 20 })).filter((t) => t.includes("mtr"));
    expect(four.map((t) => t.slice(0, 4))).toEqual(["16mm", "16mm", "20mm", "20mm"]);
  });

  it("in Custom, never leaves a length on its own when the legs have different ropes", () => {
    const ropes = named(reroped(SAMPLE_SPECS.altechA, { l3: 20, l4: 20 }), true).filter((t) => t.includes("mtr"));
    expect(ropes.map((t) => t.replace(/ \[.*/, ""))).toEqual(["16mm × 2 mtr 6x36 IWRC galv", "16mm × 2 mtr 6x36 IWRC galv", "20mm × 2 mtr 6x36 IWRC galv", "20mm × 2 mtr 6x36 IWRC galv"]);
  });

  it("shows a size or length not picked yet as ?", () => {
    const g = layout({ ...client, rope: { ...client.rope, size: 0 }, lengths: [0, 0] });
    expect(named(g).at(-1)).toBe("?mm × ? mtr alloy chain [l1,l2]");
  });
});

describe("Where the labels go (#96)", () => {
  const both = (spec: Spec, n = spec.legs): Spec => ({ ...spec, legs: n });
  const differ = layout(client);
  differ.legs[1] = { ...differ.legs[1]!, endA: end("none", "link", "10"), clutch: { size: "10" } };
  const SLINGS: Record<string, Graph> = {
    client: layout(client), differ,
    ...Object.fromEntries(Object.entries(SAMPLE_SPECS).map(([k, v]) => [k, layout(v as Spec)])),
    "3-leg chain": layout(both({ ...SAMPLE_SPECS.altechB, clutches: [{ size: "16" }, null, { size: "16" }] } as Spec, 3)),
    "mixed chain lengths": layout({ ...SAMPLE_SPECS.altechB, lengths: [6, 5, 4, 6], lengthsPerLeg: true }),
    "very short chain legs": layout({ ...SAMPLE_SPECS.altechB, lengths: [6, 1, 1, 1], lengthsPerLeg: true }),
    "a very short leg with a clutch": layout({ ...client, lengths: [6, 1], lengthsPerLeg: true, clutches: [null, { size: "10" }] }),
    "sized soft eyes": layout({ ...SAMPLE_SPECS.altechA, top: withEyeSize(end("soft-eye"), 300), bottoms: SAMPLE_SPECS.altechA.bottoms.map(() => withEyeSize(end("soft-eye", "shackle", "4.75T"), 500)) }),
    "1 leg on a masterlink": layout({ ...client, legs: 1 }),
  };
  const overlap = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const has = (b: Box, p: { x: number; y: number }, r = 0) => p.x > b.l - r && p.x < b.r + r && p.y > b.t - r && p.y < b.b + r;
  const line = (a: { x: number; y: number }, b: { x: number; y: number }) => Array.from({ length: 101 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / 100, y: a.y + ((b.y - a.y) * i) / 100 }));

  // label sizes in drawing units: on screen, and the larger lettering in print
  for (const size of [13.5, 19, 22, 24])
    for (const [name, g] of Object.entries(SLINGS))
      for (const apart of [false, true])
        it(`keeps every label clear of the parts, the dimensions and the other labels: ${name}${apart ? " in Custom" : ""} at ${size}`, () => {
          const placed = placeLabels(g, { size, apart });
          expect(placed.map((p) => p.lines.join(" "))).toEqual(partLabels(g, apart).map((p) => p.lines.join(" "))); // none left out
          for (const [i, p] of placed.entries()) {
            const what = p.lines.join(" ");
            for (const q of placed.slice(i + 1)) expect(overlap(p.box, q.box), `${what} / ${q.lines.join(" ")}`).toBe(false);
            for (const l of g.legs) expect(line(anchorPoint(g, l.a), anchorPoint(g, l.b)).some((q) => has(p.box, q, 5)), `${what} on ${l.id}`).toBe(false);
            for (const n of g.nodes) expect(overlap(p.box, { l: n.x - 20, r: n.x + 20, t: n.y - 36, b: n.y + (n.kind === "assembly" ? 72 : 36) }), `${what} on the masterlink`).toBe(false);
            // the dimension line: parallel to the leg, 34 or 56 out on one side
            for (const d of lengthDimensions(g, apart).filter((x) => x.kind === "dimension")) {
              const off = eyeDimensions(g).some((e) => d.legs.includes(e.leg)) ? 56 : 34;
              const len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y), nx = (d.to.y - d.from.y) / len, ny = -(d.to.x - d.from.x) / len;
              const s = g.nodes.length && d.from.x + d.to.x <= 2 * g.nodes[0]!.x ? -1 : 1;
              // a very short one has its arrowheads outside, on lines 17 long
              const t = len < 22 ? 17 / len : 0, ex = (d.to.x - d.from.x) * t, ey = (d.to.y - d.from.y) * t;
              const o = (q: { x: number; y: number }, k: number) => ({ x: q.x + nx * off * s + ex * k, y: q.y + ny * off * s + ey * k });
              expect(line(o(d.from, -1), o(d.to, 1)).some((q) => has(p.box, q)), `${what} on the ${d.text} dimension`).toBe(false);
            }
          }
        });

  it("ends every arrow at its part and starts it at the label, never running through any label", () => {
    for (const [name, g] of Object.entries(SLINGS)) {
      const placed = placeLabels(g, { size: 19 });
      for (const p of placed) {
        expect(p.leaders).toHaveLength(p.arrows);
        for (const { from, tip } of p.leaders) {
          const near = p.parts.some((a) => Math.hypot(tip.x - a.c.x, tip.y - a.c.y) <= Math.hypot(a.long, a.wide) / 2 + 3);
          expect(near, `${name}: ${p.lines[0]}`).toBe(true);
          expect(has(p.box, from, 8)).toBe(true);
          for (const q of placed) expect(line(from, tip).some((pt) => has(q.box, pt)), `${name}: ${p.lines[0]} through ${q.lines[0]}`).toBe(false);
        }
      }
    }
  });

  it("points a shared label at whichever leg's part it reaches without crossing the masterlink", () => {
    for (const [name, g] of Object.entries(SLINGS))
      for (const apart of [false, true])
        for (const p of placeLabels(g, { size: 13.5, apart }).filter((q) => q.part !== "node"))
          for (const { from, tip } of p.leaders)
            for (const n of g.nodes) {
              const body = { l: n.x - 15, r: n.x + 15, t: n.y - 36, b: n.y + (n.kind === "assembly" ? 60 : 30) };
              expect(line(from, tip).some((q) => has(body, q)), `${name}${apart ? " in Custom" : ""}: ${p.lines[0]}`).toBe(false);
            }
  });

  it("stays inside Guided's fixed frame", () => {
    for (const [name, g] of Object.entries(SLINGS)) {
      const [x, y, w, h] = steadyViewBox(g.legs.length).split(" ").map(Number) as [number, number, number, number];
      if (g.legs.length === 1 && g.nodes.length) continue; // Guided has no 1-leg masterlink frame
      for (const p of placeLabels(g, { size: 13.5, within: { l: x, t: y, r: x + w, b: y + h } }))
        expect(p.box.l >= x && p.box.r <= x + w && p.box.t >= y && p.box.b <= y + h, `${name}: ${p.lines[0]} ${JSON.stringify(p.box)}`).toBe(true);
    }
  });

  it("in Custom, writes each inner leg's length nearest its own leg, on its outer side", () => {
    for (const spec of [SAMPLE_SPECS.altechA, SAMPLE_SPECS.altechB] as Spec[]) {
      const g = layout(spec), placed = placeLabels(g, { size: 13.5, apart: true });
      for (const [id, side] of [["l2", -1], ["l3", 1]] as const) {
        const { box } = placed.find((p) => p.legs.join() === id && p.dim)!;
        const at = { x: (box.l + box.r) / 2, y: (box.t + box.b) / 2 };
        const from = (l: Graph["legs"][number]) => { const a = anchorPoint(g, l.a), b = anchorPoint(g, l.b); return at.x - (a.x + ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y)); };
        const own = from(g.legs.find((l) => l.id === id)!);
        expect(Math.sign(own), id).toBe(side);
        for (const l of g.legs) if (l.id !== id) expect(Math.abs(from(l)), `${id} against ${l.id}`).toBeGreaterThan(Math.abs(own));
      }
    }
  });

  type P = { x: number; y: number };
  /** How far a point is from the line between a and b. */
  const away = (p: P, a: P, b: P) => Math.min(...line(a, b).map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
  const centre = (p: PlacedLabel) => ({ x: (p.box.l + p.box.r) / 2, y: (p.box.t + p.box.b) / 2 });

  it("never runs an arrow through the end of a leg on its way to another part", () => {
    for (const [name, g] of Object.entries(SLINGS))
      for (const size of [13.5, 19, 22, 24])
        for (const p of placeLabels(g, { size }).filter((q) => q.part !== "node")) {
          // so short that hardly any chain shows between its fittings: an arrow to the chain can't help passing them
          const short = g.legs.some((l) => { const { bodyA, bodyB } = legGeometry(g, l); return p.legs.includes(l.id) && Math.hypot(bodyB.x - bodyA.x, bodyB.y - bodyA.y) < 20; });
          if (p.part === "rope" && short) continue;
          for (const { from, tip } of p.leaders)
            for (const l of g.legs) {
              const { A, B, bodyA, bodyB } = legGeometry(g, l);
              const what = `${name} at ${size}: ${p.lines[0]} at ${l.id}`;
              if (p.part !== "top" && p.part !== "clutch") expect(Math.min(...line(from, tip).map((q) => away(q, A, bodyA))), `${what}'s top`).toBeGreaterThan(5);
              if (p.part !== "bottom" || !p.legs.includes(l.id)) expect(Math.min(...line(from, tip).map((q) => away(q, bodyB, B))), `${what}'s bottom`).toBeGreaterThan(5);
            }
        }
  });

  it("meets a leg's rope from the side with a short arrow (Ho Lee A)", () => {
    const g = SLINGS.holeeA!;
    for (const size of [13.5, 19, 22, 24])
      for (const p of placeLabels(g, { size }).filter((q) => q.part === "rope" && q.arrows)) {
        const { ux, uy } = legGeometry(g, g.legs.find((l) => l.id === p.legs[0])!), { from, tip } = p.leaders[0]!;
        const d = Math.hypot(tip.x - from.x, tip.y - from.y);
        expect(d, `${p.legs} at ${size}`).toBeLessThan(75 + 1.5 * size);
        expect(Math.abs((tip.x - from.x) * uy - (tip.y - from.y) * ux) / d, `${p.legs} at ${size}`).toBeGreaterThan(0.35); // 20° or more off the leg
      }
  });

  /** Four chain legs with a different hook each, of different lengths. */
  const hooks = (() => {
    const ends: End[] = [end("none", "eye-hook", "16"), { ...end("none", "hook", "16"), variant: { name: "Swivel hoist", shape: "swivel" } }, end("none", "grab-hook", "16"), end("none", "clevis-hook", "16")];
    return layout({ ...SAMPLE_SPECS.altechB, bottoms: ends, lengths: [6, 5, 7, 8], clutches: [{ size: "16" }, null, { size: "16" }, null] } as Spec);
  })();
  it("ends a hook's arrow at the hook as drawn, not in the space beside its shank", () => {
    for (const g of [hooks, ...Object.values(SLINGS)])
      for (const size of [13.5, 19, 22, 24])
        for (const p of placeLabels(g, { size }).filter((q) => q.part === "bottom" && /hook/i.test(q.lines[0]!)))
          for (const { tip } of p.leaders) {
            // the hook's outline from its glyph: x out along the leg from the hook's start, y towards the side its bowl hangs
            const drawn = (l: Leg) => {
              const { B, ux, uy } = legGeometry(g, l), len = FIT_LEN[l.endB.fitting];
              const pts = l.endB.fitting === "grab-hook" ? [[12, -4], [33, -4], [40, 3], [40, 12], [34, 18], [20, 18], [20, 10], [12, 4]] : [[14, -3], [24, -3], [37, -1], [45, 8], [45, 13], [42, 21], [32, 24], [26, 20], [25, 14], [24, 3]];
              const at = pts.map(([x, y]) => ({ x: B.x + ux * (x! - len) - uy * y!, y: B.y + uy * (x! - len) + ux * y! }));
              return Math.min(...at.slice(1).map((q, i) => away(tip, at[i]!, q)));
            };
            expect(Math.min(...g.legs.filter((l) => p.legs.includes(l.id)).map(drawn)), `${p.lines.join(" ")} at ${size}`).toBeLessThan(7);
          }
  });

  it("in Custom with many legs, keeps every length on the drawing area, beside its leg or with an arrow to it", () => {
    for (const n of [5, 6, 8]) {
      let g = addNode(EMPTY_GRAPH, "assembly", { x: 300, y: 70 }).graph;
      for (let i = 0; i < n; i++) g = addLeg(g, "chain", { x: 300, y: 130 }, { x: 80 + (440 * i) / (n - 1), y: 420 }).graph;
      const placed = placeLabels(g, { size: 13.5, apart: true, within: { l: 4, t: 2, r: 596, b: 508 } });
      for (const p of placed.filter((q) => q.dim)) {
        const l = g.legs.find((m) => m.id === p.legs[0])!, { A, B } = legGeometry(g, l);
        const near = p.dim!.kind === "dimension" && away(centre(p), A, B) < 130;
        const beside = near || away(centre(p), A, B) < 70, arrow = p.leaders.some((m) => away(m.tip, A, B) < 12);
        expect(beside || arrow, `${n} legs: ${l.id}`).toBe(true);
        expect(p.box.l >= 0 && p.box.r <= 600 && p.box.t >= 0 && p.box.b <= 510, `${n} legs: ${l.id}`).toBe(true);
      }
    }
  });

  it("keeps labels steady while a leg's end is dragged in Custom", () => {
    let jumps = 0;
    for (const spec of [SAMPLE_SPECS.altechA, SAMPLE_SPECS.altechB, SAMPLE_SPECS.holeeA] as Spec[])
      for (const [dx, dy] of [[0.8, -1], [-1, 0.2], [0.3, 0.6]] as const) {
        const g = layout(spec), last = g.legs.at(-1)!, from = anchorPoint(g, last.b);
        let was: PlacedLabel[] | undefined;
        for (let i = 0; i <= 150; i++) {
          const now = { ...g, legs: g.legs.map((l) => (l === last ? { ...l, b: { x: from.x + i * dx, y: from.y + i * dy } } : l)) };
          const placed = placeLabels(now, { size: 13.5, apart: true, was });
          if (was) for (const [k, p] of placed.entries()) if (Math.hypot(centre(p).x - centre(was[k]!).x, centre(p).y - centre(was[k]!).y) > 40) jumps++;
          was = placed;
        }
      }
    expect(jumps).toBeLessThanOrEqual(18); // nine drags: about two each, when a label's place is taken
  });

  it("in Custom, gives a length an arrow when it would sit as near another leg as its own (Ho Lee A)", () => {
    const g = SLINGS.holeeA!;
    for (const p of placeLabels(g, { size: 13.5, apart: true }).filter((q) => q.dim?.kind === "label" && !q.leaders.length)) {
      const from = (l: Leg) => { const { A, B } = legGeometry(g, l); return Math.min(...[p.box.l, p.box.r].flatMap((x) => [p.box.t, p.box.b].map((y) => away({ x, y }, A, B)))); };
      const own = from(g.legs.find((l) => l.id === p.legs[0])!);
      for (const l of g.legs) if (l.id !== p.legs[0]) expect(from(l), `${p.legs} against ${l.id}`).toBeGreaterThan(own);
    }
  });
});
