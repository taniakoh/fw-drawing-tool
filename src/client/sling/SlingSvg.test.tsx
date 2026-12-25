// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Shape } from "../../shared/parts";
import { addLeg, EMPTY_GRAPH } from "../../shared/custom";
import { anchorPoint, CANVAS, end, endReach, FIT_LEN, fittingShape, layout, SAMPLE_SPECS, withEyeSize, type End } from "../../shared/sling";
import { eyeDimensions, fittingDrawn, legGeometry, lengthDimensions } from "./geometry";
import { placeLabels } from "./labels";
import { FittingGlyph, SlingSvg, steadyViewBox } from "./SlingSvg";

afterEach(cleanup);
/** A label's lines. */
const words = (text: Element) => [...text.querySelectorAll("tspan")].map((t) => t.textContent);

describe("Sling drawing", () => {
  it("draws a length as a dimension: two extension lines, a line with an arrowhead at each end, and the rope's size, length and material on it", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
    const dims = screen.getAllByRole("group", { name: /^Length/ });
    expect(dims.map((d) => d.getAttribute("aria-label"))).toEqual(["Length 2 m, all legs"]);
    const dim = dims[0]!;
    expect(dim.querySelectorAll(".pd-dim__ext")).toHaveLength(2);
    expect(dim.querySelectorAll(".pd-dim__line")).toHaveLength(1);
    expect(dim.querySelectorAll(".pd-dim__arrow")).toHaveLength(2);
    expect(words(dim.querySelector("text")!)).toEqual(["16mm × 2 mtr", "6x36 IWRC galv"]);
    // the length is written once
    expect(container.textContent!.match(/2 mtr|2 m\b/g)).toHaveLength(1);
  });

  it("labels each part with its own arrow: a line and an arrowhead (#96)", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechB)} />);
    const labels = [...container.querySelectorAll(".pd-callout")].map((c) => [words(c.querySelector("text")!).join(" "), c.querySelectorAll("line").length, c.querySelectorAll(".pd-dim__arrow").length]);
    expect(labels).toEqual([
      ["38mm masterlink assembly", 1, 1], ["16mm hammerlock + 3 link", 1, 1],
      ["16mm grab hook (LHS)", 2, 2], ["16mm clevis hook Bk", 2, 2], // only some legs have these: an arrow to each
    ]);
  });

  it("settles when text measures a little differently at each zoom, instead of re-cropping for ever", () => {
    let n = 0;
    const proto = SVGElement.prototype as unknown as { getBBox?: () => unknown };
    proto.getBBox = () => ({ x: 0, y: 0, width: 500 + (n++ % 2), height: 300 });
    try {
      const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
      expect(container.querySelector("svg")!.getAttribute("viewBox")).toBe("-20 -16 540 332");
      expect(n).toBeLessThan(10);
    } finally { delete proto.getBBox; }
  });
});

describe("A length too short for its arrowheads (#98)", () => {
  // 1 m legs beside a 6 m one, as saved before short legs kept some chain showing (#100): 10 units of it between their parts
  const now = layout({ ...SAMPLE_SPECS.altechB, top: end("none", "hammerlock", "10"), bottoms: Array.from({ length: 4 }, () => end("none", "hook", "10")), lengths: [6, 1, 1, 1], lengthsPerLeg: true });
  const g = { ...now, legs: now.legs.map((l, i) => {
    const { A, ux, uy } = legGeometry(now, l), long = FIT_LEN.hammerlock + FIT_LEN.hook + 10;
    return i ? { ...l, b: { x: A.x + ux * long, y: A.y + uy * long } } : l;
  }) };
  /** Each arrowhead of a length: its tip and the middle of its back edge. */
  const heads = (dim: Element) => [...dim.querySelectorAll(":scope > g > .pd-dim__arrow")].map((p) => {
    const [tx, ty, ax, ay, bx, by] = p.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number, number, number];
    return { tip: { x: tx, y: ty }, back: { x: (ax + bx) / 2, y: (ay + by) / 2 } };
  });
  const apart = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);

  it("puts the arrowheads outside, pointing in, so they don't overlap; a longer one keeps them inside", () => {
    render(<SlingSvg graph={g} />);
    const [s1, s2] = heads(screen.getByRole("group", { name: "Length 6 m" })) as [ReturnType<typeof heads>[0], ReturnType<typeof heads>[0]];
    expect(apart(s1.back, s2.back)).toBeLessThan(apart(s1.tip, s2.tip));
    const short = screen.getAllByRole("group", { name: "Length 1 m" }).map(heads).filter((h) => h.length === 2);
    expect(short).toHaveLength(3);
    for (const [a, b] of short) expect(apart(a!.back, b!.back)).toBeCloseTo(apart(a!.tip, b!.tip) + 18, 1);
  });

  it("in Custom, leaves each arrowhead free to take hold of", () => {
    const leg = { ...g.legs[3]!, a: { x: 70, y: 150 }, b: { x: 130, y: 150 } }; // shorter than its parts
    render(<SlingSvg graph={{ nodes: [], legs: [leg] }} onLength={{ down() {}, key() {}, set() {} }} />);
    const [a, b] = screen.getAllByRole("slider").map((h) => {
      const c = h.querySelector("circle")!, n = (k: string) => Number(c.getAttribute(k));
      const p = heads(h.parentElement!)[h === screen.getAllByRole("slider")[0] ? 0 : 1]!;
      return { hit: { x: n("cx"), y: n("cy") }, r: n("r"), middle: { x: (p.tip.x + p.back.x) / 2, y: (p.tip.y + p.back.y) / 2 } };
    });
    expect(apart(a!.middle, a!.hit)).toBeLessThan(a!.r);
    expect(apart(b!.middle, b!.hit)).toBeLessThan(b!.r);
    expect(apart(a!.middle, b!.hit)).toBeGreaterThan(b!.r);
    expect(apart(b!.middle, a!.hit)).toBeGreaterThan(a!.r);
  });
});

describe("Clicking a leg end in Custom", () => {
  it("marks the selected part's label too", () => {
    const g = layout(SAMPLE_SPECS.altechB);
    const { container } = render(<SlingSvg graph={g} onItemDown={() => {}} selected={{ type: "end", id: "l3", which: "b" }} onLength={{ down() {}, key() {}, set() {} }} />);
    expect([...container.querySelectorAll(".pd-label.is-sel")].map((t) => words(t).join(" "))).toEqual(["16mm clevis hook Bk"]);
  });

  it("keeps a guided sling's labels on the drawing area (#96)", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} onItemDown={() => {}} onLength={{ down() {}, key() {}, set() {} }} />);
    const shackle = [...container.querySelectorAll<SVGTextElement>("text.pd-label")].find((t) => t.textContent!.includes("shackle"))!;
    const x = Number(shackle.querySelector("tspan")!.getAttribute("x")), w = 13 * 13.5 * 0.6; // "4.75T shackle"
    const left = { start: x, middle: x - w / 2, end: x - w }[shackle.getAttribute("text-anchor") as "start" | "middle" | "end"];
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + w).toBeLessThanOrEqual(CANVAS.width);
  });

  // the whole end takes the click, not only its tip: a hook's shank and bowl hang well back from the tip, to one side
  it("covers the whole end, termination and fitting, and a hook's bowl to its side", () => {
    const g = layout(SAMPLE_SPECS.altechA);
    const leg = g.legs[0]!;
    const hooked = { ...g, legs: [{ ...leg, endB: { ...end("thimble-eye"), fitting: "hook" as const } }] };
    const downs: string[] = [];
    const { container } = render(<SlingSvg graph={hooked} onItemDown={(_, t) => downs.push(JSON.stringify(t))} />);
    const hits = [...container.querySelectorAll<SVGRectElement>("rect.pd-endhit")];
    expect(hits).toHaveLength(2);
    const b = hits[1]!;
    const n = (k: string) => Number(b.getAttribute(k));
    // from past where the leg's body meets the eye, to beyond the tip
    expect(n("x")).toBeLessThanOrEqual(-endReach(hooked.legs[0]!.endB));
    expect(n("x") + n("width")).toBeGreaterThan(0);
    // the hook's bowl reaches 25 to the side
    expect(n("y") + n("height")).toBeGreaterThanOrEqual(26);
    b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(downs).toEqual([JSON.stringify({ type: "end", id: leg.id, which: "b" })]);
  });
});

describe("lengthDimensions", () => {
  it("dimensions a single wire leg from eye tip to eye tip (Singmar)", () => {
    expect(lengthDimensions(layout(SAMPLE_SPECS.singmar))).toEqual([
      { legs: ["l1"], text: "4 m", kind: "outer", from: { x: 70, y: 150 }, to: { x: 530, y: 150 } },
    ]);
  });

  it("leaves a shackle beyond the eye out of a wire leg's length", () => {
    const g = layout({ ...SAMPLE_SPECS.singmar, bottoms: [end("thimble-eye", "shackle")] });
    // the leg's end is the shackle's tip at x 530; the shackle reaches 34 in, so the eye's tip is at 496
    expect(lengthDimensions(g)[0]).toMatchObject({ from: { x: 70, y: 150 }, to: { x: 496, y: 150 } });
  });

  it("measures a chain leg over the chain only, from below the hammerlock to the hook's clevis (#98)", () => {
    const hook: End = { ...end("none", "hook", "10"), variant: { name: "Safety clevis Bk", shape: "clevis", unit: "mm" } };
    const g = layout({ ...SAMPLE_SPECS.altechB, legs: 1, head: "none", top: end("none", "hammerlock", "10"), bottoms: [hook], lengths: [2.4] });
    // the leg is drawn from x 70 to 530; the hammerlock reaches 22 in from the top, the hook 46 in from the bottom
    expect(lengthDimensions(g)).toEqual([{ legs: ["l1"], text: "2.4 m", kind: "outer", from: { x: 92, y: 150 }, to: { x: 484, y: 150 } }]);
  });

  it("leaves a shortening clutch out of a chain leg's length (#98)", () => {
    const g = layout({ ...SAMPLE_SPECS.altechB, legs: 1, head: "none", top: end("none", "hammerlock", "10"), bottoms: [end("none", "hook", "10")], lengths: [2.4], clutches: [{ size: "10" }] });
    // the clutch takes the 26 below the hammerlock, so the first chain link is at x 118
    expect(lengthDimensions(g)[0]).toMatchObject({ from: { x: 118, y: 150 }, to: { x: 484, y: 150 } });
  });

  /** A loose chain leg drawn `long` units long with a hammerlock (22), a clutch (26) and a hook (46): 94 of parts. */
  const short = (long: number) => {
    const g = layout({ ...SAMPLE_SPECS.altechB, legs: 1, head: "none", top: end("none", "hammerlock", "10"), bottoms: [end("none", "hook", "10")], lengths: [1], clutches: [{ size: "10" }] });
    return { ...g, legs: [{ ...g.legs[0]!, b: { x: 70 + long, y: 150 } }] };
  };

  it("never runs a length backwards on a leg drawn shorter than its parts, so an outward pull lengthens it (#98)", () => {
    const [d] = lengthDimensions(short(78));
    expect(d!.to.x).toBeGreaterThan(d!.from.x);
    // between the ends of the leg, not beyond them
    expect(d!.from.x).toBeGreaterThan(70);
    expect(d!.to.x).toBeLessThan(148);

    const pulls: { which: string; x: number }[] = [];
    render(<SlingSvg graph={short(78)} onLength={{ down: (_, h, along) => pulls.push({ which: h.which, x: along.x }), key() {}, set() {} }} />);
    for (const arrow of screen.getAllByRole("slider")) arrow.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(pulls.map((p) => [p.which, Math.sign(p.x)])).toEqual([["a", -1], ["b", 1]]);
  });

  it("measures a chain leg with no fittings from end to end", () => {
    const g = layout({ ...SAMPLE_SPECS.altechB, legs: 1, head: "none", top: end("none"), bottoms: [end("none")], lengths: [3] });
    expect(lengthDimensions(g)[0]).toMatchObject({ from: { x: 70, y: 150 }, to: { x: 530, y: 150 } });
  });

  it("gives legs of one length on a masterlink one shared dimension, on the outer left leg (Altech A)", () => {
    // leg 1 runs from the assembly's left link (283, 142) to its shackle's tip (105, 360); the shackle reaches 34 in
    expect(lengthDimensions(layout(SAMPLE_SPECS.altechA))).toEqual([{
      legs: ["l1", "l2", "l3", "l4"], text: "2 m", kind: "outer",
      from: { x: 283, y: 142 }, to: { x: expect.closeTo(126.5, 1), y: expect.closeTo(333.66, 1) },
    }]);
  });

  it("in Custom, keeps legs of one length apart, so each can be dragged on its own", () => {
    expect(lengthDimensions(layout(SAMPLE_SPECS.altechA), true).map((d) => [d.legs, d.kind])).toEqual([
      [["l1"], "outer"], [["l2"], "inner"], [["l3"], "inner"], [["l4"], "outer"],
    ]);
  });

  it("gives every leg its own length when lengths on a masterlink differ (Ho Lee A)", () => {
    expect(lengthDimensions(layout(SAMPLE_SPECS.holeeA)).map((d) => [d.legs, d.text, d.kind])).toEqual([
      [["l1"], "6 m", "outer"], [["l2"], "6 m", "inner"], [["l3"], "8.5 m", "inner"], [["l4"], "8.5 m", "outer"],
    ]);
  });

  it("draws a measuring line on every leg of mixed lengths, an inner leg's nearer its leg (Ho Lee A)", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeA)} />);
    expect(container.querySelectorAll(".pd-dim__line")).toHaveLength(4);
    expect([...container.querySelectorAll('[aria-label^="Length"]')].every((d) => d.querySelectorAll(".pd-dim__ext").length === 2)).toBe(true);
  });

  it("gives each free leg its own dimension, even when two match", () => {
    const one = layout(SAMPLE_SPECS.singmar).legs[0]!;
    const g = { nodes: [], legs: [one, { ...one, id: "l2", a: { x: 70, y: 300 }, b: { x: 530, y: 300 } }] };
    expect(lengthDimensions(g).map((d) => [d.legs, d.text])).toEqual([[["l1"], "4 m"], [["l2"], "4 m"]]);
  });

  it("still dimensions a leg with no length, as \"? m\"", () => {
    const g = layout({ ...SAMPLE_SPECS.singmar, lengths: [0] });
    expect(lengthDimensions(g).map((d) => d.text)).toEqual(["? m"]);
  });
});

describe("eye dimensions (#51)", () => {
  const soft = (mm?: number) => withEyeSize(end("soft-eye"), mm);

  it("dimensions each sized soft eye from its tip to where the ferrule starts (Ho Lee B)", () => {
    // the soft eye reaches 56 in from the leg's end; its ferrule takes the 12 nearest the rope, so the eye is 44 long
    expect(eyeDimensions(layout(SAMPLE_SPECS.holeeB))).toEqual([
      { leg: "l1", which: "a", text: "500mm", from: { x: 70, y: 150 }, to: { x: 114, y: 150 } },
      { leg: "l1", which: "b", text: "500mm", from: { x: 530, y: 150 }, to: { x: 486, y: 150 } },
    ]);
  });

  it("starts at the eye's tip, inside a fitting through it", () => {
    const g = layout({ ...SAMPLE_SPECS.holeeB, bottoms: [withEyeSize({ ...end("soft-eye", "shackle", "4.75T") }, 300)] });
    expect(eyeDimensions(g)[1]).toMatchObject({ which: "b", text: "300mm", from: { x: 496, y: 150 }, to: { x: 452, y: 150 } });
  });

  it("draws no eye dimension for a soft eye with no size", () => {
    expect(eyeDimensions(layout({ ...SAMPLE_SPECS.holeeB, top: soft(), bottoms: [soft()] }))).toEqual([]);
    const { container } = render(<SlingSvg graph={layout({ ...SAMPLE_SPECS.holeeB, top: soft(), bottoms: [soft(500)] })} />);
    expect(screen.getAllByRole("group", { name: /^Eye/ })).toHaveLength(1);
    expect(container.querySelectorAll(".pd-dim__arrow")).toHaveLength(4); // the length's two, the eye's two
  });

  it("draws an eye like a length: extension lines, a line with an arrowhead at each end, and the size", () => {
    render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeB)} />);
    const eyes = screen.getAllByRole("group", { name: /^Eye/ });
    expect(eyes.map((e) => e.getAttribute("aria-label"))).toEqual(["Eye 500mm, top end", "Eye 500mm, bottom end"]);
    for (const e of eyes) {
      expect(e.querySelectorAll(".pd-dim__ext")).toHaveLength(2);
      expect(e.querySelectorAll(".pd-dim__line")).toHaveLength(1);
      expect(e.querySelectorAll(".pd-dim__arrow")).toHaveLength(2);
      expect(within(e).getByText("500mm")).toBeTruthy();
    }
  });

  it("keeps the eye sizes clear of the length, on the leg's outer side (Ho Lee B)", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeB)} />);
    const boxes = [...container.querySelectorAll(".pd-len")].map((t) => {
      const x = Number(t.getAttribute("x")), y = Number(t.getAttribute("y")) - 5.5, w = t.textContent!.length * 9 + 10;
      return { text: t.textContent, l: x - w / 2, r: x + w / 2, t: y - 9, b: y + 9 };
    });
    expect(boxes.map((b) => b.text)).toEqual(["500mm", "500mm"]);
    // above the leg (y 150), like the length, and clear of the rope
    for (const b of boxes) expect(b.b).toBeLessThan(150 - 6);
    // and clear of the length's own dimension line
    const lengthLine = Number(container.querySelector('[aria-label="Length 6 m"] .pd-dim__line')!.getAttribute("y1"));
    for (const b of boxes) expect(b.t).toBeGreaterThan(lengthLine + 2);
    // and of the length's extension lines at the eye tips (x 70 and 530)
    for (const b of boxes) expect(b.l > 70 && b.r < 530).toBe(true);
  });
});

describe("Length labels away from their leg (#96)", () => {
  it("draws the arrow of a length that has no room beside its leg", () => {
    let g = EMPTY_GRAPH;
    for (const x of [100, 300, 500]) g = addLeg(g, "wire", { x, y: 100 }, { x, y: 400 }).graph;
    g = { ...g, legs: g.legs.map((l, i) => ({ ...l, length: 2, rope: { ...l.rope, size: [16, 20, 24][i]! } })) };
    const { container } = render(<SlingSvg graph={g} labelSize={24} />);
    const placed = placeLabels(g, { size: 24 });
    expect(placed.some((p) => p.dim?.kind === "outer" && p.leaders.length), "a length with an arrow, or this tests nothing").toBe(true);
    const drawn = [...container.querySelectorAll("line")].map((l) => ["x1", "y1", "x2", "y2"].map((k) => Number(l.getAttribute(k))));
    for (const p of placed) for (const { from } of p.leaders)
      expect(drawn.some(([x, y]) => Math.hypot(x! - from.x, y! - from.y) < 1), p.lines[0]).toBe(true);
  });

  it("keeps labels where they were when a leg is dragged in Custom", () => {
    const same = layout(SAMPLE_SPECS.altechB);
    // legs of two ropes, so every label is a full one: a length on its own hardly moves anyway
    const g = { ...same, legs: same.legs.map((l, i) => (i % 2 ? { ...l, rope: { ...l.rope, size: 26 } } : l)) }, last = g.legs.at(-1)!, free = anchorPoint(g, last.b);
    const events = { down: () => {}, key: () => {}, set: () => {} };
    const at = (i: number, [dx, dy]: number[]) => <SlingSvg graph={{ ...g, legs: g.legs.map((l) => (l === last ? { ...l, b: { x: free.x + i * dx!, y: free.y + i * dy! } } : l)) }} onItemDown={() => {}} onLength={events} viewBox="0 0 600 510" />;
    const spots = (c: Element) => [...c.querySelectorAll(".pd-label")].map((t) => t.querySelector("tspan")!).map((t) => ({ x: Number(t.getAttribute("x")), y: Number(t.getAttribute("y")) }));
    const jumps = (fresh: boolean) => {
      let n = 0;
      for (const way of [[0.8, -1], [-1, 0.2], [0.3, 0.6]]) {
        const view = render(at(0, way)); let was = spots(view.container);
        expect(was.length).toBeGreaterThan(3);
        for (let i = 1; i <= 90; i += 3) {
          if (fresh) { view.unmount(); view.container.remove(); }
          const c = fresh ? render(at(i, way)) : (view.rerender(at(i, way)), view), now = spots(c.container);
          n += now.filter((p, k) => Math.hypot(p.x - was[k]!.x, p.y - was[k]!.y) > 30).length;
          was = now;
          if (fresh) c.unmount();
        }
        cleanup();
      }
      return n;
    };
    const steady = jumps(false);
    cleanup();
    expect(steady).toBeLessThan(jumps(true)); // placed afresh each time, they jump about
  }, 60_000);

  it("colours a selected masterlink's label, and no other", () => {
    const g = layout(SAMPLE_SPECS.altechB);
    const { container } = render(<SlingSvg graph={g} selected={{ type: "node", id: g.nodes[0]!.id }} />);
    expect([...container.querySelectorAll(".pd-label.is-sel")].map((t) => words(t).join(" "))).toEqual(["38mm masterlink assembly"]);
  });
});

describe("Where fittings are drawn", () => {
  it("matches the drawings: labels keep off all of a fitting, and arrows point at a part of it", () => {
    const kinds: End[] = [end("none", "hammerlock"), end("none", "link"), end("none", "eye-hook"), end("none", "clevis-hook"), end("none", "grab-hook"), { ...end("none", "hook"), variant: { name: "", shape: "swivel" } },
      end("none", "shackle"), { ...end("none", "shackle"), variant: { name: "", shape: "dee" } }];
    for (const e of kinds) {
      const { container, unmount } = render(<svg><FittingGlyph kind={e.fitting} shape={fittingShape(e)} /></svg>);
      const n = (el: Element, k: string) => Number(el.getAttribute(k)), xs: number[] = [], ys: number[] = [];
      for (const r of container.querySelectorAll("rect")) { xs.push(n(r, "x"), n(r, "x") + n(r, "width")); ys.push(n(r, "y"), n(r, "y") + n(r, "height")); }
      for (const c of container.querySelectorAll("circle")) { xs.push(n(c, "cx") - n(c, "r"), n(c, "cx") + n(c, "r")); ys.push(n(c, "cy") - n(c, "r"), n(c, "cy") + n(c, "r")); }
      for (const p of container.querySelectorAll("path")) (p.getAttribute("d")!.match(/-?[\d.]+/g) ?? []).map(Number).forEach((v, i) => (i % 2 ? ys : xs).push(v));
      const { across, aim } = fittingDrawn(e), what = `${e.fitting} ${fittingShape(e) ?? ""}`;
      expect(Math.min(...ys), what).toBeGreaterThanOrEqual(across[0] - 9); // a pin's end stands out further, by the leg's own end, which labels keep off anyway
      expect(Math.max(...ys), what).toBeLessThanOrEqual(across[1] + 0.5);
      expect(aim.along[0] >= Math.min(...xs) && aim.along[1] <= Math.max(...xs), `${what} along`).toBe(true);
      expect(aim.across[0] >= Math.min(...ys) && aim.across[1] <= Math.max(...ys), `${what} across`).toBe(true);
      expect(Math.max(...xs) - aim.along[1], `${what}: the end of the drawing`).toBeLessThan(2); // it reaches the far end
      unmount();
    }
  });
});

describe("Guided's fixed frame", () => {
  it("grows when a sling's labels don't all fit in it, so none is cut off (#96)", () => {
    const eye = withEyeSize(end("soft-eye"), 300);
    const named = (name: string) => ({ ...withEyeSize(end("soft-eye", "hook", "16"), 300), variant: { name, shape: "clevis" as const } });
    const g = layout({ ...SAMPLE_SPECS.altechA, top: eye, bottoms: ["Clevis sling", "Safety eye Bk", "Swivel hoist", "Safety clevis Bk"].map(named) });
    const { container } = render(<SlingSvg graph={g} viewBox={steadyViewBox(4)} />);
    const [x, , w] = container.querySelector("svg")!.getAttribute("viewBox")!.split(" ").map(Number) as [number, number, number, number];
    for (const t of container.querySelectorAll<SVGTextElement>("text.pd-label")) {
      const at = Number(t.querySelector("tspan")!.getAttribute("x")), wide = Math.max(...words(t).map((s) => s!.length)) * 13.5 * 0.6;
      const left = { start: at, middle: at - wide / 2, end: at - wide }[t.getAttribute("text-anchor") as "start" | "middle" | "end"];
      expect(left, words(t).join(" ")).toBeGreaterThanOrEqual(x);
      expect(left + wide, words(t).join(" ")).toBeLessThanOrEqual(x + w);
    }
  });

  it("keeps labels inside itself, and its size, when there is room", () => {
    for (const spec of [SAMPLE_SPECS.altechA, SAMPLE_SPECS.altechB, SAMPLE_SPECS.holeeA]) {
      const { container } = render(<SlingSvg graph={layout(spec)} viewBox={steadyViewBox(4)} />);
      expect(container.querySelector("svg")!.getAttribute("viewBox")).toBe(steadyViewBox(4));
      cleanup();
    }
  });
});

describe("Shackles and hooks by type (#54)", () => {
  const withBottom = (bottom: End) => layout({ ...SAMPLE_SPECS.singmar, bottoms: [bottom] });
  const typed = (fitting: "shackle" | "hook", shape: Shape, name = "X"): End => ({ ...end("thimble-eye", fitting, "", ""), variant: { name, shape, unit: "T" } });
  const drawn = (e: End) => render(<svg><FittingGlyph kind={e.fitting} shape={fittingShape(e)} /></svg>).container.innerHTML;

  it("draws bow and dee shackles, and eye, clevis, swivel and grab hooks, each differently", () => {
    const shapes: [("shackle" | "hook"), Shape][] = [["shackle", "bow"], ["shackle", "dee"], ["hook", "eye"], ["hook", "clevis"], ["hook", "swivel"], ["hook", "grab"]];
    const svgs = shapes.map(([f, s]) => drawn(typed(f, s)));
    expect(new Set(svgs).size).toBe(6);
    for (const s of svgs) expect(s).toMatch(/<path|<circle|<rect/);
  });

  it("draws SP and B/N the same: only the text says which", () => {
    expect(drawn(typed("shackle", "bow", "Bow SP"))).toBe(drawn(typed("shackle", "bow", "Bow B/N")));
  });

  it("draws an old FW's shackle and hooks as before, and a shackle or hook with no type in its part's usual shape", () => {
    expect(drawn(end("none", "shackle"))).toBe(drawn(typed("shackle", "bow")));
    expect(drawn(end("none", "eye-hook"))).toBe(drawn(typed("hook", "eye")));
    expect(drawn(end("none", "clevis-hook"))).toBe(drawn(typed("hook", "clevis")));
    expect(drawn(end("none", "grab-hook"))).toBe(drawn(typed("hook", "grab")));
    expect(drawn({ ...end("none", "hook"), variant: { name: "" } })).toBe(drawn(typed("hook", "eye")));
  });

  it("draws a sling's shackle by its type, and labels it part and type, then size and Type code", () => {
    const dee = render(<SlingSvg graph={withBottom({ ...typed("shackle", "dee", "Dee SP"), fittingSize: "4.75T", fittingCode: "Gunnebo" })} />).container;
    expect(dee.innerHTML).toContain(drawn(typed("shackle", "dee")).replace(/^<svg>|<\/svg>$/g, ""));
    const label = [...dee.querySelectorAll("text.pd-label")].find((t) => t.textContent?.startsWith("Shackle"))!;
    expect([...label.querySelectorAll("tspan")].map((t) => t.textContent)).toEqual(["Shackle Dee SP", "4.75T Gunnebo"]);
    cleanup();
    const none = render(<SlingSvg graph={withBottom({ ...end("thimble-eye", "shackle", "4.75T"), variant: { name: "" } })} />).container;
    expect(none.textContent).toContain("Shackle ?");
  });
});

describe("Cropping a read-only drawing to what is drawn (#93)", () => {
  // jsdom has no getBBox. In a browser, text measures slightly differently at each zoom, so the size can keep changing.
  const proto = SVGElement.prototype as unknown as { getBBox?: () => { x: number; y: number; width: number; height: number } };
  afterEach(() => { delete proto.getBBox; });

  it("crops again when its labels are lettered larger, so none is cut off (#96)", () => {
    let width = 300;
    proto.getBBox = () => ({ x: 0, y: 0, width, height: 200 });
    const graph = layout(SAMPLE_SPECS.altechA);
    const { container, rerender } = render(<SlingSvg graph={graph} />);
    width = 360;
    rerender(<SlingSvg graph={graph} labelSize={30} />);
    expect(container.querySelector("svg")!.getAttribute("viewBox")).toBe("-20 -16 400 232");
  });

  it("settles when the measured size flips between two values", () => {
    let n = 0;
    proto.getBBox = () => ({ x: 0, y: 0, width: n++ % 2 ? 301 : 300, height: 200 });
    render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
    // 300 x 200 with 20 spare each side and 16 above and below
    expect(screen.getByRole("img", { name: "Sling drawing" }).getAttribute("viewBox")).toBe("-20 -16 340 232");
  });

  it("crops again once the fonts have loaded, as text changes size with them", async () => {
    let width = 300, loaded!: () => void;
    proto.getBBox = () => ({ x: 0, y: 0, width, height: 200 });
    const ready = new Promise<void>((r) => { loaded = r; });
    Object.defineProperty(document, "fonts", { configurable: true, value: { status: "loading", ready } });
    try {
      render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
      width = 400;
      await act(async () => { loaded(); await ready; });
      expect(screen.getByRole("img", { name: "Sling drawing" }).getAttribute("viewBox")).toBe("-20 -16 440 232");
    } finally {
      delete (document as unknown as { fonts?: unknown }).fonts;
    }
  });

  it("crops a drawing that was hidden once it is shown, and then stops measuring", () => {
    // A sling off screen is display: none, so it measures 0 x 0; the browser reports its size when it is shown.
    let hidden = true, n = 0, watching = 0, resized = () => {};
    proto.getBBox = () => (hidden ? { x: 0, y: 0, width: 0, height: 0 } : { x: 0, y: 0, width: n++ % 2 ? 301 : 300, height: 200 });
    vi.stubGlobal("ResizeObserver", class {
      constructor(cb: () => void) { resized = cb; }
      observe() { watching++; }
      disconnect() { watching--; }
    });
    try {
      render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
      hidden = false;
      act(() => resized());
      expect(screen.getByRole("img", { name: "Sling drawing" }).getAttribute("viewBox")).toBe("-20 -16 340 232");
      expect(watching).toBe(0); // cropping resizes the drawing: still watching could loop
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("crops again when the drawing changes", () => {
    let width = 300;
    proto.getBBox = () => ({ x: 0, y: 0, width, height: 200 });
    const { rerender } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
    width = 400;
    rerender(<SlingSvg graph={layout(SAMPLE_SPECS.holeeA)} />);
    expect(screen.getByRole("img", { name: "Sling drawing" }).getAttribute("viewBox")).toBe("-20 -16 440 232");
  });
});
