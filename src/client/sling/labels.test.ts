import { beforeAll, describe, expect, it } from "vitest";
import { addLeg, addNode, dragPart, EMPTY_GRAPH, setLengths } from "../../shared/custom";
import { anchorPoint, end, FIT_LEN, layout, SAMPLE_SPECS, TERM_LEN, toScale, withClutch, withEyeSize, withTerm, type End, type Graph, type Leg, type Spec } from "../../shared/sling";
import { eyeDimensions, legGeometry, lengthDimensions, lengthLine } from "./geometry";
import { followLabels, partLabels, placeLabels, type Box, type PlacedLabel } from "./labels";
import { steadyViewBox } from "./SlingSvg";

/** The sling on the client's marked-up print (#96): 2 legs of 10mm chain on a 20B7 masterlink. */
const client: Spec = {
  ...SAMPLE_SPECS.altechB, legs: 2, rope: { ...SAMPLE_SPECS.altechB.rope, size: 10 }, head: "masterlink", headSize: "20B7", headCode: "",
  top: end("none", "hammerlock", "10"), bottoms: [end("none", "eye-hook", "10"), end("none", "eye-hook", "10")], lengths: [2.4, 2.4],
};
/** C&C's sling (#100): 8mm chain on a masterlink assembly, with short legs beside long ones. */
const shortLegs = (lengths: number[]): Spec => ({
  ...SAMPLE_SPECS.altechB, rope: { ...SAMPLE_SPECS.altechB.rope, size: 8 }, headSize: "13", headCode: "",
  top: end("none", "hammerlock", "8"), bottoms: lengths.map(() => end("none", "hook", "8")), lengths, lengthsPerLeg: true,
});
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

  it("names a clipped eye's clips, with the full count when fewer are drawn, and ? for what isn't picked (#95)", () => {
    const rope = { ...SAMPLE_SPECS.singmar.rope, size: 40 }, eye = withTerm(end("thimble-eye"), "clipped-eye", rope);
    const spec: Spec = { ...SAMPLE_SPECS.singmar, rope, top: eye, bottoms: [{ ...eye, clips: { count: 1, type: "", size: "" } }] };
    expect(named(layout(spec))).toEqual(["8 clips per eye 40mm GALVD [l1]", "1 clip per eye ?mm ? [l1]", "40mm × 4 mtr 6x24 FC galv [l1]"]);
    const legs = named(layout({ ...SAMPLE_SPECS.altechA, bottoms: SAMPLE_SPECS.altechA.bottoms.map((b) => withTerm(b, "clipped-eye", SAMPLE_SPECS.altechA.rope)) }));
    expect(legs).toContain("3 clips per eye 16mm GALVD [l1,l2,l3,l4]");
  });

  it("names the rope ends that only show as small shapes, and leaves ordinary eyes and plain ends unnamed (#95)", () => {
    const ends = (top: End, bottom: End) => named(layout({ ...SAMPLE_SPECS.singmar, top, bottoms: [bottom] })).filter((t) => !t.includes("mtr"));
    expect(ends(end("solid-thimble"), end("stopper"))).toEqual(["solid thimble [l1]", "stopper [l1]"]);
    expect(ends(end("closed-socket"), end("open-socket"))).toEqual(["closed spelter socket [l1]", "open spelter socket [l1]"]);
    expect(ends(end("fused-tapered"), end("seizing"))).toEqual(["fused & tapered [l1]", "seizing [l1]"]);
    expect(ends(end("thimble-eye"), end("plain"))).toEqual([]);
    expect(ends(end("soft-eye"), end("none"))).toEqual([]);
    expect(ends(end("thimble-eye"), end("solid-thimble", "shackle", "4.75T"))).toEqual(["solid thimble [l1]", "4.75T shackle [l1]"]);
  });

  it("points a rope end's arrow at the end itself, inside the fitting beyond it (#95)", () => {
    const g = layout({ ...SAMPLE_SPECS.singmar, bottoms: [end("closed-socket", "shackle", "4.75T")] }), { B, ux, uy } = legGeometry(g, g.legs[0]!);
    const [area] = partLabels(g).find((l) => l.lines.join(" ") === "closed spelter socket")!.parts;
    const inFromTip = (B.x - area!.c.x) * ux + (B.y - area!.c.y) * uy;
    expect(inFromTip).toBeCloseTo(FIT_LEN.shackle + TERM_LEN["closed-socket"] / 2);
  });

  it("shows a size not picked yet as ?, in the part's own unit, for every fitting (#95)", () => {
    const g = layout({ ...client, headSize: "", top: end("none", "hammerlock"), bottoms: [end("none", "shackle"), { ...end("none", "hook"), variant: { name: "Safety eye Bk", unit: "mm" } }] });
    g.legs[0] = { ...g.legs[0]!, clutch: { size: "" } };
    expect(named(g).filter((t) => !t.includes("mtr"))).toEqual([
      "?mm masterlink []", "?mm hammerlock [l1,l2]", "?mm shortening clutch [l1]", "?T shackle [l1]", "Hook Safety eye Bk ?mm [l2]",
    ]);
    const untyped = layout({ ...client, head: "assembly", headSize: " ", bottoms: [0, 1].map(() => ({ ...end("none", "shackle"), variant: { name: "" } })) });
    expect(named(untyped)).toEqual(expect.arrayContaining(["?mm masterlink assembly []", "Shackle ? ?T [l1,l2]"]));
    const coded = layout({ ...client, bottoms: [0, 1].map(() => ({ ...end("none", "hook", "", "Gunnebo"), variant: { name: "" } })) });
    expect(named(coded)).toContain("Hook ? ? Gunnebo [l1,l2]");
  });

  it("shows ? on a clutch or clips picked before the rope or chain has a size, never 0mm (#95)", () => {
    const noSize = { ...client, rope: { ...client.rope, size: 0 } };
    expect(named(layout(withClutch(noSize, "all", true)))).toContain("?mm shortening clutch [l1,l2]");
    const rope = { ...SAMPLE_SPECS.singmar.rope, size: 0 };
    expect(named(layout({ ...SAMPLE_SPECS.singmar, rope, top: withTerm(end("thimble-eye"), "clipped-eye", rope) }))).toContain("3 clips per eye ?mm GALVD [l1]");
    // an FW saved with the 0
    const saved = layout(client);
    saved.legs[0] = { ...saved.legs[0]!, clutch: { size: "0" } };
    expect(named(saved)).toContain("?mm shortening clutch [l1]");
  });

  it("points one arrow at a part every leg has, and one at each when only some legs have it (Altech B)", () => {
    const arrows = partLabels(layout(SAMPLE_SPECS.altechB)).map((l) => [l.lines.join(" "), l.arrows]);
    expect(arrows).toEqual([
      ["38mm masterlink assembly", 1], ["16mm hammerlock + 3 link", 1], ["16mm grab hook (LHS)", 2], ["16mm clevis hook Bk", 2],
      ["16mm × 6 mtr alloy chain", 0], // it stands on its dimension
    ]);
  });

  it("gives each leg of mixed lengths its own label, the one rope's size and material written once (Ho Lee A)", () => {
    for (const apart of [false, true]) {
      const ropes = partLabels(layout(SAMPLE_SPECS.holeeA), apart).filter((l) => l.part === "rope");
      expect(ropes.map((l) => [l.legs.join(), l.lines])).toEqual([
        ["l1", ["24mm × 6 mtr", "6x36 IWRC galv"]], ["l2", ["6 mtr"]], ["l3", ["8.5 mtr"]], ["l4", ["8.5 mtr"]],
      ]);
    }
  });

  it("writes the size and material on an outer leg, whichever leg comes first", () => {
    const g = layout(SAMPLE_SPECS.holeeA);
    const [l1, l2, l3, l4] = g.legs as [Leg, Leg, Leg, Leg];
    expect(named({ ...g, legs: [l2, l1, l3, l4] }).filter((t) => t.includes("mtr"))).toEqual(["6 mtr [l2]", "24mm × 6 mtr 6x36 IWRC galv [l1]", "8.5 mtr [l3]", "8.5 mtr [l4]"]);
  });

  it("writes both legs' size and material on a 2-leg sling of two lengths, which has no inner leg", () => {
    expect(named(layout({ ...client, lengths: [2.4, 3], lengthsPerLeg: true })).filter((t) => t.includes("mtr"))).toEqual(["10mm × 2.4 mtr alloy chain [l1]", "10mm × 3 mtr alloy chain [l2]"]);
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

  it("names a rope that differs in anything written on its label, not only its size", () => {
    const with1 = (spec: Spec, rope: Partial<Leg["rope"]>) => { const g = layout(spec); return { ...g, legs: g.legs.map((l, i) => (i ? { ...l, rope: { ...l.rope, ...rope } } : l)) }; };
    const wire2: Spec = { ...SAMPLE_SPECS.altechA, legs: 2 };
    for (const [spec, rope] of [[wire2, { construction: "6x24 FC" }], [wire2, { finish: "ungalv" }], [client, { grade: "Stainless" }], [client, { material: "wire", construction: "6x24 FC", finish: "galv" }]] as const)
      for (const apart of [false, true]) {
        const ropes = named(with1(spec, rope), apart).filter((t) => t.includes("mtr"));
        expect(ropes, JSON.stringify(rope)).toHaveLength(2);
        expect(ropes[1]!.startsWith(ropes[0]!.slice(0, 4)), JSON.stringify(rope)).toBe(true); // its size too, not "2 mtr" alone
        expect(ropes[0]!.replace(/ \[.*/, "")).not.toBe(ropes[1]!.replace(/ \[.*/, ""));
      }
  });

  it("takes two ropes as one when they differ only in what the other material has", () => {
    // a chain leg keeps the construction it had as wire rope: nobody sees it, so the two legs still match
    const g = layout(client);
    g.legs[1] = { ...g.legs[1]!, rope: { ...g.legs[1]!.rope, construction: "6x24 FC", finish: "galv" } };
    expect(named(g).filter((t) => t.includes("mtr"))).toEqual(["10mm × 2.4 mtr alloy chain [l1,l2]"]);
    expect(named(g, true).filter((t) => t.includes("mtr"))).toEqual(["10mm × 2.4 mtr alloy chain [l1]", "2.4 mtr [l2]"]);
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
    "two 0.8 m legs and two of 3 m": layout(shortLegs([0.8, 0.8, 3, 3])),
    "0.8 m legs outside 3 m ones": layout(shortLegs([0.8, 3, 3, 0.8])),
    "four short legs, 3 m cut to 1.2 m": toScale(layout(shortLegs([1, 1, 1, 3])), setLengths(layout(shortLegs([1, 1, 1, 3])), ["l4"], 1.2)),
    "sized soft eyes": layout({ ...SAMPLE_SPECS.altechA, top: withEyeSize(end("soft-eye"), 300), bottoms: SAMPLE_SPECS.altechA.bottoms.map(() => withEyeSize(end("soft-eye", "shackle", "4.75T"), 500)) }),
    "a clipped eye at each end": layout({ ...SAMPLE_SPECS.singmar, top: withTerm(end("thimble-eye"), "clipped-eye", SAMPLE_SPECS.singmar.rope), bottoms: [withTerm(end("thimble-eye"), "clipped-eye", SAMPLE_SPECS.singmar.rope)] }),
    "clipped eyes on 4 legs": layout({ ...SAMPLE_SPECS.altechA, top: withTerm(SAMPLE_SPECS.altechA.top, "clipped-eye", SAMPLE_SPECS.altechA.rope), bottoms: SAMPLE_SPECS.altechA.bottoms.map((b) => withTerm(b, "clipped-eye", SAMPLE_SPECS.altechA.rope)) }),
    "named rope ends": layout({ ...SAMPLE_SPECS.singmar, top: end("closed-socket"), bottoms: [end("solid-thimble", "shackle", "4.75T")] }),
    "named rope ends on 4 legs": layout({ ...SAMPLE_SPECS.altechA, top: end("solid-thimble"), bottoms: SAMPLE_SPECS.altechA.bottoms.map((b, i) => ({ ...b, term: i % 2 ? "open-socket" : "closed-socket" })) }),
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
            // the dimension line, parallel to the leg
            for (const d of lengthDimensions(g, apart)) {
              const { n, off } = lengthLine(d, eyeDimensions(g), g.nodes[0]?.x ?? 300), len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y);
              // a very short one has its arrowheads outside, on lines 17 long
              const t = len < 22 ? 17 / len : 0, ex = (d.to.x - d.from.x) * t, ey = (d.to.y - d.from.y) * t;
              const o = (q: { x: number; y: number }, k: number) => ({ x: q.x + n.x * off + ex * k, y: q.y + n.y * off + ey * k });
              expect(line(o(d.from, -1), o(d.to, 1)).some((q) => has(p.box, q)), `${what} on the ${d.text} dimension`).toBe(false);
            }
          }
        });

  it("ends every arrow at its part and starts it at the label, never running through any label", () => {
    for (const [name, g] of Object.entries(SLINGS)) {
      const placed = placeLabels(g, { size: 19 });
      for (const p of placed) {
        // a length with no room beside its leg gets an arrow after all
        if (p.part === "rope" && !p.arrows) expect(p.leaders.length).toBeLessThanOrEqual(1);
        else expect(p.leaders).toHaveLength(p.arrows);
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

  it("gives a long rope name an arrow rather than leave it under another leg (#99)", () => {
    const s = SAMPLE_SPECS.altechA, [x, y, w, h] = steadyViewBox(4).split(" ").map(Number) as [number, number, number, number];
    for (const finish of ["galv", "PVC Coated"]) for (const lengths of [[12.5, 10.5, 10.5, 12.5], [2.5, 2.5, 2.5, 2.5], [6, 6, 8.5, 8.5], [2.5, 3.5, 4.5, 5.5]]) {
      const g = layout({ ...s, rope: { ...s.rope, construction: "35x7 IWRC Right Hand", finish }, lengths, lengthsPerLeg: true });
      for (const p of placeLabels(g, { size: 13.5, within: { l: x, t: y, r: x + w, b: y + h } }).filter((q) => q.dim && !q.leaders.length)) {
        for (const l of g.legs.filter((m) => !p.legs.includes(m.id))) {
          const foot = anchorPoint(g, l.b);
          expect(foot.x > p.box.l && foot.x < p.box.r && foot.y < p.box.t, `${finish} ${lengths.join("/")}: ${p.lines[0]} of ${p.legs.join()} under ${l.id}`).toBe(false);
        }
      }
    }
  });

  it("keeps short legs' hooks apart, and their lengths' arrows off the other legs (#100)", () => {
    const cut = layout(shortLegs([1, 1, 1, 3]));
    for (const g of [layout(shortLegs([0.8, 0.8, 3, 3])), layout(shortLegs([0.8, 3, 3, 0.8])), toScale(cut, setLengths(cut, ["l4"], 1.2))]) {
      // a hook takes 8 on one side of its leg and 25 on the other, 46 back from its end
      const hooks = g.legs.map((l) => { const { B, ux, uy } = legGeometry(g, l); return [0, 23, 46].flatMap((k) => [-8, 8, 25].map((w) => ({ x: B.x - ux * k - uy * w, y: B.y - uy * k + ux * w }))); });
      for (const [i, h] of hooks.entries()) for (const o of hooks.slice(i + 1)) for (const p of h) for (const q of o) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(8);
      for (const size of [13.5, 19, 22, 24]) for (const apart of [false, true])
        for (const p of placeLabels(g, { size, apart }).filter((q) => q.part === "rope")) for (const { from, tip } of p.leaders)
          for (const l of g.legs) if (l.id !== p.legs[0]) { const { A, B } = legGeometry(g, l); expect(Math.min(...line(from, tip).map((q) => away(q, A, B))), `${p.legs} by ${l.id} at ${size}`).toBeGreaterThan(8.9); }
    }
  });

  it("keeps a length's arrow off another leg's hook, as laid out and after a leg is moved near it (#100)", () => {
    const sling = (lengths: number[]) => layout({ ...shortLegs(lengths), bottoms: lengths.map(() => end("none", "eye-hook", "8")) });
    const slid = (g: Graph, id: string, x: number) => dragPart(g, { type: "leg", id }, { x, y: 0 });
    const uneven = sling([0.8, 0.8, 3, 3]), outerShort = sling([2, 3, 3, 2]);
    const drawings: [string, Graph][] = [
      ["leg 4 moved in", slid(uneven, "l4", -50)], ["leg 3 moved out", slid(uneven, "l3", 40)],
      ["nothing moved", outerShort], ["leg 3 moved out, short outer legs", slid(outerShort, "l3", 40)],
    ];
    const places = [{ size: 13.5, apart: true, within: { l: 4, t: 2, r: 596, b: 508 } }, ...[13.5, 19, 22, 24].map((size) => ({ size }))];
    for (const [name, g] of drawings) for (const [i, place] of places.entries())
      for (const p of placeLabels(g, place).filter((q) => q.part === "rope")) for (const { from, tip } of p.leaders)
        for (const l of g.legs) if (l.id !== p.legs[0]) {
          // the hook as drawn: 46 back from the leg's end, 8 to one side of it and 25 to the other
          const { B, ux, uy } = legGeometry(g, l);
          const on = line(from, tip).some((q) => { const back = (B.x - q.x) * ux + (B.y - q.y) * uy, side = (q.y - B.y) * ux - (q.x - B.x) * uy; return back > 0 && back < 46 && side > -8 && side < 25; });
          expect(on, `${name} at ${place.size}${i ? "" : " in Custom"}: ${p.legs} over ${l.id}'s hook`).toBe(false);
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

  it("keeps a 1-leg sling's rope end labels within its length, so print doesn't shrink the drawing to fit them (#95)", () => {
    for (const [top, bottom] of [["closed-socket", "stopper"], ["fused-tapered", "seizing"], ["solid-thimble", "open-socket"]] as const) {
      const g = layout({ ...SAMPLE_SPECS.singmar, top: end(top), bottoms: [end(bottom)] }), { A, B } = legGeometry(g, g.legs[0]!);
      for (const p of placeLabels(g, { size: 24 })) expect([p.box.l >= A.x - 10, p.box.r <= B.x + 10], p.lines.join(" ")).toEqual([true, true]);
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

  describe("on 3- and 4-sling pages, where the lettering is largest", () => {
    /** Four legs of mixed lengths, and of mixed ropes, with small and large ends. */
    const crowded: [string, Graph][] = [];
    const eye = withEyeSize(end("soft-eye"), 500);
    for (const [ends, spec] of [
      ["soft eyes", { ...SAMPLE_SPECS.altechA, rope: { ...SAMPLE_SPECS.altechA.rope, finish: "ungalv" }, head: "masterlink", headSize: "45", headCode: "Gunnebo PO", bottoms: [eye, eye, eye, eye] }],
      ["shackles", SAMPLE_SPECS.altechA], ["hooks", SAMPLE_SPECS.altechB],
    ] as [string, Spec][])
      for (const lengths of [[2, 3, 3, 2], [2, 2, 3, 3], [6, 2, 6, 6], [2, 2, 2, 2]])
        for (const sizes of [[16, 16, 16, 16], [16, 13, 20, 16]]) {
          const g = layout({ ...spec, lengths, lengthsPerLeg: true });
          crowded.push([`${ends}, ${lengths.join("/")} m, ${sizes.join("/")}mm`, { ...g, legs: g.legs.map((l, i) => ({ ...l, rope: { ...l.rope, size: sizes[i]! } })) }]);
        }

    const placedAt = (size: number) => crowded.map(([name, g]) => ({ name, g, size, placed: placeLabels(g, { size }) }));
    let all: ReturnType<typeof placedAt>;
    beforeAll(() => { all = [19, 24].flatMap(placedAt); }, 90_000);

    it("never runs an arrow through another label", () => {
      for (const { name, size, placed } of all) {
          for (const p of placed) for (const { from, tip } of p.leaders) for (const q of placed)
            expect(line(from, tip).some((pt) => has(q.box, pt)), `${name} at ${size}: ${p.lines[0]} through ${q.lines[0]}`).toBe(false);
        }
    });

    it("meets each inner leg's rope from the side with a short arrow, past one other leg at most and never the masterlink", () => {
      for (const { name, g, size, placed } of all)
          for (const p of placed.filter((q) => q.part === "rope" && q.arrows)) {
            const { ux, uy } = legGeometry(g, g.legs.find((l) => l.id === p.legs[0])!), { from, tip } = p.leaders[0]!, what = `${name} at ${size}: ${p.legs}`;
            const d = Math.hypot(tip.x - from.x, tip.y - from.y);
            expect(Math.abs((tip.x - from.x) * uy - (tip.y - from.y) * ux) / d, what).toBeGreaterThan(0.34); // 20° or more off the leg
            expect(d, what).toBeLessThan(220);
            const crossed = g.legs.filter((l) => { const { A, B } = legGeometry(g, l); return l.id !== p.legs[0] && Math.min(...line(from, tip).map((q) => away(q, A, B))) < 2; });
            expect(crossed.length, what).toBeLessThanOrEqual(1);
            for (const n of g.nodes) expect(line(from, tip).some((q) => has({ l: n.x - 15, r: n.x + 15, t: n.y - 32, b: n.y + 30 }, q)), what).toBe(false);
          }
    });

    it("never runs a length's arrow across another leg", () => {
      let arrows = 0;
      for (const { name, g, size, placed } of all)
        for (const p of placed.filter((q) => q.part === "rope")) for (const { from, tip } of p.leaders) {
          arrows++;
          for (const l of g.legs) if (l.id !== p.legs[0]) { const { A, B } = legGeometry(g, l); expect(Math.min(...line(from, tip).map((q) => away(q, A, B))), `${name} at ${size}: ${p.legs} across ${l.id}`).toBeGreaterThan(2); }
        }
      expect(arrows).toBeGreaterThan(0);
    });

    it("keeps the labels round the sling, so the drawing isn't shrunk to fit them", () => {
      for (const { name, placed } of all.filter((q) => q.size === 24)) {
        const boxes = placed.map((p) => p.box);
        expect(Math.max(...boxes.map((b) => b.r)) - Math.min(...boxes.map((b) => b.l)), name).toBeLessThan(900);
      }
    });
  });

  it("in Custom, keeps the length of a leg near the edge on the drawing area", () => {
    const within = { l: 4, t: 2, r: 596, b: 508 };
    for (const x of [30, 60, 300, 540, 570]) {
      const g = addLeg(EMPTY_GRAPH, "wire", { x, y: 100 }, { x, y: 400 }).graph;
      const p = placeLabels(g, { size: 13.5, apart: true, within }).find((q) => q.dim)!;
      expect(p.box.l >= within.l && p.box.r <= within.r, `x ${x}: ${JSON.stringify(p.box)}`).toBe(true);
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
        const near = p.dim!.kind === "outer" && away(centre(p), A, B) < 130;
        const { a, b } = lengthLine(p.dim!, eyeDimensions(g), g.nodes[0]!.x);
        const beside = near || away(centre(p), A, B) < 70, arrow = p.leaders.some((m) => away(m.tip, a, b) < 5);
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
  }, 90_000); // over a thousand placements: well inside the usual limit, but not on a busy machine

  it("moves no label but the dragged leg's own while a leg is held in Custom, and its arrows still reach their parts", () => {
    for (const spec of [SAMPLE_SPECS.altechA, SAMPLE_SPECS.altechB, SAMPLE_SPECS.holeeA] as Spec[]) {
      const g = layout(spec), rest = placeLabels(g, { size: 13.5, apart: true, within: { l: 4, r: 596, t: 2, b: 508 } }), held = g.legs[0]!.id;
      expect(followLabels(rest, g, 13.5).map((l) => l.box)).toEqual(rest.map((l) => l.box));
      for (const x of [-40, -10, 25, 60]) {
        const now = dragPart(g, { type: "leg", id: held }, { x, y: 0 }), labels = followLabels(rest, now, 13.5);
        expect(labels.map((l) => l.id)).toEqual(rest.map((l) => l.id));
        for (const [i, l] of labels.entries()) {
          if (!l.legs.includes(held)) expect(l.box).toEqual(rest[i]!.box);
          const parts = l.arrows > 1 ? l.parts : [l.parts[Math.max(0, l.by)]!];
          for (const [k, m] of l.leaders.entries()) expect(Math.hypot(m.tip.x - parts[k]!.c.x, m.tip.y - parts[k]!.c.y)).toBeLessThan(40);
        }
      }
    }
  });

  it("takes every label along with a masterlink, and shows a length's new number, while held", () => {
    const g = layout(SAMPLE_SPECS.altechA), rest = placeLabels(g, { size: 13.5, apart: true });
    const moved = followLabels(rest, dragPart(g, { type: "node", id: g.nodes[0]!.id }, { x: 20, y: 10 }), 13.5);
    for (const [i, l] of moved.entries()) { expect(l.at.x - rest[i]!.at.x).toBeCloseTo(20); expect(l.at.y - rest[i]!.at.y).toBeCloseTo(10); }
    const longer = followLabels(rest, setLengths(g, [g.legs[1]!.id], 3.5), 13.5).find((l) => l.dim && l.legs[0] === g.legs[1]!.id)!;
    expect(longer.lines.join(" ")).toContain("3.5 mtr");
  });

  it("never leaves a length without an arrow between its leg and the next one in, where two would look alike", () => {
    let arrows = 0;
    for (const spec of [SAMPLE_SPECS.altechA, SAMPLE_SPECS.altechB, SAMPLE_SPECS.holeeA] as Spec[])
      for (const [dx, dy] of [[-1, 0], [-0.8, -0.8], [0.8, -1], [-1, 0.2]] as const) {
        const g = layout(spec), last = g.legs.at(-1)!, to = anchorPoint(g, last.b), cx = g.nodes[0]!.x;
        for (const i of [0, 40, 80, 120, 160]) {
          const now = { ...g, legs: g.legs.map((l) => (l === last ? { ...l, b: { x: to.x + i * dx, y: to.y + i * dy } } : l)) };
          for (const p of placeLabels(now, { size: 13.5, apart: true, within: { l: 4, t: 2, r: 596, b: 508 } }).filter((q) => q.dim && q.by !== -1 && q.leaders.length)) {
            arrows++;
            for (const { from, tip } of p.leaders) expect(Math.hypot(tip.x - from.x, tip.y - from.y), `${p.lines[0]} for ${p.legs}`).toBeGreaterThan(10); // long enough to see
          }
          for (const p of placeLabels(now, { size: 13.5, apart: true, within: { l: 4, t: 2, r: 596, b: 508 } }).filter((q) => q.dim && !q.leaders.length)) {
            const c = centre(p), at = (l: Leg) => { const { A, B } = legGeometry(now, l); return c.y > Math.min(A.y, B.y) && c.y < Math.max(A.y, B.y) ? A.x + ((B.x - A.x) * (c.y - A.y)) / (B.y - A.y) : null; };
            const own = at(now.legs.find((l) => l.id === p.legs[0])!);
            if (own === null) continue;
            const { A, B } = legGeometry(now, now.legs.find((l) => l.id === p.legs[0])!), side = Math.sign(c.x - own);
            const inner = side !== ((A.x + B.x) / 2 <= cx ? -1 : 1);
            const beyond = now.legs.some((l) => { const x = l.id === p.legs[0] ? null : at(l); return x !== null && (x - c.x) * side > 0; });
            expect(inner && beyond, `${p.lines[0]} for ${p.legs}, dragged ${i} by ${dx},${dy}`).toBe(false);
          }
        }
      }
    expect(arrows).toBeGreaterThan(0);
  }, 30_000);

  it("points a length's arrow at its measuring line", () => {
    let arrows = 0;
    for (const [name, g] of Object.entries(SLINGS))
      for (const size of [13.5, 19, 24])
        for (const apart of [false, true])
          for (const p of placeLabels(g, { size, apart }).filter((q) => q.dim)) for (const { tip } of p.leaders) {
            const { a, b } = lengthLine(p.dim!, eyeDimensions(g), g.nodes[0]?.x ?? 300);
            arrows++;
            expect(away(tip, a, b), `${name} at ${size}: ${p.legs}`).toBeLessThan(5);
          }
    expect(arrows).toBeGreaterThan(0);
  });

  it("in Custom, gives an inner leg's length an arrow when it would sit as near another leg as its own measuring line", () => {
    for (const g of [SLINGS.holeeA!, SLINGS.altechA!, SLINGS.altechB!]) for (const p of placeLabels(g, { size: 13.5, apart: true }).filter((q) => q.dim?.kind === "inner" && !q.leaders.length)) {
      const from = (A: P, B: P) => Math.min(...[p.box.l, p.box.r].flatMap((x) => [p.box.t, p.box.b].map((y) => away({ x, y }, A, B))));
      const { a, b } = lengthLine(p.dim!, eyeDimensions(g), g.nodes[0]!.x), own = from(a, b);
      for (const l of g.legs) if (l.id !== p.legs[0]) expect(from(legGeometry(g, l).A, legGeometry(g, l).B), `${p.legs} against ${l.id}`).toBeGreaterThan(own);
    }
  });
});
