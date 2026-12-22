// @vitest-environment jsdom
// An FW saved before shackles and hooks had types (#54) opens, draws, prints and checks exactly as it did, but for the
// drawing's labels and length dimensions: every FW, old ones too, prints those the way C&C asked for later (#96).
// The fixture and the snapshots were made from the code before that change. Never regenerate them to make a failing test
// pass; they change only when C&C ask for a change on old FWs too. The last was #98: a chain's length is "chain only,
// without fittings" on the materials list.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FwData } from "../../shared/fw";
import { advice, description, materials } from "../../shared/sling";
import { FwPrint } from "./FwPrint";
import before from "./fixtures/fw-before-variants.json";
import printedBefore from "./fixtures/fw-before-variants.print.html?raw";

afterEach(cleanup);
const data = before as unknown as FwData;
/** A printed sheet's HTML without the words, arrows and dimensions on its drawings. */
const unlabelled = (sheet: Element) => {
  const s = sheet.cloneNode(true) as Element;
  s.querySelectorAll("svg text, svg .pd-dim").forEach((e) => e.remove());
  return s.outerHTML;
};

describe("An FW saved before types (#54)", () => {
  it("prints exactly as before, but for the drawing's labels and lengths", () => {
    const sheet = render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container.querySelector(".fw-print")!;
    const then = document.createElement("div");
    then.innerHTML = printedBefore;
    expect(unlabelled(sheet)).toBe(unlabelled(then.querySelector(".fw-print")!));
    // the parts are compared, not only the form round them
    expect(unlabelled(sheet)).toMatch(/<svg.*<path/);
  });

  it("describes, lists and checks each sling exactly as before, with no Check for a missing type", async () => {
    const out = data.slings.map((s) => ({
      description: s.drawing?.spec ? description(s.drawing.spec) : null,
      materials: s.drawing ? materials(s.drawing.graph, s.quantity) : null,
      notes: s.drawing ? advice(s.drawing.graph, s.quantity) : null,
    }));
    expect(JSON.stringify(out)).not.toMatch(/has no type/);
    await expect(JSON.stringify(out, null, 1)).toMatchFileSnapshot("./fixtures/fw-before-variants.text.json");
  });
});
