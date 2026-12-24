// Shortening clutches on chain legs (#56): a chain-only Add-on just below the top fitting.
import { describe, expect, it } from "vitest";
import { SEED_LISTS } from "./parts.js";
import { legAt, putClutch, ropeOnLeg } from "./custom.js";
import {
  advice, description, fixGraph, fixSpec, layout, materials, SAMPLE_SPECS, withClutch, withClutchSize, withLegs, withMaterial, withRopeSize,
  type Spec,
} from "./sling.js";

const lists = SEED_LISTS;
/** A 2-leg 13mm chain sling, quantity 2. */
function chain2(): Spec {
  const s = withRopeSize(withMaterial(withLegs({ ...SAMPLE_SPECS.singmar, lengths: [2], qty: "2", unit: "sets" }, 2), "chain"), 13, lists);
  return { ...s, head: "masterlink", headSize: "16B7" };
}
const items = (s: Spec) => materials(layout(s), s.qty).map((m) => [m.item, m.qty, ...(m.notStock ? ["not stock"] : [])]);
const clutchLines = (s: Spec) => items(s).filter(([item]) => item?.startsWith("Shortening clutch"));

describe("Adding a shortening clutch", () => {
  it("starts at the chain's size", () => {
    expect(withClutch(chain2(), "all", true, lists).clutches).toEqual([{ size: "13" }, { size: "13" }]);
  });

  it("is flagged not stock when the chain size isn't on the clutch list", () => {
    // clutches come in 8, 10, 13, 16 and 19mm
    const s = withRopeSize(chain2(), 18, lists);
    expect(withClutch(s, "all", true, lists).clutches?.[0]).toEqual({ size: "18", notStock: true });
  });

  it("goes on one leg, or comes off again", () => {
    const s = withClutch(chain2(), 0, true, lists);
    expect(s.clutches).toEqual([{ size: "13" }, null]);
    expect(withClutch(s, 0, false, lists).clutches).toEqual([null, null]);
  });

  it("takes a size picked or typed in", () => {
    const s = withClutch(chain2(), "all", true, lists);
    expect(withClutchSize(s, "all", "10", false).clutches).toEqual([{ size: "10" }, { size: "10" }]);
    expect(withClutchSize(s, 1, "11", true).clutches).toEqual([{ size: "13" }, { size: "11", notStock: true }]);
  });

  it("follows the chain size while it was the chain's", () => {
    const s = withClutch(chain2(), "all", true, lists);
    expect(withRopeSize(s, 16, lists).clutches).toEqual([{ size: "16" }, { size: "16" }]);
    const hand = withClutchSize(s, 0, "10", false);
    expect(withRopeSize(hand, 16, lists).clutches).toEqual([{ size: "10" }, { size: "16" }]);
  });

  it("isn't kept on wire rope, and new legs copy leg 1", () => {
    const s = withClutch(chain2(), "all", true, lists);
    expect(withMaterial(s, "wire").clutches).toBeUndefined();
    expect(withLegs(s, 3).clutches).toEqual([{ size: "13" }, { size: "13" }, { size: "13" }]);
    // on wire rope nothing is drawn or listed even if answers say so
    expect(layout({ ...SAMPLE_SPECS.singmar, clutches: [{ size: "13" }] }).legs[0]!.clutch).toBeUndefined();
  });
});

describe("A shortening clutch's materials and words", () => {
  it("lists one per leg, times the quantity", () => {
    expect(clutchLines(withClutch(chain2(), "all", true, lists))).toEqual([["Shortening clutch 13mm", "4"]]);
  });

  it("lists one per sling with a clutch on leg 1 only", () => {
    expect(clutchLines({ ...withClutch(chain2(), 0, true, lists), qty: "1" })).toEqual([["Shortening clutch 13mm", "1"]]);
  });

  it("marks a typed-in size not stock", () => {
    const s = withClutchSize(withClutch(chain2(), "all", true, lists), "all", "11", true);
    expect(clutchLines(s)).toEqual([["Shortening clutch 11mm", "4", "not stock"]]);
  });

  it("has no size while the chain has none, so the Check asks for it, and takes the chain's once picked (#95)", () => {
    const none = withClutch({ ...chain2(), rope: { ...chain2().rope, size: 0 } }, "all", true, lists);
    expect(none.clutches).toEqual([{ size: "" }, { size: "" }]);
    expect(withRopeSize(none, 13, lists).clutches).toEqual([{ size: "13" }, { size: "13" }]);
  });

  it("reads after the top fitting in the description", () => {
    expect(description(withClutch(chain2(), "all", true, lists)))
      .toBe("2-leg 13mm alloy chain, 16B7 masterlink, 13mm hammerlock, 13mm shortening clutch on each leg, hook ? 13mm on each leg, 2 mtr");
    expect(description(withClutch(chain2(), 0, true, lists))).toContain("13mm hammerlock, leg 1 13mm shortening clutch, ");
  });

  it("leaves old FWs' descriptions as they were", () => {
    expect(description(SAMPLE_SPECS.altechB)).toBe("4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, legs 1-2 16mm clevis grab hook (LHS), legs 3-4 16mm clevis hook Bk, 6 mtr");
  });
});

describe("A shortening clutch's Checks", () => {
  it("says when a clutch isn't the chain's size, with a Fix", () => {
    const s = withClutchSize(withClutch(chain2(), "all", true, lists), "all", "10", false);
    const a = advice(layout(s), s.qty).find((n) => n.text.includes("shortening clutch"));
    expect(a).toMatchObject({ level: "warn", about: "clutch", text: "Legs 1-2: the shortening clutch is 10mm but the chain is 13mm." });
    expect(a!.fix?.label).toBe("Make it 13mm");
    expect(fixSpec(s, a!.fix!).clutches).toEqual([{ size: "13" }, { size: "13" }]);
    expect(fixGraph(layout(s), a!.fix!).legs.map((l) => l.clutch)).toEqual([{ size: "13" }, { size: "13" }]);
  });

  it("says when a clutch has no size", () => {
    const s = withClutchSize(withClutch(chain2(), 1, true, lists), 1, "", false);
    expect(advice(layout(s), s.qty).map((n) => n.text)).toContain("Leg 2: the shortening clutch has no size.");
  });
});

describe("Shortening clutches in Custom", () => {
  const g = () => layout(chain2());
  it("drops on a chain leg at the chain's size", () => {
    const next = putClutch(g(), "l1", lists);
    expect(next.legs.map((l) => l.clutch)).toEqual([{ size: "13" }, undefined]);
  });

  it("isn't put on wire rope", () => {
    const wire = layout(SAMPLE_SPECS.singmar);
    expect(putClutch(wire, "l1", lists)).toBe(wire);
  });

  it("comes off when the leg becomes wire rope, and follows a new chain size", () => {
    const leg = putClutch(g(), "l1", lists).legs[0]!;
    expect(ropeOnLeg(leg, { ...leg.rope, size: 16 }, lists).clutch).toEqual({ size: "16" });
    expect(ropeOnLeg(leg, { material: "wire", size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" }, lists).clutch).toBeUndefined();
  });

  it("finds the leg under a point", () => {
    const graph = g();
    const l = graph.legs[0]!;
    // halfway down leg 1
    expect(legAt(graph, { x: (300 + (l.b as { x: number }).x) / 2, y: (106 + (l.b as { y: number }).y) / 2 })).toBe("l1");
    expect(legAt(graph, { x: 5, y: 5 })).toBeNull();
  });
});
