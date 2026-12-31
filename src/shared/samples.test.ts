import { describe, expect, it } from "vitest";
import { SAMPLES } from "./samples.js";
import { answersOf } from "./slingDraft.js";

describe("sample FWs", () => {
  const slings = SAMPLES.flatMap((fw) => (fw.slings ?? []).map((s) => ({ doNo: fw.doNo, ...s })));

  it("give every sling a finished Guided drawing, so the demo prints drawings and materials", () => {
    expect(slings).toHaveLength(10);
    for (const s of slings) expect(s.drawing).toMatchObject({ source: "guided", finished: true });
  });

  it("write each quantity the way its drawing's answers say it", () => {
    for (const s of slings) expect(answersOf(s), `${s.doNo}: ${s.quantity}`).toBe(s.drawing!.spec); // the same answers: nothing to bring in line
  });
});
