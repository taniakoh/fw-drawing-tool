// @vitest-environment jsdom
// An FW saved before shackles and hooks had types (#54) opens, draws, prints and checks exactly as it did, but for:
// - the drawing's labels and length dimensions, which every FW prints the way C&C asked for later (#96);
// - what a chain's length measures: the chain only, on the drawing and the materials list (#98). Changing FWs saved
//   earlier too is our choice, to be confirmed with C&C.
// - the form around the slings: an old FW reprints on the current form (#94), so only its slings are compared here.
//   FwPrint.test.tsx covers the form.
// The fixture and the snapshots were made from the code before #54, then edited for #98. Never regenerate them just to
// make a failing test pass: change them only for a decision that covers old FWs, and list it here.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FwData } from "../../shared/fw";
import { advice, description, materials } from "../../shared/sling";
import { FwPrint } from "./FwPrint";
import before from "./fixtures/fw-before-variants.json";
import printedBefore from "./fixtures/fw-before-variants.print.html?raw";

afterEach(cleanup);
const data = before as unknown as FwData;
/** The HTML of a printed sheet, or part of one, without the words, arrows and dimensions on its drawings. */
const unlabelled = (sheet: Element) => {
  const s = sheet.cloneNode(true) as Element;
  s.querySelectorAll("svg text, svg .pd-dim").forEach((e) => e.remove());
  return s.outerHTML;
};

describe("An FW saved before types (#54)", () => {
  it("prints its slings exactly as before, but for the drawing's labels and lengths", () => {
    const slings = (root: ParentNode) => unlabelled(root.querySelector(".fw-print__slings")!);
    const then = document.createElement("div");
    then.innerHTML = printedBefore;
    const now = slings(render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container);
    expect(now).toBe(slings(then));
    // the parts are compared, not only the words round them
    expect(now).toMatch(/<svg.*<path/);
  });

  it("draws its chain lengths over the chain only (#98)", () => {
    const sheet = render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container.querySelector(".fw-print")!;
    const then = document.createElement("div");
    then.innerHTML = printedBefore;
    const ends = (el: Element) => [...el.querySelectorAll(".pd-dim__ext")].map((e) => [Number(e.getAttribute("x1")), Number(e.getAttribute("y1"))]);
    expect(ends(sheet)).toEqual(ends(then));
  });

  it("describes, lists and checks each sling as before, but for what a chain's length measures (#98), with no Check for a missing type", async () => {
    const out = data.slings.map((s) => ({
      description: s.drawing?.spec ? description(s.drawing.spec) : null,
      materials: s.drawing ? materials(s.drawing.graph, s.quantity) : null,
      notes: s.drawing ? advice(s.drawing.graph, s.quantity) : null,
    }));
    expect(JSON.stringify(out)).not.toMatch(/has no type/);
    await expect(JSON.stringify(out, null, 1)).toMatchFileSnapshot("./fixtures/fw-before-variants.text.json");
  });
});
