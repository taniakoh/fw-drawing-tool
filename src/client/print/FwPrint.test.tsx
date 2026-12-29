// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { emptyFw, type FwData, type SlingDraft } from "../../shared/fw";
import { description, end, layout, SAMPLE_SPECS, type Spec } from "../../shared/sling";
import { SlingStrip } from "../App";
import { FwPrint } from "./FwPrint";

afterEach(cleanup);

const drawn = (spec: Spec, quantity: string): SlingDraft =>
  ({ description: description(spec), quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
const fwWith = (slings: SlingDraft[]): FwData => ({ ...emptyFw("2026-09-25"), doNo: "09/1561", customer: "Altech", requestor: "Terrence", slings });
const printed = (data: FwData) => render(<FwPrint data={data} fwLabel="FW-4 · version 3" />).container.querySelector(".fw-print")!;
const heading = (part: Element) => part.querySelector("h2")?.textContent;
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
  });

  it("gives one sling the whole drawing box, with its heading, quantity and drawing, and no words off the materials list (#95)", () => {
    const sheet = printed(fwWith([drawn(SAMPLE_SPECS.singmar, "2 lengths")]));
    expect(sheet.querySelector(".fw-print__body--whole")).not.toBeNull();
    const [a] = parts(sheet);
    expect(a!.querySelector("svg")).not.toBeNull();
    expect(heading(a!)).toBe("1-legged wire rope sling");
    expect(a!.textContent).toContain("Qty: 2 lengths");
    expect(a!.querySelector("svg")!.closest(".fw-print__val")).toBeNull();
    expect(a!.querySelector("table")).toBeNull();
    expect(a!.textContent).not.toContain("Ferrule");
    expect(a!.textContent).not.toContain("Cut length");
  });

  it("prints Ho Lee B's 500mm soft eyes: an eye dimension at each end, on the drawing itself (#51)", () => {
    const [b] = parts(printed(fwWith([drawn(SAMPLE_SPECS.holeeB, "4 lengths")])));
    const eyes = [...b!.querySelectorAll('svg [aria-label^="Eye 500mm"]')];
    expect(eyes.map((e) => e.getAttribute("aria-label"))).toEqual(["Eye 500mm, top end", "Eye 500mm, bottom end"]);
  });

  it("prints a clipped eye's clips on the drawing, with the full count when fewer are drawn (#95)", () => {
    const top = { ...end("clipped-eye"), clips: { count: 8, type: "GALVD", size: "40" } };
    const [a] = parts(printed(fwWith([drawn({ ...SAMPLE_SPECS.singmar, rope: { ...SAMPLE_SPECS.singmar.rope, size: 40 }, top }, "1 length")])));
    const labels = [...a!.querySelectorAll("svg .pd-label")].map((t) => [...t.querySelectorAll("tspan")].map((l) => l.textContent).join(" "));
    expect(labels).toContain("8 clips per eye 40mm GALVD");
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
    // each part says what kind of sling it is, as C&C wrote it on their marked-up print
    expect(parts(four).map((p) => [heading(p), p.querySelector(".fw-print__qty")!.textContent])).toEqual([
      ["4-legged wire rope sling", "Qty: 2 sets"], ["4-legged chain sling", "Qty: 1 set"],
      ["1-legged wire rope sling", "Qty: 1 length"], ["1-legged wire rope sling", "Qty: 2 lengths"],
    ]);
  });

  it("keeps the paper form's fields and carries the FW and version", () => {
    const data = { ...fwWith([{ description: "20mm galv, 4 mtr", quantity: "2 lengths" }]), ticks: { momTest: true, inHouseTest: false, supplierItems: true, tagOnly: false } };
    const sheet = printed(data);
    for (const text of ["C & C International Trading Pte Ltd", "Internal Fabrication Worksheet", "Form: 2026/10", "D/O No: 09/1561", "Customer: Altech",
      "Tick relevant box(s)", "*Must see signature before start work, 必须看到有经理的签名才可以始工.", "FW-4 · version 3", "20mm galv, 4 mtr"]) {
      expect(sheet.textContent).toContain(text);
    }
    // a sling with no drawing has nothing to head: it prints its typed text and quantity
    expect(heading(sheet)).toBe(undefined);
    expect(sheet.textContent).toContain("Qty: 2 lengths");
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

  it("leaves off the line Guided wrote, and prints what the requestor typed instead (#95)", () => {
    const own = drawn(SAMPLE_SPECS.altechA, "2 sets");
    const typed = { ...own, description: "Tag both sets for the Tuas yard" };
    const [a, b] = parts(printed(fwWith([own, typed])));
    expect(a!.querySelector(".fw-print__desc")).toBeNull();
    expect(b!.querySelector(".fw-print__desc")!.textContent).toBe("Tag both sets for the Tuas yard");
    expect(heading(b!)).toBe("4-legged wire rope sling");
  });

  it("leaves off a line Guided wrote when it still rounded lengths, so the page never says two lengths (#95)", () => {
    const old = { ...drawn({ ...SAMPLE_SPECS.altechA, lengths: [10.75, 10.75, 10.75, 10.75] }, "2 sets") };
    const rounded = { ...old, description: old.description.replace("10.75 mtr", "10.8 mtr") };
    expect(rounded.description).toContain("10.8 mtr");
    const [a] = parts(printed(fwWith([rounded])));
    expect(a!.querySelector(".fw-print__desc")).toBeNull();
    expect(a!.textContent).toContain("10.75 mtr");
    expect(a!.textContent).not.toContain("10.8");
  });

  it("leaves off Guided's line with a stray space, or in the capitals it was saved with before 8 Dec 2026 (#95)", () => {
    const spaced = drawn(SAMPLE_SPECS.singmar, "2 lengths"), chain = drawn(SAMPLE_SPECS.altechB, "1 set");
    const capital = { ...chain, description: chain.description.replace("alloy chain", "Alloy chain") };
    expect(capital.description).toContain("Alloy chain");
    // a Type code typed with a space after it ends Guided's own wording in one
    const spec: Spec = { ...SAMPLE_SPECS.altechB, legs: 1, lengths: [0], bottoms: [{ ...end("none", "hook", "10"), fittingCode: "LHS " }] };
    const slings = [{ ...spaced, description: `${spaced.description} ` }, capital, drawn(spec, "1 length")];
    for (const part of parts(printed(fwWith(slings)))) expect(part.querySelector(".fw-print__desc")).toBeNull();
  });

  it("leaves off a line Guided wrote with a missing size as 0mm, and shows ? on the drawing (#95)", () => {
    const spec: Spec = { ...SAMPLE_SPECS.altechB, rope: { ...SAMPLE_SPECS.altechB.rope, size: 0 } };
    const now = drawn(spec, "1 set"), before = { ...now, description: now.description.replace("?mm", "0mm") };
    expect(before.description).toContain("0mm");
    for (const s of [now, before]) {
      const [a] = parts(printed(fwWith([s])));
      expect(a!.querySelector(".fw-print__desc")).toBeNull();
      expect(a!.querySelector("svg")!.textContent).toContain("?mm ×");
      cleanup();
    }
  });

  it("leaves off the line Guided wrote once every leg is deleted in Custom, and keeps a typed one (#95)", () => {
    const own = drawn(SAMPLE_SPECS.singmar, "2 lengths");
    const erased: SlingDraft = { ...own, drawing: { source: "custom", spec: SAMPLE_SPECS.singmar, graph: { nodes: [], legs: [] }, finished: true } };
    const [a, b] = parts(printed(fwWith([erased, { ...erased, description: "Tag in red" }])));
    expect(a!.textContent).toBe("Qty: 2 lengths");
    expect(b!.textContent).toContain("Tag in red");
  });

  it("prints an unfinished Custom drawing with its heading, as nothing in it is a default answer (#95)", () => {
    const half: SlingDraft = { description: "", quantity: "1 set", drawing: { source: "custom", spec: null, graph: layout(SAMPLE_SPECS.altechA), finished: false } };
    const [a] = parts(printed(fwWith([half])));
    expect(heading(a!)).toBe("4-legged wire rope sling");
    expect(a!.querySelector("svg")).not.toBeNull();
  });

  it("names both wire rope and chain in the heading of a sling with legs of each (#95)", () => {
    const wire = layout(SAMPLE_SPECS.altechA), chain = layout(SAMPLE_SPECS.altechB).legs[0]!.rope;
    const graph = { ...wire, legs: wire.legs.slice(0, 2).map((l, i) => (i ? { ...l, rope: chain } : l)) };
    const mixed: SlingDraft = { description: "", quantity: "1 set", drawing: { source: "custom", spec: null, graph, finished: true } };
    expect(heading(parts(printed(fwWith([mixed])))[0]!)).toBe("2-legged wire rope and chain sling");
  });

  it("heads a Custom drawing by its legs, with no Qty line until there is a quantity", () => {
    const graph = layout(SAMPLE_SPECS.altechB);
    const custom: SlingDraft = { description: "", quantity: "", drawing: { source: "custom", spec: null, graph: { ...graph, legs: graph.legs.slice(0, 2) }, finished: true } };
    const [a] = parts(printed(fwWith([custom])));
    expect(heading(a!)).toBe("2-legged chain sling");
    expect(a!.textContent).not.toContain("Qty");
  });

  it("prints only the typed text for a Guided drawing that isn't finished, since it still holds default answers", () => {
    const half: SlingDraft = { description: "Half done", quantity: "", drawing: { source: "guided", spec: SAMPLE_SPECS.singmar, graph: layout(SAMPLE_SPECS.singmar), finished: false } };
    const [a] = parts(printed(fwWith([half])));
    expect(a!.querySelector("svg")).toBeNull();
    expect(heading(a!)).toBe(undefined);
    expect(a!.textContent).toBe("Half done");
  });

  it("never prints screen-only things: no buttons, inputs or rule notes", () => {
    const sheet = printed(fwWith([drawn({ ...SAMPLE_SPECS.altechB, top: { ...SAMPLE_SPECS.altechB.top, fitting: "none" } }, "1 set")]));
    expect(sheet.querySelectorAll("button, input, textarea, select")).toHaveLength(0);
    expect(sheet.querySelector(".rule-notes, .ui-note")).toBeNull();
  });

  it("prints a shackle with no type as Shackle ?, on its drawing, and doesn't stop printing (#54)", () => {
    const shackle = { ...SAMPLE_SPECS.singmar.bottoms[0]!, fitting: "shackle" as const, fittingSize: "4.75T", variant: { name: "" } };
    const spec = { ...SAMPLE_SPECS.singmar, bottoms: [shackle] };
    const [a] = parts(printed(fwWith([drawn(spec, "2 lengths")])));
    expect(a!.querySelector("svg")!.textContent).toContain("Shackle ?");
  });
});

describe("Sling limit", () => {
  it("offers Add sling up to three, and no more at four", async () => {
    const user = userEvent.setup();
    const blank = { description: "", quantity: "" };
    let added = 0;
    const { rerender } = render(<SlingStrip slings={[blank, blank, blank]} current={0} onSelect={() => {}} onAdd={() => added++} onCopy={() => {}} onRemove={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Add sling" }));
    expect(added).toBe(1);
    rerender(<SlingStrip slings={[blank, blank, blank, blank]} current={0} onSelect={() => {}} onAdd={() => added++} onCopy={() => {}} onRemove={() => {}} />);
    expect(screen.queryByRole("button", { name: "Add sling" })).toBeNull();
  });
});
