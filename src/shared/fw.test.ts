import { afterEach, describe, expect, it } from "vitest";
import { copyOfFw, emptyFw, localDay, slingsInWords, type SlingDraft } from "./fw";
import { layout, SAMPLE_SPECS, type Leg, type Spec } from "./sling";

const tz = process.env.TZ;
afterEach(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });

describe("Today's date", () => {
  it("is the day on the clock here, not in UTC: 7:30am in Singapore is already that day", () => {
    process.env.TZ = "Asia/Singapore";
    const early = new Date("2026-12-29T07:30:00+08:00");
    expect(early.toISOString().slice(0, 10)).toBe("2026-12-28");
    expect(localDay(early)).toBe("2026-12-29");
    expect(localDay(new Date("2027-01-01T00:05:00+08:00"))).toBe("2027-01-01");
  });
});

describe("A duplicate", () => {
  it("leaves the D/O No. and required-by behind, is dated today, and keeps the rest", () => {
    const old = { ...emptyFw("2026-09-16"), doNo: "09/0974", customer: "Altech", requestor: "Terrence", requiredBy: "2026-09-28", requiredTime: "11:00", slings: [{ description: "Tag in red", quantity: "2 sets" }] };
    expect(copyOfFw(old, "2026-12-29")).toEqual({ ...old, date: "2026-12-29", doNo: "", requiredBy: "", requiredTime: "" });
    expect(old.doNo).toBe("09/0974");
  });
});

describe("What is on an FW, in words", () => {
  const drawn = (spec: Spec, finished = true): SlingDraft => ({ description: "", quantity: "", drawing: { source: "guided", spec, graph: layout(spec), finished } });
  it("names each sling by its legs and material, and counts them when there are several", () => {
    expect(slingsInWords([drawn(SAMPLE_SPECS.altechA)])).toBe("4-leg wire");
    expect(slingsInWords([drawn(SAMPLE_SPECS.altechA), drawn(SAMPLE_SPECS.altechB)])).toBe("2 slings: 4-leg wire, 4-leg chain");
    expect(slingsInWords([drawn(SAMPLE_SPECS.altechA, false)])).toBe("4-leg wire (in progress)");
  });
  it("names both materials when Custom mixed them, whichever leg came first", () => {
    const [wire, chain] = [layout(SAMPLE_SPECS.altechA), layout(SAMPLE_SPECS.altechB)].map((g) => g.legs[0]!) as [Leg, Leg];
    const mixed = (...legs: Leg[]): SlingDraft => ({ description: "", quantity: "", drawing: { source: "custom", spec: null, graph: { nodes: [], legs }, finished: true } });
    expect(slingsInWords([mixed(wire, chain)])).toBe("2-leg wire and chain");
    expect(slingsInWords([mixed(chain, wire, wire)])).toBe("3-leg wire and chain");
    expect(slingsInWords([mixed(chain, chain)])).toBe("2-leg chain");
  });
  it("falls back to what was typed, and says when there is nothing yet", () => {
    expect(slingsInWords([{ description: " 16mm tag line ", quantity: "" }, { description: "", quantity: "" }])).toBe("2 slings: 16mm tag line, not drawn yet");
    expect(slingsInWords(emptyFw("2026-12-30").slings)).toBe("Not drawn yet");
  });
});
