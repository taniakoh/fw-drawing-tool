// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { end, layout, SAMPLE_SPECS } from "../../shared/sling";
import { lengthDimensions, SlingSvg } from "./SlingSvg";

afterEach(cleanup);

describe("Sling drawing", () => {
  it("draws a length as a dimension: two extension lines, a line with an arrowhead at each end, and the length", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.altechA)} />);
    const dims = screen.getAllByRole("group", { name: /^Length/ });
    expect(dims.map((d) => d.getAttribute("aria-label"))).toEqual(["Length 2 m, all legs"]);
    const dim = dims[0]!;
    expect(dim.querySelectorAll(".pd-dim__ext")).toHaveLength(2);
    expect(dim.querySelectorAll(".pd-dim__line")).toHaveLength(2); // either side of the break for the text
    expect(dim.querySelectorAll(".pd-dim__arrow")).toHaveLength(2);
    expect(within(dim).getByText("2 m")).toBeTruthy();
    // the shared dimension replaces the old length beside every leg
    expect(container.querySelectorAll(".pd-len")).toHaveLength(1);
  });

  it("writes an inner leg's length beside it, without dimension lines (Ho Lee A)", () => {
    render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeA)} />);
    const lengths = screen.getAllByRole("group", { name: /^Length/ });
    expect(lengths.map((d) => [d.getAttribute("aria-label"), d.querySelectorAll(".pd-dim__arrow").length])).toEqual([
      ["Length 6 m", 2], ["Length 6 m", 0], ["Length 8.5 m", 0], ["Length 8.5 m", 2],
    ]);
  });

  it("keeps every length's text clear of the others, so each reads as its own leg's (Ho Lee A)", () => {
    const { container } = render(<SlingSvg graph={layout(SAMPLE_SPECS.holeeA)} />);
    // the text's box at drawing scale: about 9 per character plus padding, 18 high, baseline 5.5 below centre
    const boxes = [...container.querySelectorAll(".pd-len")].map((t) => {
      const x = Number(t.getAttribute("x")), y = Number(t.getAttribute("y")) - 5.5, w = t.textContent!.length * 9 + 10;
      return { text: t.textContent, l: x - w / 2, r: x + w / 2, t: y - 9, b: y + 9 };
    });
    const CLEAR = 12;
    for (const [i, p] of boxes.entries())
      for (const q of boxes.slice(i + 1)) {
        const gap = Math.max(q.l - p.r, p.l - q.r, q.t - p.b, p.t - q.b);
        expect(gap, `${p.text} and ${q.text}`).toBeGreaterThanOrEqual(CLEAR);
      }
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
