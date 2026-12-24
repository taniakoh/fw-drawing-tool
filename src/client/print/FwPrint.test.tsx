// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { emptyFw, type FwData, type SlingDraft } from "../../shared/fw";
import { description, end, layout, materials, SAMPLE_SPECS, type Spec } from "../../shared/sling";
import { SlingStrip } from "../App";
import { FwPrint } from "./FwPrint";

afterEach(cleanup);

const drawn = (spec: Spec, quantity: string): SlingDraft =>
  ({ description: description(spec), quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
const fwWith = (slings: SlingDraft[]): FwData => ({ ...emptyFw("2026-09-25"), doNo: "09/1561", customer: "Altech", requestor: "Terrence", slings });
const printed = (data: FwData) => render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container.querySelector(".fw-print")!;
const parts = (sheet: Element) => [...sheet.querySelectorAll(".fw-print__sling")];

describe("Printed FW", () => {
  it("names every leg's rope on a 4-sling FW when Custom has changed two of them (#96)", () => {
    const sling = drawn(SAMPLE_SPECS.altechA, "1 set"), g = sling.drawing!.graph;
    const custom: SlingDraft = { ...sling, drawing: { source: "custom", finished: true, graph: { ...g, legs: g.legs.map((l, i) => ({ ...l, rope: { ...l.rope, size: [16, 13, 20, 16][i]! } })) } } as SlingDraft["drawing"] };
    const sheet = printed(fwWith([custom, sling, sling, sling]));
    const first = [...parts(sheet)[0]!.querySelectorAll(".pd-label")].map((t) => t.querySelector("tspan")!.textContent);
    expect(first.filter((t) => t!.includes("mtr")).sort()).toEqual(["13mm × 2 mtr", "16mm × 2 mtr", "16mm × 2 mtr", "20mm × 2 mtr"]);
  });

  it("prints a chain leg's length over the chain only, without its hammerlock and hook (#98)", () => {
    const spec: Spec = { ...SAMPLE_SPECS.altechB, legs: 1, head: "none", top: end("none", "hammerlock", "10"), bottoms: [end("none", "hook", "10")], lengths: [2.4] };
    const sheet = printed(fwWith([drawn(spec, "1 length")]));
    // the leg is drawn from x 70 to 530; the hammerlock takes the first 22 and the hook the last 46
    expect([...sheet.querySelectorAll(".pd-dim__ext")].map((e) => Number(e.getAttribute("x1")))).toEqual([92, 484]);
    expect(sheet.textContent).toContain("chain only, without fittings");
  });

  it("gives one sling the whole drawing box, with its drawing, description, quantity, materials and cut-length blank", () => {
    const sheet = printed(fwWith([drawn(SAMPLE_SPECS.singmar, "2 lengths")]));
    expect(sheet.querySelector(".fw-print__body--whole")).not.toBeNull();
    const [a] = parts(sheet);
    expect(a!.querySelector("svg")).not.toBeNull();
    expect(a!.textContent).toContain(description(SAMPLE_SPECS.singmar));
    expect(a!.textContent).toContain("Qty: 2 lengths");
    expect(a!.querySelector("svg")!.closest(".fw-print__val")).toBeNull();
    expect(a!.textContent).toContain("Ferrule 20mm aluminium");
    expect(a!.textContent).toContain("Cut length:");
  });

  it("prints Ho Lee B's 500mm soft eyes: an eye dimension at each end, and the size in its text and materials (#51)", () => {
    const [b] = parts(printed(fwWith([drawn(SAMPLE_SPECS.holeeB, "4 lengths")])));
    const eyes = [...b!.querySelectorAll('svg [aria-label^="Eye 500mm"]')];
    expect(eyes.map((e) => e.getAttribute("aria-label"))).toEqual(["Eye 500mm, top end", "Eye 500mm, bottom end"]);
    expect(b!.querySelector(".fw-print__desc")!.textContent).toContain("500mm soft eye both ends");
    expect(b!.querySelector(".fw-print__materials")!.textContent).toContain("500mm soft eye both ends");
  });

  it("settles on a crop when a drawing's measured size flips between two values (#93)", () => {
    const proto = SVGElement.prototype as unknown as { getBBox?: () => { x: number; y: number; width: number; height: number } };
    let n = 0;
    proto.getBBox = () => ({ x: 0, y: 0, width: n++ % 2 ? 301 : 300, height: 200 });
    try {
      const sheet = printed(fwWith([drawn(SAMPLE_SPECS.altechA, "2 sets")]));
      expect(sheet.querySelector("svg")!.getAttribute("viewBox")).toBe("-20 -16 340 232");
    } finally {
      delete proto.getBBox;
    }
  });

  it("prints a separate arrowed label for each part, lettered largest with three or four slings (#96)", () => {
    const labels = (sheet: Element) => [...parts(sheet)[0]!.querySelectorAll<SVGTextElement>("svg .pd-label")];
    const one = labels(printed(fwWith([drawn(SAMPLE_SPECS.altechB, "1 set")])));
    expect(one.map((t) => [...t.querySelectorAll("tspan")].map((l) => l.textContent).join(" "))).toEqual([
      "38mm masterlink assembly", "16mm hammerlock + 3 link", "16mm grab hook (LHS)", "16mm clevis hook Bk", "16mm × 6 mtr alloy chain",
    ]);
    cleanup();
    const four = labels(printed(fwWith(Array.from({ length: 4 }, () => drawn(SAMPLE_SPECS.altechB, "1 set")))));
    expect(parseFloat(four[0]!.style.fontSize)).toBeGreaterThan(parseFloat(one[0]!.style.fontSize));
  });

  it("splits into halves for two slings and quarters for three or four", () => {
    expect(printed(fwWith([drawn(SAMPLE_SPECS.holeeA, "1 set"), drawn(SAMPLE_SPECS.holeeB, "4 lengths")])).querySelector(".fw-print__body--halves")).not.toBeNull();
    cleanup();
    const three = printed(fwWith([drawn(SAMPLE_SPECS.altechA, "2 sets"), drawn(SAMPLE_SPECS.altechB, "1 set"), drawn(SAMPLE_SPECS.sms, "1 length")]));
    expect(three.querySelector(".fw-print__body--quarters")).not.toBeNull();
    cleanup();
    const four = printed(fwWith([drawn(SAMPLE_SPECS.altechA, "2 sets"), drawn(SAMPLE_SPECS.altechB, "1 set"), drawn(SAMPLE_SPECS.sms, "1 length"), drawn(SAMPLE_SPECS.singmar, "2 lengths")]));
    expect(four.querySelector(".fw-print__body--quarters")).not.toBeNull();
    expect(parts(four)).toHaveLength(4);
    for (const p of parts(four)) expect(p.textContent).toContain("Cut length:");
  });

  it("keeps the paper form's fields and carries the FW and version", () => {
    const data = { ...fwWith([{ description: "20mm galv, 4 mtr", quantity: "2 lengths" }]), ticks: { momTest: true, inHouseTest: false, supplierItems: true, tagOnly: false } };
    const sheet = printed(data);
    for (const text of ["C & C International Trading Pte Ltd", "Internal Fabrication Worksheet", "Form: 2026/10", "D/O No: 09/1561", "Customer: Altech",
      "Tick relevant box(s)", "*Must see signature before start work, 必须看到有经理的签名才可以始工.", "FW-4 · version 3", "20mm galv, 4 mtr"]) {
      expect(sheet.textContent).toContain(text);
    }
    // a sling with no drawing still prints its description and blank, with no materials table
    expect(sheet.querySelector(".fw-print__materials")).toBeNull();
    const ticks = [...sheet.querySelectorAll(".fw-print__ticks > div")].map((d) => d.textContent);
    expect(ticks).toEqual(["MOM Test✓", "In-House Test", "Supplier Item(s)✓", "Tag Only"]);
  });

  it("has five sign-off boxes, with only the Requestor filled in, and no QC column beside the drawing (#94)", () => {
    const sheet = printed(fwWith([drawn(SAMPLE_SPECS.singmar, "2 lengths")]));
    const boxes = [...sheet.querySelectorAll(".fw-print__foot > div")].map((d) => d.textContent!.trim());
    expect(boxes).toEqual(["Requestor: Terrence", "Approving Manager*:", "Received & Passed Out By*:", "Rigger:", "QC:"]);
    expect(sheet.textContent).not.toContain("Item/ Size");
    expect(sheet.textContent).not.toContain("Quantity / Others");
  });

  it("prints Date and Required by, with its time in am or pm", () => {
    const head = (requiredTime: string) => {
      const sheet = printed({ ...fwWith([drawn(SAMPLE_SPECS.singmar, "2 lengths")]), requiredBy: "2026-09-28", requiredTime });
      const boxes = [...sheet.querySelectorAll(".fw-print__head > div")].map((d) => d.textContent!.trim());
      cleanup();
      return boxes;
    };
    expect(head("")).toEqual(["Date: 25/09/2026", "D/O No: 09/1561", "Customer: Altech", "Required by: 28/09/2026"]);
    const times = { "00:05": "12:05 am", "11:00": "11:00 am", "11:59": "11:59 am", "12:00": "12:00 pm", "14:30": "2:30 pm" };
    for (const [time, shown] of Object.entries(times)) expect(head(time)[3]).toBe(`Required by: 28/09/2026 ${shown}`);
  });

  it("prints a long requestor name in full, in the smaller type that fits its box", () => {
    const requestor = "Muhammad Terrence Abdullah bin Rahman Krishnan (Sales Department)";
    const box = (name: string) => printed({ ...fwWith([]), requestor: name }).querySelector(".fw-print__foot > div")!;
    expect(box(requestor).textContent).toBe(`Requestor: ${requestor}`);
    expect(box(requestor).querySelector(".fw-print__long")).not.toBeNull();
    cleanup();
    expect(box("Terrence").querySelector(".fw-print__long")).toBeNull();
    cleanup();
    expect(box("Terrence Lim Boon Hu").querySelector(".fw-print__long")).toBeNull(); // 20 characters
    cleanup();
    expect(box("Terrence Lim Boon Hua").querySelector(".fw-print__long")).not.toBeNull(); // 21
  });

  it("prints the same materials lines as the screen, for Guided and Custom drawings", () => {
    const custom: SlingDraft = { description: "", quantity: "1 set", drawing: { source: "custom", spec: SAMPLE_SPECS.holeeA, graph: layout(SAMPLE_SPECS.holeeA), finished: true } };
    const sheet = printed(fwWith([drawn(SAMPLE_SPECS.altechA, "2 sets"), custom]));
    const rows = (p: Element) => [...p.querySelectorAll(".fw-print__materials tr")].map((r) => r.firstElementChild!.firstChild!.textContent + "|" + r.lastElementChild!.textContent);
    const [a, b] = parts(sheet);
    expect(rows(a!)).toEqual(materials(layout(SAMPLE_SPECS.altechA), "2 sets").map((l) => `${l.item}|${l.qty}`));
    expect(b!.querySelector("svg")).not.toBeNull();
    expect(rows(b!).length).toBeGreaterThan(0);
  });

  it("prints no drawing or materials for a Guided drawing that isn't finished, since it still holds default answers", () => {
    const half: SlingDraft = { description: "Half done", quantity: "", drawing: { source: "guided", spec: SAMPLE_SPECS.singmar, graph: layout(SAMPLE_SPECS.singmar), finished: false } };
    const [a] = parts(printed(fwWith([half])));
    expect(a!.querySelector("svg")).toBeNull();
    expect(a!.querySelector(".fw-print__materials")).toBeNull();
    expect(a!.textContent).toContain("Half done");
    expect(a!.textContent).toContain("Cut length:");
  });

  it("never prints screen-only things: no buttons, inputs or rule notes", () => {
    const sheet = printed(fwWith([drawn({ ...SAMPLE_SPECS.altechB, top: { ...SAMPLE_SPECS.altechB.top, fitting: "none" } }, "1 set")]));
    expect(sheet.querySelectorAll("button, input, textarea, select")).toHaveLength(0);
    expect(sheet.querySelector(".rule-notes, .ui-note")).toBeNull();
  });

  it("prints a shackle with no type as Shackle ?, in its drawing and materials, and doesn't stop printing (#54)", () => {
    const shackle = { ...SAMPLE_SPECS.singmar.bottoms[0]!, fitting: "shackle" as const, fittingSize: "4.75T", variant: { name: "" } };
    const spec = { ...SAMPLE_SPECS.singmar, bottoms: [shackle] };
    const [a] = parts(printed(fwWith([drawn(spec, "2 lengths")])));
    expect(a!.querySelector(".fw-print__desc")!.textContent).toContain("shackle ? 4.75T");
    expect(a!.querySelector(".fw-print__materials")!.textContent).toContain("Shackle ? 4.75T");
    expect(a!.querySelector("svg")!.textContent).toContain("Shackle ?");
  });
});

describe("Sling limit", () => {
  it("offers Add sling up to three, and no more at four", async () => {
    const user = userEvent.setup();
    const blank = { description: "", quantity: "" };
    let added = 0;
    const { rerender } = render(<SlingStrip slings={[blank, blank, blank]} current={0} onSelect={() => {}} onAdd={() => added++} onRemove={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Add sling" }));
    expect(added).toBe(1);
    rerender(<SlingStrip slings={[blank, blank, blank, blank]} current={0} onSelect={() => {}} onAdd={() => added++} onRemove={() => {}} />);
    expect(screen.queryByRole("button", { name: "Add sling" })).toBeNull();
  });
});
