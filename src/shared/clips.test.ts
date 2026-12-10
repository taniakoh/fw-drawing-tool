// Clipped eyes (#55): a thimble eye held with wire rope clips instead of a ferrule.
import { describe, expect, it } from "vitest";
import { SEED_LISTS } from "./parts.js";
import { putTerm, ropeOnLeg } from "./custom.js";
import {
  advice, description, end, layout, materials, SAMPLE_SPECS, withClipCount, withClipSize, withClipType, withFinish, withRope, withRopeSize, withTerm,
  type Spec,
} from "./sling.js";

const lists = SEED_LISTS;
/** A 1-leg wire rope sling, 16mm galv unless told otherwise, with a clipped eye at both ends. */
function clipped(finish = "galv", size = 16): Spec {
  const s = { ...SAMPLE_SPECS.singmar, rope: { ...SAMPLE_SPECS.singmar.rope, size, finish } };
  return { ...s, top: withTerm(s.top, "clipped-eye", s.rope, lists), bottoms: [withTerm(s.bottoms[0]!, "clipped-eye", s.rope, lists)] };
}
const items = (s: Spec) => materials(layout(s), s.qty).map((m) => [m.item, m.qty, ...(m.notStock ? ["not stock"] : [])]);

describe("Picking a clipped eye", () => {
  it("takes 3 clips of the rope's finish and size", () => {
    expect(clipped().top.clips).toEqual({ count: 3, type: "GALVD", size: "16" });
    // S/S 304 rope gets S/S 304 clips; ungalv shares galv's
    expect(clipped("S/S 304").top.clips).toEqual({ count: 3, type: "S/S 304", size: "16" });
    expect(clipped("ungalv").top.clips?.type).toBe("GALVD");
  });

  it("flags a clip size its type doesn't come in as not stock", () => {
    // GALVD clips stop at 24mm
    expect(clipped("galv", 26).top.clips).toEqual({ count: 3, type: "GALVD", size: "26", notStock: true });
  });

  it("drops the clips when the end becomes something else, and keeps a thimble eye's", () => {
    const e = withTerm(clipped().top, "thimble-eye");
    expect(e.term).toBe("thimble-eye");
    expect(e.clips).toBeUndefined();
  });
});

describe("Changing the clips", () => {
  it("takes a whole count of at least 1", () => {
    const e = clipped().top;
    expect(withClipCount(e, 4).clips?.count).toBe(4);
    expect(withClipCount(e, 2.6).clips?.count).toBe(3);
    expect(withClipCount(e, 0).clips?.count).toBe(1);
  });

  it("takes another type from the list, or one typed in (not stock)", () => {
    const e = clipped().top;
    expect(withClipType(e, "drop forged", false, lists).clips).toEqual({ count: 3, type: "Drop forged", size: "16", notStock: true });
    expect(withClipType(clipped("galv", 20).top, "Drop forged", false, lists).clips).toEqual({ count: 3, type: "Drop forged", size: "20" });
    expect(withClipType(e, "Crosby", true, lists).clips).toEqual({ count: 3, type: "Crosby", size: "16", typeNotStock: true });
  });

  it("takes a size picked or typed in", () => {
    expect(withClipSize(clipped().top, "12", false).clips).toEqual({ count: 3, type: "GALVD", size: "12" });
    expect(withClipSize(clipped().top, "17", true).clips).toEqual({ count: 3, type: "GALVD", size: "17", notStock: true });
  });
});

describe("Clips follow the rope", () => {
  it("to a new size, unless the size was changed by hand", () => {
    expect(withRopeSize(clipped(), 20, lists).top.clips?.size).toBe("20");
    const s = clipped();
    const hand = { ...s, top: withClipSize(s.top, "12", false) };
    expect(withRopeSize(hand, 20, lists).top.clips?.size).toBe("12");
  });

  it("to a new finish: GALVD and S/S 304 swap, drop forged stays", () => {
    const s = clipped();
    expect(withRope(s, withFinish(s.rope, "S/S 304", false, lists), lists).top.clips?.type).toBe("S/S 304");
    const forged = { ...s, top: withClipType(s.top, "Drop forged", false, lists) };
    expect(withRope(forged, withFinish(s.rope, "S/S 304", false, lists), lists).top.clips?.type).toBe("Drop forged");
  });

  it("in Custom too", () => {
    const g = putTerm(layout(SAMPLE_SPECS.singmar), "l1", "a", "clipped-eye", lists);
    expect(g.legs[0]!.endA.clips).toEqual({ count: 3, type: "GALVD", size: "20" });
    const leg = ropeOnLeg(g.legs[0]!, { ...g.legs[0]!.rope, finish: "S/S 304" }, lists);
    // S/S 304 clips skip 20mm (they come in 19 and 22)
    expect(leg.endA.clips).toEqual({ count: 3, type: "S/S 304", size: "20", notStock: true });
  });
});

describe("A clipped eye's materials", () => {
  it("lists the clips and a thimble per eye, and no ferrule", () => {
    expect(items(clipped())).toEqual([
      ["Wire rope, 16mm thick (6x24 FC galv)", "8 m total"],
      ["Thimble 16mm (JIS)", "4"],
      ["Wire rope clip GALVD 16mm", "12"],
    ]);
  });

  it("counts 6 clips and 2 thimbles a sling, times the quantity", () => {
    const one = { ...clipped(), qty: "1" };
    expect(items(one).slice(1)).toEqual([["Thimble 16mm (JIS)", "2"], ["Wire rope clip GALVD 16mm", "6"]]);
  });

  it("follows the clip count", () => {
    const s = { ...clipped(), qty: "1" };
    const more = { ...s, top: withClipCount(s.top, 4) };
    expect(items(more).slice(1)).toEqual([["Thimble 16mm (JIS)", "2"], ["Wire rope clip GALVD 16mm", "7"]]);
  });

  it("marks clips not on the list as not stock", () => {
    const s = { ...clipped(), qty: "1" };
    expect(items({ ...s, top: withClipType(s.top, "Crosby", true, lists) })).toContainEqual(["Wire rope clip Crosby 16mm", "3", "not stock"]);
  });
});

describe("A clipped eye's notes and words", () => {
  it("notes the default count, and adds no ferrules", () => {
    const notes = advice(layout(clipped()), "1").map((a) => [a.level, a.text]);
    expect(notes).toContainEqual(["info", "3 clips per eye (the default) until C&C give a rule by rope size."]);
    expect(notes.some(([, t]) => t?.includes("ferrule"))).toBe(false);
  });

  it("says when the clips have no type or size", () => {
    const s = clipped();
    const bare = { ...s, top: withClipSize(withClipType(s.top, "", false, lists), "", false) };
    const texts = advice(layout(bare), "1").map((a) => a.text);
    expect(texts).toContain("The clipped eye's clips have no type.");
    expect(texts).toContain("The clipped eye's clips have no size.");
  });

  it("reads as a clipped eye in the description", () => {
    expect(description(clipped())).toBe("16mm (6x24 FC) galv, clipped eye both ends, 4 mtr");
  });

  it("leaves other ends alone", () => {
    expect(withTerm(end("thimble-eye"), "soft-eye", clipped().rope, lists).clips).toBeUndefined();
  });
});
