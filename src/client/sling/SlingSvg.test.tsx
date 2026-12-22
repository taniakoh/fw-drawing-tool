// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Shape } from "../../shared/parts";
import { CANVAS, end, endReach, fittingShape, layout, SAMPLE_SPECS, withEyeSize, type End } from "../../shared/sling";
import { eyeDimensions, lengthDimensions } from "./geometry";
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

  it("labels an inner leg's length without a dimension line (Ho Lee A)", () => {
    render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeA)} />);
    const lengths = screen.getAllByRole("group", { name: /^Length/ });
    expect(lengths.map((d) => [d.getAttribute("aria-label"), d.querySelectorAll(".pd-dim__line").length])).toEqual([
      ["Length 6 m", 1], ["Length 6 m", 0], ["Length 8.5 m", 0], ["Length 8.5 m", 1],
    ]);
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
      { legs: ["l1"], text: "4 m", kind: "dimension", from: { x: 70, y: 150 }, to: { x: 530, y: 150 } },
    ]);
  });

  it("leaves a shackle beyond the eye out of a wire leg's length", () => {
    const g = layout({ ...SAMPLE_SPECS.singmar, bottoms: [end("thimble-eye", "shackle")] });
    // the leg's end is the shackle's tip at x 530; the shackle reaches 34 in, so the eye's tip is at 496
    expect(lengthDimensions(g)[0]).toMatchObject({ from: { x: 70, y: 150 }, to: { x: 496, y: 150 } });
  });

  it("measures a chain leg with its fittings, to the tip of the hook", () => {
    const g = layout({ ...SAMPLE_SPECS.altechB, legs: 1, head: "none", bottoms: [end("none", "grab-hook", "16")], lengths: [3] });
    expect(lengthDimensions(g)).toEqual([{ legs: ["l1"], text: "3 m", kind: "dimension", from: { x: 70, y: 150 }, to: { x: 530, y: 150 } }]);
  });

  it("gives legs of one length on a masterlink one shared dimension, on the outer left leg (Altech A)", () => {
    // leg 1 runs from the assembly's left link (283, 142) to its shackle's tip (105, 360); the shackle reaches 34 in
    expect(lengthDimensions(layout(SAMPLE_SPECS.altechA))).toEqual([{
      legs: ["l1", "l2", "l3", "l4"], text: "2 m", kind: "dimension",
      from: { x: 283, y: 142 }, to: { x: expect.closeTo(126.5, 1), y: expect.closeTo(333.66, 1) },
    }]);
  });

  it("in Custom, keeps legs of one length apart, so each can be dragged on its own", () => {
    expect(lengthDimensions(layout(SAMPLE_SPECS.altechA), true).map((d) => [d.legs, d.kind])).toEqual([
      [["l1"], "dimension"], [["l2"], "label"], [["l3"], "label"], [["l4"], "dimension"],
    ]);
  });

  it("gives every leg its own length when lengths on a masterlink differ: outer legs a dimension, inner legs a label (Ho Lee A)", () => {
    // an inner leg's dimension would cross the outer leg near the masterlink, where all legs meet
    expect(lengthDimensions(layout(SAMPLE_SPECS.holeeA)).map((d) => [d.legs, d.text, d.kind])).toEqual([
      [["l1"], "6 m", "dimension"], [["l2"], "6 m", "label"], [["l3"], "8.5 m", "label"], [["l4"], "8.5 m", "dimension"],
    ]);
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
    // a sling whose labels fit keeps the steady frame
    cleanup();
    expect(render(<SlingSvg graph={layout(SAMPLE_SPECS.altechB)} viewBox={steadyViewBox(4)} />).container.querySelector("svg")!.getAttribute("viewBox")).toBe(steadyViewBox(4));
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
