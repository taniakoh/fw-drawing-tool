// Shackles and hooks with types (Variants, #54): picking a type, its Checks, and how it reads.
import { describe, expect, it } from "vitest";
import { SEED_LISTS } from "./parts.js";
import {
  advice, description, end, fittingShape, layout, materials, reflagFitting, SAMPLE_SPECS, withFitting, withMaterial, withRopeSize, withVariant,
  type End, type Spec,
} from "./sling.js";

const lists = SEED_LISTS;
const hook = (name: string, size = "", notStock = false): End => withVariant({ ...withFitting(end("none"), "hook", undefined, lists), fittingSize: size }, name, notStock, lists);
const shackle = (name: string, size = ""): End => withVariant({ ...withFitting(end("thimble-eye"), "shackle", undefined, lists), fittingSize: size }, name, false, lists);
/** A 1-leg 16mm chain sling with this on the bottom. */
const onChain = (bottom: End): Spec => ({ ...withRopeSize(withMaterial({ ...SAMPLE_SPECS.singmar, lengths: [2], qty: "1" }, "chain"), 16), bottoms: [bottom] });
/** A 1-leg wire rope sling with this on the bottom. */
const onWire = (bottom: End): Spec => ({ ...SAMPLE_SPECS.singmar, bottoms: [bottom] });
const texts = (s: Spec) => advice(layout(s), s.qty).map((a) => a.text);

describe("Picking a shackle or hook", () => {
  it("starts with no type: nothing is preselected", () => {
    expect(withFitting(end("thimble-eye"), "shackle", undefined, lists)).toMatchObject({ fitting: "shackle", fittingSize: "", variant: { name: "" } });
    // a hook on chain takes the chain's size once that is picked, but still with no type
    expect(withRopeSize(withMaterial(SAMPLE_SPECS.singmar, "chain"), 16).bottoms[0]).toMatchObject({ fitting: "hook", fittingSize: "16", variant: { name: "" } });
  });

  it("takes its type's drawing and unit from the list, so a saved FW keeps them whatever the list does later", () => {
    expect(shackle("dee b/n").variant).toEqual({ name: "Dee B/N", shape: "dee", unit: "T" });
    expect(hook("Swivel hoist hook").variant).toEqual({ name: "Swivel hoist hook", shape: "swivel", unit: "T" });
    expect(fittingShape(hook("Safety clevis Bk hook"))).toBe("clevis");
  });

  it("checks the size again against the new type's sizes, and clears a size in the other unit", () => {
    // 13mm is one of the Safety eye Bk hook's sizes, not the Clevis sling hook's (6 to 10mm)
    expect(hook("Safety eye Bk hook", "13").notStock).toBeUndefined();
    expect(withVariant(hook("Safety eye Bk hook", "13"), "Clevis sling hook", false, lists)).toMatchObject({ fittingSize: "13", notStock: true });
    // a tonnes type can't be 16mm: the size goes, to be picked from its list
    expect(withVariant(hook("Safety eye Bk hook", "16"), "Eye hoist hook", false, lists).fittingSize).toBe("");
    expect(reflagFitting({ ...shackle("Bow SP"), fittingSize: "4.75T" }, lists).notStock).toBeUndefined();
  });

  it("takes a type typed in as not stock: drawn with the part's usual shape, its size free text", () => {
    const typed = hook("Crosby S-320", "2.5 ton", true);
    expect(typed.variant).toEqual({ name: "Crosby S-320", shape: "eye", notStock: true });
    expect(typed.notStock).toBeUndefined();
    expect(withVariant(withFitting(end("none"), "shackle", undefined, lists), "Wide body", true, lists).variant?.shape).toBe("bow");
    expect(materials(layout(onChain(typed)), "1")).toContainEqual({ item: "Hook Crosby S-320 2.5 ton", qty: "1", notStock: true });
  });
});

describe("Checks on a shackle or hook", () => {
  it("say a shackle or hook has no type, with no Fix: the type is picked beside the question", () => {
    const s = onWire(shackle("", "4.75T"));
    const notes = advice(layout(s), "2");
    expect(notes.find((a) => a.text === "The shackle has no type.")).toMatchObject({ level: "warn", about: "bottom" });
    expect(notes.find((a) => a.text === "The shackle has no type.")?.fix).toBeUndefined();
    expect(texts(onChain(hook("")))).toContain("The hook has no type.");
    expect(texts(onWire(shackle("Bow SP", "4.75T"))).join()).not.toMatch(/no type/);
  });

  it("compare a hook sized in mm with the chain, and not one rated in tonnes", () => {
    const mm = advice(layout(onChain(hook("Safety eye Bk hook", "13"))), "1");
    expect(mm.find((a) => a.text === "The hook is 13mm but the chain is 16mm.")?.fix).toMatchObject({ label: "Make it 16mm", set: { fittingSize: "16" } });
    expect(texts(onChain(hook("Eye hoist hook", "2T"))).join()).not.toMatch(/but the chain/);
    // nor a hook whose type was typed in: its unit isn't known
    expect(texts(onChain(hook("Crosby S-320", "13", true))).join()).not.toMatch(/but the chain/);
  });

  it("let a hook in mm follow the chain size, but not a tonnes one", () => {
    expect(withRopeSize(onChain(hook("Safety eye Bk hook", "16")), 13, lists).bottoms[0]!.fittingSize).toBe("13");
    expect(withRopeSize(onChain(hook("Eye hoist hook", "2T")), 13, lists).bottoms[0]!.fittingSize).toBe("2T");
  });
});

describe("How a shackle or hook reads", () => {
  it("as part, type, size, Type code everywhere", () => {
    const s = onWire({ ...shackle("Bow SP", "4.75T"), fittingCode: "Gunnebo" });
    expect(description(s)).toBe("20mm (6x24 FC) galv, thimble eye both ends, shackle Bow SP 4.75T Gunnebo, 4 mtr");
    expect(materials(layout(s), "2").map((l) => l.item)).toContain("Shackle Bow SP 4.75T Gunnebo");
    const h = onChain(hook("Safety eye Bk hook", "13"));
    expect(description(h)).toContain("safety eye Bk hook 13mm");
    expect(materials(layout(h), "1").map((l) => l.item)).toContain("Safety eye Bk hook 13mm");
  });

  it("with a ? where the type is missing", () => {
    const s = onWire(shackle("", "4.75T"));
    expect(description(s)).toContain("shackle ? 4.75T");
    expect(materials(layout(s), "2").map((l) => l.item)).toContain("Shackle ? 4.75T");
  });

  it("groups legs only when their types match", () => {
    const s: Spec = { ...onChain(hook("Clevis grab hook", "16")), legs: 2, bottomsPerLeg: true, lengths: [2, 2], bottoms: [hook("Clevis grab hook", "16"), hook("Safety clevis Bk hook", "16")] };
    expect(description(s)).toContain("leg 1 clevis grab hook 16mm, leg 2 safety clevis Bk hook 16mm");
  });
});
