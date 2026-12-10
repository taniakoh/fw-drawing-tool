// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { attachPoint, NODE_LABEL, TERM_LABEL, TERM_LEN, type FittingKind, type TermKind } from "../../shared/sling";
import { PartSheet } from "./PartSheet";
import { legGeometry } from "./SlingSvg";

afterEach(cleanup);

const TERMS: TermKind[] = ["thimble-eye", "soft-eye", "clipped-eye", "solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "stopper"];
/** Every fitting kind, old FWs' eye, clevis and grab hooks included: their footprints never change. */
const FITTINGS: FittingKind[] = ["hammerlock", "link", "eye-hook", "clevis-hook", "grab-hook", "shackle", "hook"];
/** The fittings on the sheet: shackles and hooks by their types' shapes (#54). */
const SHEET_FITTINGS = ["Hammerlock", "Link", "Bow shackle", "Dee shackle", "Eye hook", "Clevis hook", "Swivel hook", "Grab hook"];

describe("Parts reference sheet", () => {
  it("shows every part drawn today at print size, with its source picture where there is one", () => {
    render(<PartSheet />);
    const names = [...TERMS.map((k) => TERM_LABEL[k]), ...SHEET_FITTINGS, NODE_LABEL.masterlink, NODE_LABEL.assembly, "Wire rope", "Chain", "Shortening clutch"];
    for (const n of names) expect(screen.getByRole("img", { name: `${n} at print size` })).toBeTruthy();
    expect(screen.getAllByRole("img", { name: /^Source picture/ })).toHaveLength(14);
  });

  it("hides names and source pictures, so the workshop can be asked to name each part", async () => {
    const user = userEvent.setup();
    render(<PartSheet />);
    await user.click(screen.getByLabelText("Hide names"));
    expect(screen.queryByText("Thimble eye")).toBeNull();
    expect(screen.queryAllByRole("img", { name: /^Source picture/ })).toHaveLength(0);
    expect(screen.getByRole("img", { name: "Part 1 at print size" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Part 22 at print size" })).toBeTruthy();
  });
});

describe("Part footprints", () => {
  // Redrawing a part must not move the legs or labels of FWs already drawn: these lengths and points are fixed.
  it("keep each termination's length and the masterlink attach points", () => {
    expect(TERM_LEN).toEqual({
      none: 0, plain: 0, "thimble-eye": 40, "soft-eye": 56, "clipped-eye": 62, "solid-thimble": 40, "closed-socket": 38, "open-socket": 38,
      "fused-tapered": 22, seizing: 12, stopper: 14,
    });
    const node = { id: "n", kind: "assembly" as const, size: "", code: "", x: 300, y: 70 };
    expect(attachPoint(node, 0, 4)).toEqual({ x: 283, y: 142 });
    expect(attachPoint({ ...node, kind: "masterlink" }, 0, 2)).toEqual({ x: 300, y: 106 });
  });

  it("keep each fitting's length", () => {
    const end = (fitting: FittingKind) => ({ term: "none" as const, fitting, fittingSize: "", fittingCode: "" });
    const insets = FITTINGS.map((f) => {
      const leg = { id: "l", a: { x: 0, y: 0 }, b: { x: 500, y: 0 }, endA: end("none"), endB: end(f), rope: { material: "wire" as const, size: 16, construction: "", finish: "", grade: "" }, length: 2 };
      return 500 - legGeometry({ nodes: [], legs: [leg] } as never, leg as never).bodyB.x;
    });
    expect(insets).toEqual([22, 18, 46, 46, 40, 34, 46]);
  });
});
