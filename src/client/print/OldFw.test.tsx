// @vitest-environment jsdom
// An FW saved before shackles and hooks had types (#54) opens, draws, prints and checks exactly as it did.
// The fixture and the snapshots were made from the code before that change, and must never be regenerated.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FwData } from "../../shared/fw";
import { advice, description, materials } from "../../shared/sling";
import { FwPrint } from "./FwPrint";
import before from "./fixtures/fw-before-variants.json";

afterEach(cleanup);
const data = before as unknown as FwData;

describe("An FW saved before types (#54)", () => {
  it("prints exactly as before", async () => {
    const sheet = render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container.querySelector(".fw-print")!;
    await expect(sheet.outerHTML).toMatchFileSnapshot("./fixtures/fw-before-variants.print.html");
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
