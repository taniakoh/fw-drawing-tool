import { describe, expect, it } from "vitest";
import { SAMPLES } from "./samples.js";
import { qtyText } from "./sling.js";

describe("sample FWs", () => {
  const slings = SAMPLES.flatMap((fw) => (fw.slings ?? []).map((s) => ({ doNo: fw.doNo, ...s })));

  it("give every sling a finished Guided drawing, so the demo prints drawings and materials", () => {
    expect(slings).toHaveLength(10);
    for (const s of slings) expect(s.drawing).toMatchObject({ source: "guided", finished: true });
  });

  it("write each quantity the way its drawing's answers say it", () => {
    for (const s of slings) {
      const spec = s.drawing!.spec!;
      expect(`${s.doNo}: ${s.quantity}`).toBe(`${s.doNo}: ${qtyText(spec.qty, spec.unit)}`);
    }
  });
});
