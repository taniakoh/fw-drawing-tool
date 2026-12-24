import { describe, expect, it } from "vitest";
import { anchorPoint, end, layout, SAMPLE_SPECS, withEyeSize, type Graph, type Spec } from "../../shared/sling";
import { partLabels, placeLabels, type Box } from "./labels";
import { eyeDimensions, lengthDimensions, steadyViewBox } from "./SlingSvg";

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
  for (const size of [13.5, 19, 24])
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
              const s = g.nodes.length && d.from.x + d.to.x < 2 * g.nodes[0]!.x ? -1 : 1;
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

  it("wraps a long rope name to stay inside Guided's fixed frame, and leaves nothing out (#99)", () => {
    for (const [construction, finish] of [["35x7 IWRC Right Hand", "galv"], ["35x7 IWRC Right Hand", "PVC Coated"], ["6x36 IWRC", "ungalv"]] as const)
      for (const legs of [1, 2, 3, 4] as const)
        for (const lengths of [[2.5, 2.5, 2.5, 2.5], [12.5, 10.5, 10.5, 12.5]]) {
          const s = SAMPLE_SPECS.altechA;
          const g = layout({ ...s, legs, head: legs === 1 ? "none" : s.head, rope: { ...s.rope, construction, finish }, bottoms: s.bottoms.slice(0, legs), lengths: lengths.slice(0, legs), lengthsPerLeg: lengths[0] !== lengths[1] });
          const [x, y, w, h] = steadyViewBox(legs).split(" ").map(Number) as [number, number, number, number];
          const ropes = placeLabels(g, { size: 13.5, within: { l: x, t: y, r: x + w, b: y + h } }).filter((p) => p.part === "rope");
          for (const p of ropes) {
            const what = `${legs} legs, ${lengths.slice(0, legs).join("/")}: ${p.lines.join(" | ")} ${JSON.stringify(p.box)}`;
            expect(p.lines.join(" "), what).toContain(`mtr ${construction} ${finish}`);
            expect(p.box.l >= x && p.box.r <= x + w && p.box.t >= y && p.box.b <= y + h, what).toBe(true);
          }
        }
  });

  it("wraps every long rope name when one would leave no room inside the frame for the next (#99)", () => {
    const thimble = end("thimble-eye"), soft = withEyeSize(end("soft-eye"), 500);
    for (const head of ["masterlink", "assembly"] as const)
      for (const [top, bottom] of [[soft, thimble], [thimble, soft], [soft, soft], [soft, end("thimble-eye", "shackle", "4.75T", "Bow SP")], [soft, end("thimble-eye", "hook", "16", "Bk")]] as const)
        for (const lengths of [[2.5, 3.5, 4.5, 5.5], [12.5, 10.5, 10.75, 12.25]]) {
          const s = SAMPLE_SPECS.altechA;
          const g = layout({ ...s, head, rope: { ...s.rope, construction: "35x7 IWRC Right Hand", finish: "PVC Coated" }, top, bottoms: lengths.map(() => bottom), lengths, lengthsPerLeg: true });
          const [x, y, w, h] = steadyViewBox(4).split(" ").map(Number) as [number, number, number, number];
          for (const p of placeLabels(g, { size: 13.5, within: { l: x, t: y, r: x + w, b: y + h } })) {
            const what = `${head}, ${top.term} to ${bottom.term} ${bottom.fitting}, ${lengths.join("/")}: ${p.lines.join(" | ")} ${JSON.stringify(p.box)}`;
            expect(p.box.l >= x && p.box.r <= x + w && p.box.t >= y && p.box.b <= y + h, what).toBe(true);
          }
        }
  });

  it("keeps a rope name on one line where there is room", () => {
    const g = layout({ ...SAMPLE_SPECS.altechA, rope: { ...SAMPLE_SPECS.altechA.rope, construction: "35x7 IWRC Right Hand", finish: "PVC Coated" } });
    expect(placeLabels(g, { size: 13.5 }).find((p) => p.part === "rope")!.lines).toEqual(["16mm × 2 mtr", "35x7 IWRC Right Hand PVC Coated"]);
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
});
