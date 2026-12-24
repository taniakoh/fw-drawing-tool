// Clipped eyes (#55): a thimble eye held with wire rope clips instead of a ferrule.
import { describe, expect, it } from "vitest";
import { SEED_LISTS } from "./parts.js";
import { putTerm, ropeOnLeg } from "./custom.js";
import {
  advice, clipsPerEye, description, end, fixSpec, layout, materials, SAMPLE_SPECS, withClipCount, withClipSize, withClipType, withFinish, withRope, withRopeSize, withTerm,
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
    // S/S 304 rope gets S/S 304 clips; ungalv and PVC Coated share galv's
    expect(clipped("S/S 304").top.clips).toEqual({ count: 3, type: "S/S 304", size: "16" });
    expect(clipped("ungalv").top.clips?.type).toBe("GALVD");
    expect(clipped("PVC Coated").top.clips?.type).toBe("GALVD");
  });

  it("flags a clip size its type doesn't come in as not stock", () => {
    // GALVD clips stop at 24mm
    expect(clipped("galv", 26).top.clips).toEqual({ count: 5, type: "GALVD", size: "26", notStock: true });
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
    expect(withClipType(clipped("galv", 20).top, "Drop forged", false, lists).clips).toEqual({ count: 4, type: "Drop forged", size: "20" });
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
    expect(g.legs[0]!.endA.clips).toEqual({ count: 4, type: "GALVD", size: "20" });
    const leg = ropeOnLeg(g.legs[0]!, { ...g.legs[0]!.rope, finish: "S/S 304" }, lists);
    // S/S 304 clips skip 20mm (they come in 19 and 22)
    expect(leg.endA.clips).toEqual({ count: 4, type: "S/S 304", size: "20", notStock: true });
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
  it("adds no ferrules", () => {
    const notes = advice(layout(clipped()), "1").map((a) => [a.level, a.text]);
    expect(notes.some(([, t]) => /ferrules? added/.test(t ?? ""))).toBe(false);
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

describe("Clips per eye by rope size (#61)", () => {
  it("follows the table: the higher of Crosby G-450 and Green Pin", () => {
    expect([6, 7, 8, 10, 12, 16, 18, 20, 22, 24, 26, 28, 32, 36, 38, 40].map(clipsPerEye)).toEqual(
      [2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 6, 7, 7, 8, 8],
    );
    // above 40mm, Crosby's rows
    expect([44, 52, 56, 64, 72, 90].map(clipsPerEye)).toEqual([8, 8, 8, 9, 10, 12]);
  });

  it("takes the higher row for a size between rows", () => {
    expect([17, 23, 27, 31, 37].map(clipsPerEye)).toEqual([4, 5, 6, 7, 8]);
  });

  it("gives a new clipped eye the table count", () => {
    expect(clipped("galv", 10).top.clips?.count).toBe(3);
    expect(clipped("galv", 6).top.clips?.count).toBe(2);
    expect(clipped("galv", 20).top.clips?.count).toBe(4);
  });

  it("lists 16 clips on a 2-leg 20mm sling with clipped eyes both ends", () => {
    const one = clipped("galv", 20);
    const s: Spec = { ...one, legs: 2, head: "masterlink", headSize: "20B7", bottoms: [one.bottoms[0]!, one.bottoms[0]!], lengths: [4, 4], qty: "1" };
    expect(items(s)).toContainEqual(["Wire rope clip GALVD 20mm", "16"]);
  });

  it("moves an untouched count with the rope size, and keeps a typed one", () => {
    expect(withRopeSize(clipped("galv", 12), 24, lists).top.clips?.count).toBe(5);
    const s = clipped("galv", 12);
    const typed = { ...s, top: withClipCount(s.top, 6) };
    expect(withRopeSize(typed, 24, lists).top.clips?.count).toBe(6);
  });

  it("moves the count in Custom too", () => {
    const g = putTerm(layout(clipped("galv", 12)), "l1", "a", "thimble-eye", lists);
    const leg = ropeOnLeg(putTerm(g, "l1", "a", "clipped-eye", lists).legs[0]!, { ...g.legs[0]!.rope, size: 28 }, lists);
    expect(leg.endA.clips?.count).toBe(6);
  });

  it("checks a count below the table, naming the source, and fixes it", () => {
    const s = clipped("galv", 20);
    const few = { ...s, top: withClipCount(s.top, 3) };
    const check = advice(layout(few), "1").find((a) => a.text.includes("needs at least"));
    expect(check?.level).toBe("warn");
    expect(check?.text).toBe("A 20mm clipped eye needs at least 4 clips (Crosby G-450).");
    expect(check?.fix?.label).toBe("Make it 4 clips");
    const fixed = fixSpec(few, check!.fix!);
    expect(fixed.top.clips?.count).toBe(4);
    expect(advice(layout(fixed), "1").some((a) => a.text.includes("needs at least"))).toBe(false);
    // after the Fix the count follows the rope again
    expect(withRopeSize(fixed, 24, lists).top.clips?.count).toBe(5);
  });

  it("names Green Pin where its count is the higher one", () => {
    const s = clipped("galv", 10);
    const few = { ...s, bottoms: [withClipCount(s.bottoms[0]!, 2)] };
    expect(advice(layout(few), "1").map((a) => a.text)).toContain("A 10mm clipped eye needs at least 3 clips (Green Pin).");
  });

  it("doesn't check a count at or above the table", () => {
    const s = clipped("galv", 20);
    const more = { ...s, top: withClipCount(s.top, 6) };
    expect(advice(layout(more), "1").some((a) => a.text.includes("needs at least"))).toBe(false);
  });

  it("notes the turn back for the size, and no longer the 3-clip default", () => {
    const texts = advice(layout(clipped("galv", 20)), "1").map((a) => a.text);
    expect(texts).toContain("20mm clipped eye: turn back about 460mm of rope for 4 clips (Crosby G-450).");
    expect(texts.some((t) => t.includes("the default"))).toBe(false);
  });

  it("turns back more rope for more clips, in proportion", () => {
    const s = clipped("galv", 20);
    const more = { ...s, top: withClipCount(s.top, 6), bottoms: [withClipCount(s.bottoms[0]!, 6)] };
    expect(advice(layout(more), "1").map((a) => a.text)).toContain("20mm clipped eye: turn back about 690mm of rope for 6 clips (Crosby G-450).");
  });

  it("keeps an old FW's saved count", () => {
    const s = clipped("galv", 20);
    const old = { ...s, top: { ...s.top, clips: { count: 3, type: "GALVD", size: "20" } } };
    expect(layout(old).legs[0]!.endA.clips?.count).toBe(3);
  });
});

describe("A Check on every clipped eye (#62)", () => {
  const CHECK = "not a standard lifting sling termination (EN 13414-1 covers ferrule-secured and spliced eyes only). Use only with the technical manager's OK for this job.";
  const checks = (s: Spec) => advice(layout(s), "1").filter((a) => a.text.includes("not a standard lifting sling"));

  it("warns on a sling with a clipped eye, beside the end it's on", () => {
    const [c, ...more] = checks(clipped());
    expect(more).toEqual([]);
    expect(c?.level).toBe("warn");
    expect(c?.text).toBe(`Clipped eye: ${CHECK}`);
    expect(c?.about).toBe("topEnd");
    expect(c?.fix).toBeUndefined();
  });

  it("sits beside the bottom end when only a bottom end is clipped", () => {
    const s = clipped();
    expect(checks({ ...s, top: withTerm(s.top, "thimble-eye") })[0]?.about).toBe("bottomEnd");
  });

  it("says nothing on a sling with no clipped eye", () => {
    expect(checks(SAMPLE_SPECS.singmar)).toEqual([]);
  });

  it("names the legs once on a 4-leg sling with clipped eyes on legs 1 and 3", () => {
    const s = SAMPLE_SPECS.singmar;
    const bottoms = [0, 1, 2, 3].map((i) => (i % 2 === 0 ? withTerm(s.bottoms[0]!, "clipped-eye", s.rope, lists) : s.bottoms[0]!));
    const four: Spec = { ...s, legs: 4, head: "assembly", headSize: "25B", bottoms, lengths: [4, 4, 4, 4], lengthsPerLeg: false };
    const found = checks(four);
    expect(found.map((a) => a.text)).toEqual([`Legs 1 and 3 have a clipped eye: ${CHECK}`]);
  });

  it("names the legs in Custom too, and doesn't block saving", () => {
    const g = putTerm(layout(SAMPLE_SPECS.singmar), "l1", "b", "clipped-eye", lists);
    expect(advice(g, "1").filter((a) => a.text.includes("not a standard lifting sling")).map((a) => a.text)).toEqual([`Clipped eye: ${CHECK}`]);
  });
});
