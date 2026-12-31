// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SlingDraft } from "../../shared/fw";
import { anchorPoint, CANVAS, description, end, layout, materials, SAMPLE_SPECS, type Spec } from "../../shared/sling";
import { ConfirmProvider } from "../ui/aria";
import { SlingEditor } from "./SlingEditor";

// jsdom has no CSS.escape, which React Aria's dialog reads; browsers all have it.
globalThis.CSS ??= {} as typeof CSS;
CSS.escape ??= (s: string) => s.replace(/[^\w-]/g, (c) => `\\${c}`);

/** The sling as the FW holds it, read after each change. */
let latest: SlingDraft;
function Harness({ start = { description: "", quantity: "" } }: { start?: SlingDraft }) {
  const [sling, setSling] = useState<SlingDraft>(start);
  latest = sling;
  return <ConfirmProvider><SlingEditor label="Sling A" sling={sling} onChange={(s) => { latest = s; setSling(s); }} /></ConfirmProvider>;
}
type User = ReturnType<typeof userEvent.setup>;
/**
 * Fill in a part list Picker and leave it: what is filled in is picked (from the list, or as not stock). Pasted, not
 * typed: every key press redraws the editor and its open list, which on a busy machine took long tests past their limit.
 */
async function pick(user: User, name: string, text: string) {
  const box = screen.getByRole("combobox", { name });
  await user.clear(box); // this puts the cursor in it too
  await user.paste(text);
  await user.click(document.body);
}
const finishedGuided = (spec: Spec = SAMPLE_SPECS.singmar, quantity = "2 lengths"): SlingDraft =>
  ({ description: "", quantity, drawing: { source: "guided", spec, graph: layout(spec), finished: true } });

/** Press a part in the parts list with the keyboard: it goes straight onto the drawing. */
async function place(user: User, part: string) {
  screen.getByRole("button", { name: part }).focus();
  await user.keyboard("{Enter}");
}
const details = () => screen.queryByRole("complementary", { name: "Details" });
const materialRows = () => within(screen.getByRole("region", { name: "Materials" })).getAllByRole("row").map((r) => r.textContent);

afterEach(cleanup);

describe("Custom drawing", () => {
  it("draws a sling from the parts list and works out its materials like Guided", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "", quantity: "2 lengths" }} />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    expect(details()).toBeNull();

    // the same sling as Singmar, drawn by hand
    await place(user, "Wire rope");
    const panel = details()!;
    expect(within(panel).getByRole("heading", { name: "Leg 1" })).toBeTruthy();
    await user.type(within(panel).getByLabelText("Finished length (m)"), "4");
    await pick(user, "Size", "20");
    await pick(user, "Construction", "6x24 FC");
    await user.click(screen.getByRole("button", { name: "Done" }));

    expect(latest.drawing).toMatchObject({ source: "custom", finished: true });
    expect(materialRows()).toEqual(
      materials(layout(SAMPLE_SPECS.singmar), "2 lengths").map((l) => `${l.item}${l.note ?? ""}${l.qty}`),
    );
    expect(screen.getByRole("button", { name: "Edit in Custom" })).toBeTruthy();
  });

  it("places every part type, hangs legs on the masterlink, and puts ends and fittings on the selected leg end", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Masterlink assembly");
    await place(user, "Chain");
    await place(user, "Chain");
    // alloy chain is the only chain: the leg's details ask its size, no grade (#46)
    expect(latest.drawing!.graph.legs[1]!.rope.grade).toBe("Alloy");
    expect(within(details()!).getByRole("combobox", { name: "Size" })).toBeTruthy();
    expect(within(details()!).queryByRole("combobox", { name: "Grade" })).toBeNull();
    const g = latest.drawing!.graph;
    expect(g.nodes.map((n) => n.kind)).toEqual(["assembly"]);
    expect(g.legs.map((l) => l.a)).toEqual([{ node: g.nodes[0]!.id, slot: 0 }, { node: g.nodes[0]!.id, slot: 1 }]);

    // leg 2 is selected: a fitting goes on its bottom end, at the chain's size
    // a hook goes on with no type picked (#54); its type brings its drawing, and its size is checked on its own list
    await place(user, "Hook");
    expect(latest.drawing!.graph.legs[1]!.endB).toMatchObject({ fitting: "hook", fittingSize: "16", variant: { name: "" } });
    expect(within(details()!).getByRole("heading", { name: "Leg 2, bottom end" })).toBeTruthy();
    await pick(user, "Type", "Clevis grab hook");
    expect(latest.drawing!.graph.legs[1]!.endB).toMatchObject({ fitting: "hook", fittingSize: "16", variant: { name: "Clevis grab hook", shape: "grab", unit: "mm" } });
    expect(latest.drawing!.graph.legs[1]!.endB.notStock).toBeUndefined();
    expect((within(details()!).getByRole("combobox", { name: "Fitting size" }) as HTMLInputElement).value).toBe("16mm");
    // chain takes no rope ends
    await place(user, "Thimble eye");
    expect(latest.drawing!.graph.legs[1]!.endB.term).toBe("none");

    await place(user, "Wire rope");
    await place(user, "Soft eye");
    expect(latest.drawing!.graph.legs[2]!.endB.term).toBe("soft-eye");
    for (const part of ["Masterlink", "Solid thimble", "Closed spelter socket", "Open spelter socket", "Fused & tapered", "Seizing", "Stopper", "Hammerlock", "Link", "Shackle"]) {
      await place(user, part);
    }
    expect(latest.drawing!.graph.nodes).toHaveLength(2);
  });

  it("asks a part to be picked first with the pointer, then placed by a click on the drawing", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await user.click(screen.getByRole("button", { name: "Masterlink" }));
    expect(screen.getByRole("button", { name: "Masterlink" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/Click the drawing to place the masterlink/)).toBeTruthy();
    // Esc cancels the placing
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Masterlink" }).getAttribute("aria-pressed")).toBe("false");
    expect(latest.drawing!.graph.nodes).toHaveLength(0);
  });

  it("shows the details panel only while something is selected, and deletes with the Delete key or the button", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Masterlink");
    expect(within(details()!).getByRole("combobox", { name: "Size" })).toBeTruthy();
    await pick(user, "Size", "38B7");
    await user.type(within(details()!).getByLabelText("Type code"), "Gunnebo PO");
    expect(latest.drawing!.graph.nodes[0]).toMatchObject({ size: "38B7", code: "Gunnebo PO" });
    expect(latest.drawing!.graph.nodes[0]!.notStock).toBeUndefined();

    // Esc in a field keeps the selection; Esc on the drawing lets it go, and uses the key,
    // so the same press doesn't also close the FW
    (document.activeElement as HTMLElement).blur();
    let used: boolean | undefined;
    const spy = (e: KeyboardEvent) => { used = e.defaultPrevented; };
    window.addEventListener("keydown", spy);
    await user.keyboard("{Escape}");
    window.removeEventListener("keydown", spy);
    expect(details()).toBeNull();
    expect(used).toBe(true);

    await place(user, "Wire rope");
    await place(user, "Wire rope");
    (document.activeElement as HTMLElement).blur();
    await user.keyboard("{Delete}");
    expect(latest.drawing!.graph.legs).toHaveLength(1);
    expect(details()).toBeNull();

    await place(user, "Wire rope");
    await user.click(within(details()!).getByRole("button", { name: "Delete leg 2" }));
    expect(latest.drawing!.graph.legs).toHaveLength(1);
  });

  it("uses one leg's rope for all legs", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Masterlink");
    await place(user, "Wire rope");
    await place(user, "Wire rope");
    await pick(user, "Size", "26");
    await user.type(within(details()!).getByLabelText("Finished length (m)"), "3");
    await user.click(within(details()!).getByRole("button", { name: "Use this rope for all legs" }));
    expect(latest.drawing!.graph.legs.map((l) => [l.rope.size, l.length])).toEqual([[26, 3], [26, 3]]);
  });

  it("opens a finished Guided sling in Custom as it is, and it stays finished after editing", async () => {
    const user = userEvent.setup();
    const start = finishedGuided(SAMPLE_SPECS.altechA, "2 sets");
    render(<Harness start={start} />);
    expect(screen.getByRole("button", { name: "Change answers" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    // nothing redrawn or changed just by opening it
    expect(latest).toBe(start);
    expect(screen.getByRole("navigation", { name: "Sling A parts" })).toBeTruthy();

    await place(user, "Masterlink assembly"); // a second top, just to change something
    expect(latest.drawing).toMatchObject({ source: "custom", finished: true, spec: SAMPLE_SPECS.altechA });
    expect(latest.drawing!.graph.legs).toEqual(start.drawing!.graph.legs);
    await user.click(screen.getByRole("button", { name: "Done" }));

    // still finished, materials follow the edited drawing, and Custom opens again any time
    expect(materialRows()).toContain("Masterlink assembly 25mm2");
    expect(materialRows()).toContain("Masterlink assembly (no size)2");
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    expect(screen.getByRole("navigation", { name: "Sling A parts" })).toBeTruthy();
  });

  it("asks before Start again clears the drawing", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided()} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await user.click(screen.getByRole("button", { name: "Start again" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(latest.drawing).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Start again" }));
    await user.click(await screen.findByRole("button", { name: "Clear drawing" }));
    expect(latest.drawing).toBeNull();
    expect(screen.getByRole("heading", { name: "How do you want to draw this sling?" })).toBeTruthy();
  });

  it("clears the line Guided wrote when a finished sling goes to Other shape, so it can't print beside the new drawing (#95)", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ ...finishedGuided(), description: description(SAMPLE_SPECS.singmar) }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: /Other shape/ }));
    await user.click(await screen.findByRole("button", { name: "Draw in Custom" }));
    expect(latest).toMatchObject({ description: "", drawing: { source: "custom", spec: null } });
  });

  it("isn't shown as drawn while it has no leg, even after Done", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "", quantity: "2 sets" }} />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Edit in Custom" })).toBeTruthy();
    expect(screen.queryByText("Drawn")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await place(user, "Wire rope");
    expect(document.querySelector(".ui-tag__done")).not.toBeNull();
  });

  it("opens from Guided's Other shape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Guided/ }));
    await user.click(screen.getByRole("button", { name: /Other shape/ }));
    expect(latest.drawing).toMatchObject({ source: "custom", finished: false, graph: { nodes: [], legs: [] } });
    expect(screen.getByRole("navigation", { name: "Sling A parts" })).toBeTruthy();
    await act(async () => {});
  });

  it("undoes and redoes with the buttons and Ctrl+Z / Ctrl+Y, a whole drag counting as one step", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    const undo = screen.getByRole("button", { name: "Undo" });
    const redo = screen.getByRole("button", { name: "Redo" });
    expect((undo as HTMLButtonElement).disabled).toBe(true);

    await place(user, "Masterlink");
    await place(user, "Wire rope");
    expect(latest.drawing?.graph.legs).toHaveLength(1);
    await user.click(undo);
    expect(latest.drawing?.graph.legs).toHaveLength(0);
    expect(latest.drawing?.graph.nodes).toHaveLength(1);
    await user.click(redo);
    expect(latest.drawing?.graph.legs).toHaveLength(1);

    // drag the masterlink about: many moves, one step back
    const before = latest.drawing!.graph.nodes[0]!;
    const svg = screen.getByRole("group", { name: "Sling drawing" });
    const ring = svg.querySelector(".pd-part")!;
    fireEvent.pointerDown(ring, { pointerId: 1, clientX: 10, clientY: 10 });
    for (const x of [20, 30, 40]) fireEvent.pointerMove(svg, { pointerId: 1, clientX: x, clientY: x });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    const moved = latest.drawing!.graph.nodes[0]!;
    expect({ x: moved.x, y: moved.y }).not.toEqual({ x: before.x, y: before.y });
    await user.click(document.body);
    await user.keyboard("{Control>}z{/Control}");
    expect(latest.drawing!.graph.nodes[0]).toMatchObject({ x: before.x, y: before.y });
    expect(latest.drawing?.graph.legs).toHaveLength(1);
    await user.keyboard("{Control>}y{/Control}");
    expect(latest.drawing!.graph.nodes[0]).toMatchObject({ x: moved.x, y: moved.y });

    // typing a type code is one step, however many letters
    await place(user, "Masterlink"); // selects the new one
    await user.type(within(details()!).getByLabelText("Type code"), "PO");
    expect(latest.drawing!.graph.nodes[1]!.code).toBe("PO");
    await user.click(undo);
    expect(latest.drawing!.graph.nodes[1]!.code).toBe("");
    // a new edit after an undo clears what could be redone
    await user.click(undo);
    expect(latest.drawing?.graph.nodes).toHaveLength(1);
    await place(user, "Masterlink");
    expect((redo as HTMLButtonElement).disabled).toBe(true);
  });

  it("zooms with the buttons, the zoom menu and the keyboard, no further out than the whole drawing area", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided()} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    const svg = screen.getByRole("group", { name: "Sling drawing" });
    const box = () => svg.getAttribute("viewBox")!.split(" ").map(Number);
    const zoomOut = screen.getByRole("button", { name: "Zoom out" }) as HTMLButtonElement;
    const level = () => screen.getByRole("button", { name: /^Zoom: / }).textContent;
    // without layout, Fit shows the whole drawing area and its margin: as far out as it goes
    const [, , w0] = box();
    expect(zoomOut.disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(box()[2]).toBeLessThan(w0!);
    expect(zoomOut.disabled).toBe(false);
    await user.click(zoomOut);
    await user.click(zoomOut);
    expect(box()[2]).toBeCloseTo(w0!);
    expect(zoomOut.disabled).toBe(true);

    // the level shows between − and +; its menu zooms to a level, or fits
    await user.click(screen.getByRole("button", { name: /^Zoom: / }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Fit", "100%", "200%", "400%"]);
    await user.click(within(menu).getByRole("menuitem", { name: "200%" }));
    expect(level()).toBe("200%");
    expect(box()[2]).toBeCloseTo(CANVAS.width / 2);
    expect(screen.queryByRole("menu")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Zoom: / }));
    await user.click(screen.getByRole("menuitem", { name: "Fit" }));
    expect(box()[2]).toBeCloseTo(w0!);

    // Ctrl + / Ctrl − / Ctrl 0, when not typing in a field
    await user.keyboard("{Control>}={/Control}");
    expect(box()[2]).toBeLessThan(w0!);
    await user.keyboard("{Control>}-{/Control}");
    expect(box()[2]).toBeCloseTo(w0!);
    await user.keyboard("{Control>}={/Control}{Control>}={/Control}");
    await user.keyboard("{Control>}0{/Control}");
    expect(box()[2]).toBeCloseTo(w0!);
    // zooming is not an edit
    expect((screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("changes a length with the arrow keys on a length arrow, the drawing staying put, and undoes the run in one step", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided()} />);
    expect(screen.queryAllByRole("slider")).toHaveLength(0); // Guided's drawing has no handles
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    expect(screen.getByText("Click a part to edit it. Drag it to move it. Click a length to type it.")).toBeTruthy();
    // a free leg: either arrow
    expect(screen.getAllByRole("slider").map((s) => s.getAttribute("aria-label"))).toEqual(["Leg 1 length, top end", "Leg 1 length, bottom end"]);
    const arrow = screen.getByRole("slider", { name: "Leg 1 length, bottom end" });
    expect(arrow.getAttribute("tabindex")).toBe("0");
    const before = latest.drawing!.graph.legs[0]!;

    arrow.focus();
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(latest.drawing!.graph.legs[0]).toMatchObject({ length: 5, a: before.a, b: before.b });
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}{ArrowDown}");
    expect(latest.drawing!.graph.legs[0]!.length).toBe(9.5);
    const now = screen.getByRole("slider", { name: "Leg 1 length, bottom end" });
    expect(now.getAttribute("aria-valuenow")).toBe("9.5");
    expect(document.activeElement).toBe(now);
    expect(within(screen.getByRole("group", { name: /^Length/ })).getByText(/× 9\.5 mtr/)).toBeTruthy();

    // the leg's own Finished length field says the same
    const svg = screen.getByRole("group", { name: "Sling drawing" });
    const line = svg.querySelector(".pd-hit--line")!;
    fireEvent.pointerDown(line, { pointerId: 1 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect((within(details()!).getByLabelText("Finished length (m)") as HTMLInputElement).value).toBe("9.5");

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(latest.drawing!.graph.legs[0]!.length).toBe(4);
    await user.click(screen.getByRole("button", { name: "Redo" }));
    // and the materials list agrees
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(materialRows().join()).toMatch(/1 leg × 9\.5 m/);
  });

  it("puts a handle only on the bottom arrow of legs on a masterlink, one per leg even when all are one length", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(SAMPLE_SPECS.altechA, "2 sets")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    expect(screen.getAllByRole("slider").map((s) => s.getAttribute("aria-label"))).toEqual(["Leg 1 length", "Leg 2 length", "Leg 3 length", "Leg 4 length"]);
    screen.getAllByRole("slider")[0]!.focus();
    await user.keyboard("{ArrowUp}");
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual([2.5, 2, 2, 2]);
  });

  it("gives each leg of mixed lengths its own handle, an inner leg's changing only that leg (Ho Lee A)", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(SAMPLE_SPECS.holeeA, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    expect(screen.getAllByRole("slider").map((s) => s.getAttribute("aria-label"))).toEqual(["Leg 1 length", "Leg 2 length", "Leg 3 length", "Leg 4 length"]);
    screen.getByRole("slider", { name: "Leg 2 length" }).focus();
    await user.keyboard("{ArrowUp}");
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual([6, 6.5, 8.5, 8.5]);
  });

  it("keeps a run of key presses on its own leg, even past another leg's length, and undoes it in one step", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided({ ...SAMPLE_SPECS.altechA, legs: 2, lengths: [2, 3] }, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    screen.getByRole("slider", { name: "Leg 1 length" }).focus();
    // 2 → 3 m meets leg 2's length (the two then share one dimension), and on to 3.5 m: leg 2 stays at 3 m
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual([3.5, 3]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual([2, 3]);
  });
});

describe("typing a length onto the drawing in Custom (#69)", () => {
  const lengthButton = (name: RegExp) => screen.getByRole("button", { name });
  const box = () => screen.getByRole("textbox", { name: /metres$/ }) as HTMLInputElement;

  it("opens a box in place of a length, already selected, and Enter sets it as one undo step", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided()} />);
    expect(screen.queryByRole("button", { name: /type a length/ })).toBeNull(); // Guided's drawing isn't typed into
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await user.click(lengthButton(/^Leg 1 length 4 m: type a length$/));
    expect(box().value).toBe("4");
    expect(document.activeElement).toBe(box());
    await user.keyboard("{Control>}a{/Control}6.5{Enter}");
    expect(latest.drawing!.graph.legs[0]!.length).toBe(6.5);
    expect(screen.queryByRole("textbox", { name: /metres$/ })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Leg 1 is now 6.5 m.");
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(latest.drawing!.graph.legs[0]!.length).toBe(4);
  });

  it("types into \"? m\" from the keyboard, and sets that leg alone", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided({ ...SAMPLE_SPECS.altechA, lengths: [0, 0, 0, 0] }, "2 sets")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    lengthButton(/^Leg 1 length \? m/).focus();
    await user.keyboard("{Enter}");
    expect(box().value).toBe("");
    await user.keyboard("3,5 mtr{Enter}");
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual([3.5, 0, 0, 0]);
  });

  it("sets an inner leg's label (Ho Lee A), and leaves the length as it was on Esc", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(SAMPLE_SPECS.holeeA, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    const before = latest.drawing!.graph.legs.map((l) => l.length);
    await user.click(lengthButton(/^Leg 2 length/));
    await user.keyboard("{Control>}a{/Control}9{Escape}");
    expect(latest.drawing!.graph.legs.map((l) => l.length)).toEqual(before);
    expect(screen.queryByRole("textbox", { name: /metres$/ })).toBeNull();
    // Esc in the box closes it only: the drawing is still open and nothing else is let go of
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    await user.click(lengthButton(/^Leg 2 length/));
    await user.keyboard("{Control>}a{/Control}9{Enter}");
    expect(latest.drawing!.graph.legs[1]!.length).toBe(9);
  });

  it("refuses anything but a length above zero, and says why", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided()} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await user.click(lengthButton(/^Leg 1 length/));
    for (const wrong of ["abc", "0", "-2"]) {
      await user.keyboard(`{Control>}a{/Control}${wrong}{Enter}`);
      expect(screen.getByRole("alert").textContent).toBe("Type a length in metres, e.g. 2.5");
      expect(box().getAttribute("aria-invalid")).toBe("true");
      expect(latest.drawing!.graph.legs[0]!.length).toBe(4);
    }
    // typing again clears the message
    await user.keyboard("{Backspace}");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});


describe("eye sizes on soft eyes in Custom (#51)", () => {
  it("draws Ho Lee B with 500mm soft eyes at both ends, keyed in the ends' details", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "", quantity: "4 lengths" }} />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Wire rope");
    await user.type(within(details()!).getByLabelText("Finished length (m)"), "6");
    await pick(user, "Size", "26");
    for (const title of ["Top end", "Bottom end"]) {
      const end = within(details()!).getByRole("group", { name: title });
      // asked only on a soft eye
      expect(within(end).queryByLabelText("Eye size (mm)")).toBeNull();
      await user.selectOptions(within(end).getByLabelText("Rope end"), "soft-eye");
      await user.type(within(end).getByLabelText("Eye size (mm)"), "500");
    }
    expect(latest.drawing!.graph.legs[0]).toMatchObject({ endA: { term: "soft-eye", eyeSize: 500 }, endB: { term: "soft-eye", eyeSize: 500 } });
    expect(screen.getAllByRole("group", { name: /^Eye 500mm/ })).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(materialRows()[0]).toContain("measured end to end, 500mm soft eye both ends");
  });

  it("drops a soft eye's size when its rope end is changed, or the leg becomes chain", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Wire rope");
    const top = () => within(details()!).getByRole("group", { name: "Top end" });
    await user.selectOptions(within(top()).getByLabelText("Rope end"), "soft-eye");
    await user.type(within(top()).getByLabelText("Eye size (mm)"), "500");
    await user.selectOptions(within(top()).getByLabelText("Rope end"), "thimble-eye");
    expect(latest.drawing!.graph.legs[0]!.endA).not.toHaveProperty("eyeSize");
    await user.selectOptions(within(top()).getByLabelText("Rope end"), "soft-eye");
    expect((within(top()).getByLabelText("Eye size (mm)") as HTMLInputElement).value).toBe("");

    await user.type(within(top()).getByLabelText("Eye size (mm)"), "500");
    await user.selectOptions(within(details()!).getByLabelText("Made of"), "chain");
    expect(latest.drawing!.graph.legs[0]!.endA).not.toHaveProperty("eyeSize");
  });
});

describe("clipped eyes in Custom (#55)", () => {
  it("takes clips from the rope, and follows the rope's finish", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "", quantity: "1" }} />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Wire rope");
    await pick(user, "Size", "16");
    const top = () => within(details()!).getByRole("group", { name: "Top end" });
    await user.selectOptions(within(top()).getByLabelText("Rope end"), "clipped-eye");
    expect(latest.drawing!.graph.legs[0]!.endA.clips).toEqual({ count: 3, type: "GALVD", size: "16" });
    await user.clear(within(top()).getByLabelText("Clips"));
    await user.type(within(top()).getByLabelText("Clips"), "5");
    await pick(user, "Finish", "S/S 304");
    expect(latest.drawing!.graph.legs[0]!.endA.clips).toEqual({ count: 5, type: "S/S 304", size: "16", countSet: true });
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(materialRows()).toContain("Wire rope clip S/S 304 16mm5");
  });

  it("can be put on a leg end from the parts", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Wire rope");
    await place(user, "Clipped eye");
    expect([latest.drawing!.graph.legs[0]!.endA, latest.drawing!.graph.legs[0]!.endB].some((e) => e.term === "clipped-eye" && e.clips?.count === 3)).toBe(true);
  });
});

describe("shortening clutches in Custom (#56)", () => {
  it.each([
    [32, { size: "32", notStock: true }], // no 32mm on the list
    [13, { size: "13" }],
    [0, { size: "" }], // no chain size picked yet
  ])("ticked in the panel on %imm chain, is checked against the list like one dropped on the leg", async (size, clutch) => {
    const user = userEvent.setup();
    const spec: Spec = { ...SAMPLE_SPECS.altechB, rope: { ...SAMPLE_SPECS.altechB.rope, size } };
    render(<Harness start={finishedGuided(spec, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    screen.getByRole("button", { name: /^Leg 1(,|$)/ }).focus();
    await user.keyboard("{Enter}");
    const box = () => within(details()!).getByLabelText("On this leg");
    await user.click(box());
    expect(latest.drawing!.graph.legs[0]!.clutch).toEqual(clutch);
    await user.click(box());
    expect(latest.drawing!.graph.legs[0]!.clutch).toBeUndefined();
  });

  it("goes on a chain leg at the chain's size, and is listed", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "", quantity: "1" }} />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Chain");
    await pick(user, "Size", "13");
    // the new leg is selected: the clutch goes on it
    await place(user, "Shortening clutch");
    expect(latest.drawing!.graph.legs[0]!.clutch).toEqual({ size: "13" });
    expect(screen.getByRole("img", { name: "Shortening clutch, leg 1" })).toBeTruthy();
    const clutch = within(details()!).getByRole("group", { name: "Shortening clutch" });
    expect((within(clutch).getByLabelText("On this leg") as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(materialRows()).toContain("Shortening clutch 13mm1");
  });

  it("isn't put on wire rope", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    await place(user, "Wire rope");
    await place(user, "Shortening clutch");
    expect(latest.drawing!.graph.legs[0]!.clutch).toBeUndefined();
    // said to screen readers, and shown where the hint is
    expect(screen.getByRole("status").textContent).toBe("A shortening clutch goes on chain legs only.");
    expect(document.querySelector(".cust__hint.is-warn")?.textContent).toBe("A shortening clutch goes on chain legs only.");
    expect(within(details()!).queryByRole("group", { name: "Shortening clutch" })).toBeNull();
  });

  it("says why a fitting placed away from any leg end didn't go in", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    // no legs yet: nothing to put it on
    await user.click(screen.getByRole("button", { name: "Shackle" }));
    await user.click(screen.getByRole("group", { name: "Sling drawing" }));
    expect(document.querySelector(".cust__hint.is-warn")?.textContent).toBe("Draw a leg first, then add the shackle.");
    // still picked, so it can be put somewhere it does go; Cancel puts it back
    expect(screen.getByRole("button", { name: "Shackle" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Shackle" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("places one part a pick, marking where it can go, so the next leg end clicked is only selected", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(SAMPLE_SPECS.altechA, "1 set")} />);
    await user.click(screen.getByRole("button", { name: /Edit in Custom/ }));
    const svg = screen.getByRole("group", { name: "Sling drawing" }) as unknown as SVGSVGElement;
    // the pointer over leg 2's bottom end, then leg 3's
    const ends = latest.drawing!.graph.legs.map((l) => l.b as { x: number; y: number });
    svg.getScreenCTM = () => ({ a: 1, inverse: () => ({}) }) as unknown as DOMMatrix;
    vi.stubGlobal("DOMPoint", class { constructor(public x: number, public y: number) {} matrixTransform() { return { x: this.x, y: this.y }; } });
    await user.click(screen.getByRole("button", { name: "Hook" }));
    expect(svg.querySelectorAll("circle.pd-can-drop")).toHaveLength(8);
    fireEvent.pointerDown(svg, { clientX: ends[1]!.x, clientY: ends[1]!.y });
    expect(latest.drawing!.graph.legs[1]!.endB.fitting).toBe("hook");
    expect(screen.getByRole("button", { name: "Hook" }).getAttribute("aria-pressed")).toBe("false");
    expect(svg.querySelectorAll(".pd-can-drop")).toHaveLength(0);
    const before = latest.drawing!.graph;
    fireEvent.pointerDown(svg, { clientX: ends[2]!.x, clientY: ends[2]!.y });
    expect(latest.drawing!.graph).toBe(before);
    vi.unstubAllGlobals();
  });

  it("picks a leg on the drawing, then one of its ends, with the keyboard", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(SAMPLE_SPECS.altechA, "1 set")} />);
    await user.click(screen.getByRole("button", { name: /Edit in Custom/ }));
    expect(screen.queryByRole("button", { name: "Leg 2, bottom end" })).toBeNull();
    screen.getByRole("button", { name: "Leg 2" }).focus();
    await user.keyboard("{Enter}");
    expect(within(details()!).getByRole("heading", { name: "Leg 2" })).toBeTruthy();
    await user.tab();
    await user.tab();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Leg 2, bottom end");
    await user.keyboard("{Enter}");
    expect(within(details()!).getByRole("heading", { name: "Leg 2, bottom end" })).toBeTruthy();
    await place(user, "Shackle");
    expect(latest.drawing!.graph.legs[1]!.endB.fitting).toBe("shackle");
  });
});

describe("a saved Guided drawing (#100)", () => {
  const spec: Spec = { ...SAMPLE_SPECS.altechB, lengths: [0.8, 0.8, 3, 3], lengthsPerLeg: true };
  /** As saved before short legs kept some chain showing. */
  const old = () => { const s = finishedGuided(spec, "1 set"), g = s.drawing!.graph; return { ...s, drawing: { ...s.drawing!, graph: { ...g, legs: g.legs.map((l, i) => (i < 2 ? { ...l, b: [{ x: 234, y: 202 }, { x: 266, y: 218 }][i]! } : l)) } } }; };

  it("keeps its drawing when only the quantity changes", async () => {
    const user = userEvent.setup(), start = old();
    render(<Harness start={start} />);
    await user.type(screen.getByRole("spinbutton", { name: "Quantity" }), "2");
    expect(latest.quantity).toBe("12 sets");
    expect(latest.drawing!.graph).toEqual(start.drawing.graph);
  });

  it("is still drawn afresh from the answers when Custom changes are given up", async () => {
    const user = userEvent.setup(), start = old();
    render(<Harness start={{ ...start, drawing: { ...start.drawing, source: "custom" } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(await screen.findByRole("button", { name: "Discard Custom changes" }));
    expect(latest.drawing!.graph).toEqual(layout(spec));
  });
});

describe("legs to scale in Custom (#70)", () => {
  const span = (i: number) => {
    const g = latest.drawing!.graph, l = g.legs[i]!;
    const a = anchorPoint(g, l.a), b = anchorPoint(g, l.b);
    return Math.hypot(b.x - a.x, b.y - a.y);
  };

  it("draws a leg longer or shorter as its length is typed, and undo puts it back", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided({ ...SAMPLE_SPECS.altechA, legs: 2, head: "masterlink", bottoms: [end("thimble-eye")], lengths: [6, 3] }, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    const before = span(1);
    await user.click(screen.getByRole("button", { name: /^Leg 2 length 3 m/ }));
    await user.keyboard("{Control>}a{/Control}6{Enter}");
    expect(span(1) / before).toBeCloseTo(2, 1);
    expect(span(1)).toBeCloseTo(span(0), 0);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(span(1)).toBeCloseTo(before, 0);
  });

  it("redraws to scale from the arrow keys too", async () => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided({ ...SAMPLE_SPECS.altechA, legs: 2, head: "masterlink", bottoms: [end("thimble-eye")], lengths: [6, 3] }, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    const before = span(1);
    screen.getByRole("slider", { name: "Leg 2 length" }).focus();
    await user.keyboard("{ArrowUp}{ArrowUp}"); // 3 to 4 m
    expect(span(1) / before).toBeCloseTo(4 / 3, 1);
  });
});

describe("The details panel opening", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  type Screen = { at: [width: number, height: number]; closed: [number, number]; open: [number, number] };
  /** A laptop, a tablet on its side and upright, and a phone: the window, and the drawing in it with the panel closed and open. */
  const LAPTOP: Screen = { at: [1366, 768], closed: [1045, 492], open: [749, 492] };
  const TABLET: Screen = { at: [1024, 768], closed: [742, 448], open: [446, 448] };
  const UPRIGHT: Screen = { at: [768, 1024], closed: [502, 748], open: [502, 448] };
  const PHONE: Screen = { at: [390, 844], closed: [320, 568], open: [320, 568] };
  let now: Screen;
  let resized: () => void;
  /** Lays the drawing out as a browser does, answering the media queries for the window's size. */
  function layOut(screen: Screen) {
    now = screen;
    vi.stubGlobal("matchMedia", (q: string) => {
      const px = (name: string, or: number) => Number(q.match(new RegExp(`${name}: ([\\d.]+)px`))?.[1] ?? or);
      const [w, h] = now.at;
      return { matches: w >= px("min-width", 0) && w <= px("max-width", Infinity) && h >= px("min-height", 0), media: q, addEventListener() {}, removeEventListener() {} };
    });
    vi.stubGlobal("ResizeObserver", class {
      constructor(private cb: () => void) {}
      // the drawing's own: the menus and pickers watch their sizes too
      observe(el: Element) { if (el.matches(".pd-svg--edit")) resized = this.cb; }
      unobserve() {} disconnect() {}
    });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const [w, h] = this.closest(".cust")?.classList.contains("cust--details") ? now.open : now.closed;
      return { x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON() {} } as DOMRect;
    });
  }
  const turn = (to: Screen) => act(() => { now = to; resized(); });
  const box = () => document.querySelector(".pd-svg--edit")!.getAttribute("viewBox")!.split(" ").map(Number) as [number, number, number, number];
  const open = async (user: User) => {
    render(<Harness start={finishedGuided(SAMPLE_SPECS.altechB)} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
  };
  const clickPart = () => {
    const part = document.querySelector(".pd-svg--edit .pd-part")!;
    fireEvent.pointerDown(part, { pointerId: 1 });
    fireEvent.pointerUp(part, { pointerId: 1 });
  };

  it("doesn't move or resize the drawing, and closing it puts back the same view", async () => {
    layOut(LAPTOP);
    const user = userEvent.setup();
    await open(user);
    const before = box();
    clickPart();
    expect(details()).toBeTruthy();
    const after = box();
    expect([after[0], after[1], after[3]]).toEqual([before[0], before[1], before[3]]);
    expect(after[2] / 749).toBeCloseTo(before[2] / 1045, 6);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(details()).toBeNull();
    expect(box()).toEqual(before);
  });

  it("opens beside the drawing on a tablet on its side too, moving nothing", async () => {
    layOut(TABLET);
    const user = userEvent.setup();
    await open(user);
    const before = box();
    clickPart();
    const after = box();
    expect([after[0], after[1], after[3]]).toEqual([before[0], before[1], before[3]]);
    expect(after[2] / 446).toBeCloseTo(before[2] / 742, 6);
  });

  it("opens under the drawing on an upright tablet, moving nothing", async () => {
    layOut(UPRIGHT);
    const user = userEvent.setup();
    await open(user);
    const before = box();
    clickPart();
    const after = box();
    expect([after[0], after[1], after[2]]).toEqual([before[0], before[1], before[2]]);
    expect(after[3] / 448).toBeCloseTo(before[3] / 748, 6);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(box()).toEqual(before);
  });

  it("still shows the whole sling after the tablet is turned, with the panel closed or open", async () => {
    layOut(UPRIGHT);
    const user = userEvent.setup();
    await open(user);
    // what is drawn, wide enough to be cut off on its side at the size it has upright
    const drawn = { x: 10, y: 60, width: 580, height: 380 };
    const proto = SVGElement.prototype as unknown as { getBBox?: () => typeof drawn };
    proto.getBBox = () => drawn;
    try {
      const whole = () => {
        const [x, y, w, h] = box();
        return x <= drawn.x && y <= drawn.y && x + w >= drawn.x + drawn.width && y + h >= drawn.y + drawn.height;
      };
      for (const panel of [false, true]) {
        if (panel) clickPart();
        await user.keyboard("{Control>}0{/Control}");
        expect(whole()).toBe(true);
        turn(TABLET);
        expect(whole()).toBe(true);
        turn(UPRIGHT);
        expect(whole()).toBe(true);
      }
    } finally { delete proto.getBBox; }
  });

  it("keeps no room for the panel on a phone, where it opens below", async () => {
    layOut(PHONE);
    const user = userEvent.setup();
    await open(user);
    const before = box();
    clickPart();
    expect(details()).toBeTruthy();
    expect(box()).toEqual(before);
    // the drawing area is in the middle of the whole width
    expect(before[0] + before[2] / 2).toBeCloseTo(CANVAS.width / 2, 0);
  });
});

describe("dragging in Custom only moves (#100)", () => {
  /** C&C's sling: 4-leg chain on a masterlink assembly, two legs of 0.8 m and two of 3 m, hooks at the bottom. */
  const client: Spec = { ...SAMPLE_SPECS.altechA, rope: { ...SAMPLE_SPECS.altechA.rope, material: "chain", size: 8 }, top: end("none", "hammerlock", "8"), bottoms: [end("none", "hook", "8")], head: "assembly", lengths: [0.8, 3, 3, 0.8] };
  const LENGTHS = [0.8, 3, 3, 0.8];
  const graph = () => latest.drawing!.graph;
  const lengths = () => graph().legs.map((l) => l.length);
  const bottom = (i: number) => anchorPoint(graph(), graph().legs[i]!.b);
  const canUndo = () => !(screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement).disabled;
  const svg = () => screen.getByRole("group", { name: "Sling drawing" });
  const chain = (i: number) => svg().querySelectorAll(".pd-hit--line")[i]!;
  /** A leg's bottom end, its hook. */
  const hook = (i: number) => svg().querySelectorAll(".pd-endhit")[i * 2 + 1]!;
  const ring = () => svg().querySelector(".pd-part")!;
  /** Press at 100,100, move through these offsets, and let go. With no layout, a pixel is a drawing unit. */
  const drag = (el: Element, moves: [number, number][], pointerType = "mouse") => {
    const at = ([x, y]: [number, number]) => ({ pointerId: 1, pointerType, clientX: 100 + x, clientY: 100 + y });
    fireEvent.pointerDown(el, at([0, 0]));
    for (const m of moves) fireEvent.pointerMove(svg(), at(m));
    fireEvent.pointerUp(svg(), at(moves.at(-1) ?? [0, 0]));
  };
  const open = async (spec: Spec = client) => {
    const user = userEvent.setup();
    render(<Harness start={finishedGuided(spec, "1 set")} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    return user;
  };

  it("changes nothing on a click or a small move on a hook, a chain or a masterlink, and only selects", async () => {
    await open();
    const before = graph();
    for (const el of [() => hook(0), () => hook(1), () => chain(0), ring]) {
      drag(el(), []);
      drag(el(), [[2, 1], [3, 0]]);
      expect(graph()).toEqual(before);
    }
    drag(hook(0), [[3, 0]]);
    expect(lengths()).toEqual(LENGTHS);
    expect(canUndo()).toBe(false);
    expect(within(details()!).getByRole("heading", { name: "Leg 1, bottom end" })).toBeTruthy();
  });

  it("allows a finger 10 px before a press becomes a drag, a mouse 4 px", async () => {
    await open();
    const x = bottom(2).x;
    drag(chain(2), [[9, 0]], "touch");
    expect(bottom(2).x).toBe(x);
    // counted from where the press became a drag: no jump
    drag(chain(2), [[30, 0]], "touch");
    expect(bottom(2).x).toBe(x + 20);
    drag(chain(1), [[-24, 0]], "mouse");
    expect(bottom(1).x).toBe(235 - 20);
  });

  it("swings a leg sideways with its length unchanged, however unsteady the hand, as one step to undo", async () => {
    const user = await open();
    const before = graph();
    for (const el of [() => chain(2), () => hook(2), () => chain(0), () => hook(3)]) {
      drag(el(), [[20, 6], [40, -9], [64, 14]]);
      expect(lengths()).toEqual(LENGTHS);
      expect(graph()).not.toEqual(before);
      await user.click(screen.getByRole("button", { name: "Undo" }));
      expect(graph()).toEqual(before);
      expect(canUndo()).toBe(false);
    }
    // the others stay where they were, and the leg's bottom stays level
    const was = before.legs;
    drag(chain(2), [[64, 30]]);
    expect(bottom(2).y).toBe((was[2]!.b as { y: number }).y);
    expect(graph().legs.filter((_, i) => i !== 2)).toEqual(was.filter((_, i) => i !== 2));
  });

  it("shows the length unchanged beside a leg while it swings", async () => {
    await open();
    fireEvent.pointerDown(chain(2), { pointerId: 1, clientX: 100, clientY: 100 });
    expect(svg().querySelector(".pd-pull-len")).toBeNull();
    fireEvent.pointerMove(svg(), { pointerId: 1, clientX: 140, clientY: 100 });
    expect(svg().querySelector(".pd-pull-len")!.textContent).toBe("3 mtr");
    fireEvent.pointerUp(svg(), { pointerId: 1 });
    expect(svg().querySelector(".pd-pull-len")).toBeNull();
  });

  it("lights up what a press would move, closes the hand while it is held, and marks where the leg was", async () => {
    await open();
    const leg = () => svg().querySelectorAll(".pd-leg")[2]!;
    fireEvent.pointerMove(chain(2), { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 100 });
    expect(leg().classList.contains("is-hover")).toBe(true);
    fireEvent.pointerDown(chain(2), { pointerId: 1, clientX: 100, clientY: 100 });
    expect(svg().classList.contains("is-held--move")).toBe(true);
    const dims = svg().querySelectorAll(".pd-dim__line").length;
    fireEvent.pointerMove(svg(), { pointerId: 1, clientX: 140, clientY: 100 });
    await waitFor(() => expect(svg().querySelector(".pd-drag__was")).toBeTruthy());
    // its length is shown once, on the leg
    expect(svg().querySelectorAll(".pd-dim__line").length).toBe(dims - 1);
    fireEvent.pointerUp(svg(), { pointerId: 1 });
    expect(svg().classList.contains("is-held")).toBe(false);
    expect(svg().querySelector(".pd-drag")).toBeNull();
    fireEvent.pointerMove(svg(), { pointerId: 1, pointerType: "mouse", clientX: 5, clientY: 5 });
    expect(leg().classList.contains("is-hover")).toBe(false);
  });

  it("keeps what a drag did when the browser takes the pointer away", async () => {
    await open();
    const x = bottom(2).x;
    fireEvent.pointerDown(chain(2), { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(svg(), { pointerId: 1, clientX: 144, clientY: 100 });
    fireEvent.pointerCancel(svg(), { pointerId: 1 });
    expect(bottom(2).x).toBe(x + 40);
    expect(lengths()).toEqual(LENGTHS);
  });

  it("changes a length by dragging its arrow, but not by a click on it", async () => {
    await open();
    const arrow = () => screen.getByRole("slider", { name: "Leg 2 length" });
    drag(arrow(), [[0, -3]]);
    expect(canUndo()).toBe(false);
    const others = graph().legs.filter((_, i) => i !== 1);
    drag(arrow(), [[0, -40]]);
    expect(lengths()[1]).toBeLessThan(3);
    expect(graph().legs.filter((_, i) => i !== 1)).toEqual(others);
  });

  it("moves a leg with the arrow keys, a run being one step to undo", async () => {
    const user = await open();
    const before = graph(), x = bottom(2).x, y = bottom(2).y;
    drag(chain(2), []);
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(bottom(2)).toEqual({ x: x + 20, y });
    // a leg on a masterlink only swings: up and down do nothing
    await user.keyboard("{ArrowLeft}{ArrowUp}{ArrowDown}");
    expect(bottom(2)).toEqual({ x: x + 10, y });
    expect(lengths()).toEqual(LENGTHS);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(graph()).toEqual(before);
  });

  it("moves a masterlink with its legs, by dragging or the keys", async () => {
    const user = await open();
    const x = bottom(1).x, y = bottom(1).y;
    drag(ring(), [[24, 0]]);
    expect(bottom(1)).toEqual({ x: x + 20, y });
    await user.click(document.body);
    await user.keyboard("{ArrowDown}{ArrowLeft}");
    expect(bottom(1)).toEqual({ x: x + 10, y: y + 10 });
    expect(graph().nodes[0]).toMatchObject({ x: 310, y: 80 });
    expect(lengths()).toEqual(LENGTHS);
  });

  it("leaves the arrow keys to a field and to a length arrow", async () => {
    const user = await open();
    drag(chain(1), []);
    const before = bottom(1);
    within(details()!).getByLabelText("Finished length (m)").focus();
    await user.keyboard("{ArrowLeft}{ArrowRight}");
    expect(bottom(1)).toEqual(before);
    screen.getByRole("slider", { name: "Leg 3 length" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(lengths()).toEqual([0.8, 3, 3.5, 0.8]);
  });

  it("changes a length 0.1 m at a time with − and +, moving no other leg", async () => {
    const user = await open();
    drag(chain(1), []);
    const others = graph().legs.filter((_, i) => i !== 1);
    await user.click(within(details()!).getByRole("button", { name: "0.1 m shorter" }));
    await user.click(within(details()!).getByRole("button", { name: "0.1 m shorter" }));
    await user.click(within(details()!).getByRole("button", { name: "0.1 m longer" }));
    expect(lengths()).toEqual([0.8, 2.9, 3, 0.8]);
    expect(graph().legs.filter((_, i) => i !== 1)).toEqual(others);
    expect(screen.queryByText("Drawing made smaller to fit.", { selector: ".cust__hint" })).toBeNull();
  });

  it("says when a length too long for the drawing makes the rest smaller", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: /^Leg 2 length 3 m/ }));
    await user.keyboard("{Control>}a{/Control}6{Enter}");
    expect(lengths()).toEqual([0.8, 6, 3, 0.8]);
    expect(screen.getByText("Drawing made smaller to fit.", { selector: ".cust__hint" })).toBeTruthy();
  });

  it("drags the selected leg though another is nearer the pointer, while a click selects the nearest", async () => {
    // a drawing laid out one unit to the pixel, so where the pointer is counts
    const proto = SVGElement.prototype as unknown as { getScreenCTM?: () => unknown };
    const g = globalThis as { DOMPoint?: unknown }, had = g.DOMPoint;
    proto.getScreenCTM = () => ({ a: 1, inverse: () => null });
    g.DOMPoint = class { constructor(public x: number, public y: number) {} matrixTransform() { return this; } };
    try {
      await open();
      // near the assembly's right link, where legs 3 and 4 both hang: 283/317,142 are the links
      const press = (x: number, y: number, to?: [number, number]) => {
        fireEvent.pointerDown(chain(3), { pointerId: 1, clientX: x, clientY: y });
        if (to) fireEvent.pointerMove(svg(), { pointerId: 1, clientX: to[0], clientY: to[1] });
        fireEvent.pointerUp(svg(), { pointerId: 1, clientX: x, clientY: y });
      };
      const [x3, x4] = [bottom(2).x, bottom(3).x];
      press(365, 355); // leg 3's hook
      expect(within(details()!).getByRole("heading", { name: "Leg 3, bottom end" })).toBeTruthy();
      press(326, 146, [370, 146]); // nearer leg 4, but leg 3 is selected
      expect(bottom(2).x).toBe(x3 + 100); // held near its top, the bottom swings further than the hand
      expect(bottom(3).x).toBe(x4);
      press(328, 146);
      expect(within(details()!).getByRole("heading", { name: "Leg 4, top end" })).toBeTruthy();
    } finally { delete proto.getScreenCTM; g.DOMPoint = had; }
  });
});
