// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { SlingDraft } from "../../shared/fw";
import { description, layout, SAMPLE_SPECS, type Spec } from "../../shared/sling";
import { ConfirmProvider } from "../ui/aria";
import { SlingEditor } from "./SlingEditor";

// jsdom has no CSS.escape, which React Aria's dialog reads; browsers all have it.
globalThis.CSS ??= {} as typeof CSS;
CSS.escape ??= (s: string) => s.replace(/[^\w-]/g, (c) => `\\${c}`);

function Harness({ start = { description: "", quantity: "" }, line = false }: { start?: SlingDraft; line?: boolean }) {
  const [sling, setSling] = useState<SlingDraft>(start);
  return (
    <ConfirmProvider>
      <SlingEditor label="Sling A" sling={sling} onChange={setSling}>
        {line && <input aria-label="Line" value={sling.description} onChange={(e) => setSling({ ...sling, description: e.target.value })} />}
        <p data-testid="description">{sling.description}</p>
        <p data-testid="finished">{sling.drawing?.finished ? "finished" : "not finished"}</p>
      </SlingEditor>
    </ConfirmProvider>
  );
}

const stampsOf = () =>
  within(within(screen.getByRole("region", { name: "Sling A" })).getByRole("list", { name: "Sling A so far" }))
    .getAllByRole("listitem").map((li) => li.textContent);
/** A sling with no drawing first asks how to draw it. */
const pickGuided = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: /^Guided/ }));
/** Next is labelled with the step it goes to ("Next: Bottom end"). */
const nextButton = () => screen.getByRole("button", { name: /^Next/ });
const materialRows = () => within(screen.getByRole("region", { name: "Materials" })).getAllByRole("row").map((r) => r.textContent);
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
/** Click Next, keeping every answer, until the named question (or the Finish button) shows. */
async function nextUntil(user: User, question: string | "Finish") {
  const there = () => (question === "Finish" ? screen.queryByRole("button", { name: "Finish drawing" }) : screen.queryByRole("heading", { name: question }));
  for (let i = 0; i < 10 && !there(); i++) {
    // the size has no usual value: pick the one the sample FWs use, as a requestor would
    if (screen.queryByText("Pick a size to go on")) await pick(user, "Size", "20");
    await user.click(nextButton());
  }
  expect(there()).toBeTruthy();
}

afterEach(cleanup);

describe("Guided step row and Back / Next", () => {
  it("opens the next step on the row once this one is answered, and names the step Back goes to", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    const size = () => screen.getByRole("button", { name: "Step 3: Size" });
    const top = () => screen.getByRole("button", { name: /^Step 4:/ });
    // the size has no usual value, so the step after it stays shut until one is picked
    expect((top() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Back: Wire or chain" })).toBeTruthy();
    await pick(user, "Size", "20");
    expect((top() as HTMLButtonElement).disabled).toBe(false);
    await user.click(top());
    expect(screen.getByRole("heading", { name: "What's on the top end?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back: Size" })).toBeTruthy();
    expect(size()).toBeTruthy();
  });
});

describe("Guided drawing of a 1-leg wire sling", () => {
  it("walks the questions and ends with the tag stamps and materials for Singmar", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);

    // nothing answered yet, so nothing stamped
    expect(screen.queryByRole("list", { name: "Sling A so far" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Size", "20");
    expect(nextButton().textContent).toBe("Next: Top end");
    await user.click(nextButton());
    // thimble eyes at both ends are already chosen; keep them. Each end is its own question.
    expect(screen.getByRole("heading", { name: "What's on the top end?" })).toBeTruthy();
    await user.click(nextButton());
    expect(screen.getByRole("heading", { name: "What's on the bottom end?" })).toBeTruthy();
    await user.click(nextButton());
    // nothing on the ends
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Finished length in metres"), "4");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), "2");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));

    const tag = screen.getByRole("region", { name: "Sling A" });
    expect(within(tag).getByText("Wire")).toBeTruthy();
    expect(within(tag).getByText("Drawn")).toBeTruthy();
    expect(stampsOf()).toEqual(["20mm 6x24 FC", "1 leg", "4 m", "Qty 2 lengths"]);
    expect(materialRows()).toEqual([
      "Wire rope, 20mm thick (6x24 FC galv)1 leg × 4 m, × 2 lengths, measured end to end8 m total",
      "Thimble 20mm (JIS)4",
      "Ferrule 20mm aluminium4",
    ]);
    expect(screen.getByTestId("description").textContent).toBe("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr");
  });
});

describe("Guided drawing of a 4-leg chain sling (Altech B)", () => {
  it("walks the questions with per-leg hooks and ends with the right stamps, materials and description", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);

    await user.click(screen.getByRole("button", { name: "4 legs" }));
    await user.click(screen.getByRole("button", { name: /Chain/ }));

    // alloy chain is the only chain: the step asks the size, no grade (#46)
    expect(screen.getByRole("heading", { name: "Chain size" })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Grade" })).toBeNull();
    await pick(user, "Size", "16");
    await user.click(nextButton());

    // a masterlink assembly is the usual head for 4 legs, joined with a hammerlock of the chain size:
    // shown as "Usual", not as picked, until someone answers
    const assembly = screen.getByRole("button", { name: /^Masterlink assembly/ });
    expect(assembly.textContent).toContain("Usual for 4 legs");
    expect(assembly.getAttribute("aria-pressed")).toBe("false");
    // 38mm isn't on the masterlink list (16B7 to 38B7), so it goes in as not stock
    await pick(user, "Masterlink assembly size", "38");
    expect(nextButton().textContent).toBe("Next: Joined with");
    await user.click(nextButton());
    expect(screen.getByRole("heading", { name: "What joins each chain leg to the masterlink assembly?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Hammerlock/ }).textContent).toContain("Usual");
    expect((screen.getByRole("combobox", { name: "Hammerlock size" }) as HTMLInputElement).value).toBe("16mm");
    await user.type(screen.getByLabelText("Hammerlock type code"), "+ 3 link");
    await user.click(nextButton());

    // no shortening clutch is the usual answer (#56)
    expect(screen.getByRole("heading", { name: "Shortening clutch?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^No/ }).textContent).toContain("Usual");
    await user.click(nextButton());

    // hooks below, their type not picked: nothing is preselected (#54), and Next points it out
    expect(screen.getByRole("button", { name: /^Hook/ }).textContent).toContain("Usual");
    await user.click(nextButton());
    expect(screen.getByText("Legs 1-4: the hook has no type.")).toBeTruthy();
    // grab hooks on the left legs only, safety clevis hooks on the right; both are sized in mm, so they stay at 16mm
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    for (const i of [1, 2]) {
      await pick(user, `Leg ${i} type`, "Clevis grab hook");
      await user.click(screen.getByLabelText(`Leg ${i} type code`));
      await user.paste("(LHS)"); // the hammerlock's code above is typed key by key
    }
    for (const i of [3, 4]) await pick(user, `Leg ${i} type`, "Safety clevis Bk hook");
    expect(screen.queryByText(/has no type/)).toBeNull();
    expect((screen.getByRole("combobox", { name: "Leg 3 size" }) as HTMLInputElement).value).toBe("16mm");
    await user.click(nextButton());

    await user.type(screen.getByLabelText("Finished length in metres"), "6");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), "1");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));

    const tag = screen.getByRole("region", { name: "Sling A" });
    expect(within(tag).getByText("Chain")).toBeTruthy();
    expect(within(tag).getByText("Drawn")).toBeTruthy();
    expect(stampsOf()).toEqual(["16mm Alloy", "4 legs", "6 m", "Qty 1 set"]);
    expect(screen.getByText("16mm × 6 mtr")).toBeTruthy();
    expect(materialRows()).toEqual([
      "Chain, 16mm thick (alloy)4 legs × 6 m, chain only, without fittings24 m total",
      "Masterlink assembly 38mmNot on list1",
      "Hammerlock 16mm + 3 link4",
      "Clevis grab hook 16mm (LHS)2",
      "Safety clevis Bk hook 16mm2",
    ]);
    // part, type, size, Type code (#54)
    expect(screen.getByTestId("description").textContent).toBe(
      "4-leg 16mm alloy chain, 38mm masterlink assembly, 16mm hammerlock + 3 link, legs 1-2 clevis grab hook 16mm (LHS), legs 3-4 safety clevis Bk hook 16mm, 6 mtr",
    );
  }, 60_000); // about 30 clicks and entries in one test: well inside the usual limit, but not on a busy machine
});

describe("Starting a sling", () => {
  it("asks Guided or Custom first; Guided opens on Legs, with nothing stamped and nothing saved yet", async () => {
    const user = userEvent.setup();
    let saved = 0;
    function Spy() {
      const [sling, setSling] = useState<SlingDraft>({ description: "", quantity: "" });
      return <ConfirmProvider><SlingEditor label="Sling A" sling={sling} onChange={(s) => { saved++; setSling(s); }} /></ConfirmProvider>;
    }
    render(<Spy />);
    expect(screen.getByRole("heading", { name: "How do you want to draw this sling?" })).toBeTruthy();
    const custom = screen.getByRole("button", { name: /Custom/ });
    expect(custom).toHaveProperty("disabled", false);
    expect(screen.queryByRole("heading", { name: "How many legs?" })).toBeNull();
    await pickGuided(user);
    expect(screen.getByRole("heading", { name: "How many legs?" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Sling A so far" })).toBeNull();
    expect(screen.getByText("Not drawn yet")).toBeTruthy();
    expect(saved).toBe(0);
  });

  it("shows the drawing from Wire rope or chain on, with the legs just picked", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await pickGuided(user);
    expect(container.querySelector(".guided__preview")).toBeNull();
    await user.click(screen.getByRole("button", { name: "4 legs" }));
    expect(screen.getByRole("heading", { name: "Wire rope or chain?" })).toBeTruthy();
    const preview = container.querySelector(".guided__preview");
    expect(preview).not.toBeNull();
    expect(preview!.querySelectorAll(".pd-leg")).toHaveLength(4);
  });

  it("keeps a description someone wrote and the quantity they typed", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "26mm x 6 mtr, 500mm soft eye both ends", quantity: "4 lengths" }} />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "6");
    await user.click(nextButton());
    expect((screen.getByLabelText("Quantity") as HTMLInputElement).value).toBe("4");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toBe("26mm x 6 mtr, 500mm soft eye both ends");
    expect(stampsOf()).toContain("Qty 4 lengths");
  });

  it("rewrites a description Guided wrote when the answers change", async () => {
    const user = userEvent.setup();
    const singmar = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: description(singmar), quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Size", "10");
    await nextUntil(user, "Finish");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toMatch(/^10mm/);
  });
});

describe("Wire ends", () => {
  it("offers the common ends first, and the rest behind More ends", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "What's on the top end?");
    const ends = () => within(screen.getByRole("group", { name: "Top end" })).getAllByRole("button").map((b) => b.querySelector(".ui-choice__title")?.textContent);
    expect(ends()).toEqual(["Thimble eye", "Soft eye", "Solid thimble", "Plain"]);
    await user.click(screen.getByRole("button", { name: "More ends…" }));
    expect(ends()).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "Closed spelter socket" }));
    expect(screen.queryByRole("button", { name: "More ends…" })).toBeNull();
    // the bottom end is its own question
    await user.click(nextButton());
    expect(screen.getByRole("heading", { name: "What's on the bottom end?" })).toBeTruthy();
  });
});

describe("Keyboard", () => {
  it("goes to the next question when Enter is pressed in a field", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "4{Enter}");
    expect(screen.getByRole("heading", { name: "How many?" })).toBeTruthy();
  });
});

describe("Step rail", () => {
  it("goes back to a finished step, and future steps can't be jumped to", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "2 legs" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));

    expect(screen.getByRole("button", { name: /Step 5:/ })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: "Step 1: Legs" }));
    expect(screen.getByRole("heading", { name: "How many legs?" })).toBeTruthy();
    // the earlier answer is kept
    expect(screen.getByRole("button", { name: "2 legs" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Change answers", () => {
  const holeeA = SAMPLE_SPECS.holeeA;
  const custom: SlingDraft = {
    description: "", quantity: "1 set",
    drawing: { source: "custom", spec: holeeA, graph: { ...layout(holeeA), legs: layout(holeeA).legs.slice(0, 3) }, finished: true },
  };

  it("asks before discarding changes made in Custom, and keeps them on Cancel", async () => {
    const user = userEvent.setup();
    render(<Harness start={custom} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(/The quantity stays, and so do lengths if the legs are the same\. Other changes you made in Custom are lost\./)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Change answers" })).toBeTruthy();
  });

  it("redraws from the answers once confirmed", async () => {
    const user = userEvent.setup();
    render(<Harness start={custom} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /Discard/ }));
    await user.click(screen.getByRole("button", { name: "Step 1: Legs" }));
    expect(screen.getByRole("heading", { name: "How many legs?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "4 legs" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("recounts the quantity in sets when a 1-leg sling becomes a 4-leg one", async () => {
    const user = userEvent.setup();
    const singmar = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: "", quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    expect(screen.getByRole("heading", { name: "How many legs?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "4 legs" }));
    expect(stampsOf()).toContain("Qty 2 sets");
  });

  it("keeps every step open and every stamp, so one answer can be changed and the sling finished again", async () => {
    const user = userEvent.setup();
    const singmar = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: "", quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    expect(stampsOf()).toEqual(["20mm 6x24 FC", "1 leg", "4 m", "Qty 2 lengths"]);
    // answers already given show as picked, not as "Usual"
    expect(screen.getByRole("button", { name: "1 leg" }).getAttribute("aria-pressed")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Step 7: Length" }));
    expect(screen.getByRole("heading", { name: "Finished length" })).toBeTruthy();
    await user.clear(screen.getByLabelText("Finished length in metres"));
    await user.type(screen.getByLabelText("Finished length in metres"), "5");
    await user.click(screen.getByRole("button", { name: "Step 8: Quantity" }));
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(stampsOf()).toEqual(["20mm 6x24 FC", "1 leg", "5 m", "Qty 2 lengths"]);
  });

  // Saving or printing mid-change must not lose the drawing: the printed FW leaves out an unfinished Guided drawing.
  it("keeps the sling finished while answers change, with a description Guided wrote kept up to date", async () => {
    const user = userEvent.setup();
    const singmar = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: description(singmar), quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    expect(screen.getByTestId("finished").textContent).toBe("finished");
    await user.click(screen.getByRole("button", { name: "Step 7: Length" }));
    await user.clear(screen.getByLabelText("Finished length in metres"));
    await user.type(screen.getByLabelText("Finished length in metres"), "5");
    // not finished again yet, but what would save and print already matches the answers
    expect(screen.getByRole("button", { name: /^Next/ })).toBeTruthy();
    expect(screen.getByTestId("finished").textContent).toBe("finished");
    expect(screen.getByTestId("description").textContent).toBe(description({ ...singmar, lengths: singmar.lengths.map(() => 5) }));
  });

  it("keeps a description Guided wrote up to date when it was saved with its length rounded", async () => {
    const user = userEvent.setup();
    const spec = { ...SAMPLE_SPECS.singmar, lengths: [10.75] };
    const saved = description(spec).replace(/[\d.]+ mtr$/, "10.8 mtr");
    render(<Harness start={{ description: saved, quantity: "2 lengths", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: "Step 7: Length" }));
    await user.clear(screen.getByLabelText("Finished length in metres"));
    await user.type(screen.getByLabelText("Finished length in metres"), "5");
    expect(screen.getByTestId("description").textContent).toMatch(/, 5 mtr$/);
  });

  it("keeps a description Guided wrote up to date when a stray space was typed after it (#95)", async () => {
    const user = userEvent.setup();
    const spec = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: `${description(spec)} `, quantity: "2 lengths", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: /^Step 3:/ }));
    await pick(user, "Size", "24");
    expect(screen.getByTestId("description").textContent).toMatch(/^24mm /);
  });

  it("keeps a line typed after Finish through Start again and a second Finish (#95)", async () => {
    const user = userEvent.setup();
    const spec = SAMPLE_SPECS.singmar;
    render(<Harness line start={{ description: description(spec), quantity: "2 lengths", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await nextUntil(user, "Finish");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    await user.clear(screen.getByLabelText("Line"));
    await user.type(screen.getByLabelText("Line"), "Tag in red");
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await user.click(screen.getByRole("button", { name: "Start again" }));
    await user.click(await screen.findByRole("button", { name: "Clear drawing" }));
    await pickGuided(user);
    // the new sling starts at the first question, with nothing answered yet
    expect(screen.getByRole("heading", { name: "How many legs?" })).toBeTruthy();
    expect((screen.getByRole("button", { name: /^Step 3:/ }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "2 legs" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "Finish");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toBe("Tag in red");
  });

  it("keeps a hand-written description while answers change", async () => {
    const user = userEvent.setup();
    const singmar = SAMPLE_SPECS.singmar;
    render(<Harness start={{ description: "Spare for Jurong yard", quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: "Step 7: Length" }));
    await user.clear(screen.getByLabelText("Finished length in metres"));
    await user.type(screen.getByLabelText("Finished length in metres"), "5");
    expect(screen.getByTestId("description").textContent).toBe("Spare for Jurong yard");
    await user.click(screen.getByRole("button", { name: "Step 8: Quantity" }));
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toBe("Spare for Jurong yard");
  });

  it("doesn't ask for a sling drawn only in Guided", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ ...custom, drawing: { source: "guided", spec: holeeA, graph: layout(holeeA), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByRole("list", { name: "Steps" })).toBeTruthy();
  });

  it("reopens on the step of the first Check, with every step still ticked and clickable", async () => {
    const user = userEvent.setup();
    const s = { ...SAMPLE_SPECS.altechB, headSize: "" };
    render(<Harness start={{ description: "", quantity: "1 set", drawing: { source: "guided", spec: s, graph: layout(s), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    expect(screen.getByRole("heading", { name: "What joins the legs at the top?" })).toBeTruthy();
    for (const b of within(screen.getByRole("list", { name: "Steps" })).getAllByRole("button")) expect(b).toHaveProperty("disabled", false);
    await user.click(screen.getByRole("button", { name: "Step 9: Quantity" }));
    expect(screen.getByRole("button", { name: "Finish drawing" })).toBeTruthy();
  });
});

describe("The quantity typed in Custom, after Change answers (#133)", () => {
  const altech = SAMPLE_SPECS.altechA; // 4 legs, "2 sets" in its answers
  const typed = (quantity: string, spec: Spec = altech): SlingDraft =>
    ({ description: "", quantity, drawing: { source: "custom", spec, graph: layout(spec), finished: true } });
  const changeAnswers = async (user: User, start: SlingDraft) => {
    render(<Harness start={start} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(await screen.findByRole("button", { name: "Discard Custom changes" }));
    await user.click(screen.getByRole("button", { name: "Step 1: Legs" }));
  };

  it.each([
    ["5 sets", "4 legs", "5 sets"],
    ["5 sets", "3 legs", "5 sets"],
    ["5 sets", "1 leg", "5 lengths"],
    ["1 set", "1 leg", "1 length"],
    ["5", "4 legs", "5"],
    ["as needed", "4 legs", "as needed"],
    ["as needed", "1 leg", "as needed"],
  ])("%s, picking %s: %s", async (quantity, legs, after) => {
    const user = userEvent.setup();
    await changeAnswers(user, typed(quantity));
    await user.click(screen.getByRole("button", { name: legs }));
    expect(stampsOf()).toContain(`Qty ${after}`);
  });

  it("stays when the unit is changed on the Materials list", async () => {
    const user = userEvent.setup();
    await changeAnswers(user, typed("5 sets"));
    await nextUntil(user, "Finish");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Counted in" }), "lengths");
    expect(stampsOf()).toContain("Qty 5 lengths");
  });
});

describe("Rule notes", () => {
  it("shows notes beside the Top question, and the hammerlock Suggestion's Fix adds it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "4 legs" }));
    await user.click(screen.getByRole("button", { name: /Chain/ }));
    await pick(user, "Size", "16");
    await user.click(nextButton());

    // notes wait for Next: the first press shows them and stays, the second goes on
    expect(screen.queryByText("The masterlink assembly has no size.")).toBeNull();
    await user.click(nextButton());
    expect(screen.getByText("The masterlink assembly has no size.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What joins the legs at the top?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Next: Joined with" }));
    await user.click(screen.getByRole("button", { name: "Nothing" }));
    expect(screen.queryByText(/Join the chain/)).toBeNull();
    await user.click(nextButton());
    expect(screen.getByText("Join the chain to the masterlink assembly with a 16mm hammerlock.")).toBeTruthy();
    // notes about other questions wait for those questions
    expect(screen.queryByText("Enter the quantity.")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add 16mm hammerlock" }));
    expect(screen.queryByText(/Join the chain/)).toBeNull();
    expect(screen.getByRole("button", { name: /^Hammerlock/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("lists notes under the materials of a finished sling, on screen only, and a Fix corrects the size", async () => {
    const user = userEvent.setup();
    const s = { ...SAMPLE_SPECS.altechB, bottoms: SAMPLE_SPECS.altechB.bottoms.map((b, i) => (i === 2 ? { ...b, fittingSize: "13" } : b)) };
    render(<Harness start={{ description: "", quantity: "1 set", drawing: { source: "guided", spec: s, graph: layout(s), finished: true } }} />);

    const notes = screen.getByRole("region", { name: "Notes" });
    expect(notes.closest(".no-print")).not.toBeNull();
    expect(within(notes).getByText("Leg 3: the clevis hook is 13mm but the chain is 16mm.")).toBeTruthy();
    await user.click(within(notes).getByRole("button", { name: "Make it 16mm" }));
    expect(screen.queryByText(/13mm/)).toBeNull();
    expect(materialRows()).toContain("Clevis hook 16mm Bk2");
  });
});

describe("Finished sling", () => {
  const singmar = SAMPLE_SPECS.singmar;
  const done = (over: Partial<SlingDraft> = {}): SlingDraft => ({
    description: "", quantity: "", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true }, ...over,
  });

  it("takes the quantity on the Materials list, and the Check about it clears", async () => {
    const user = userEvent.setup();
    render(<Harness start={done()} />);
    expect(screen.getByText("Enter the quantity.")).toBeTruthy();
    const materials = screen.getByRole("region", { name: "Materials" });
    await user.type(within(materials).getByRole("spinbutton", { name: "Quantity" }), "3");
    expect(within(materials).getByText("for 3 lengths")).toBeTruthy();
    expect(screen.queryByText("Enter the quantity.")).toBeNull();
    expect(stampsOf()).toContain("Qty 3 lengths");
  });

  it("links a Check with no Fix to its question", async () => {
    const user = userEvent.setup();
    const s = { ...singmar, lengths: [0] };
    render(<Harness start={done({ quantity: "2 lengths", drawing: { source: "guided", spec: s, graph: layout(s), finished: true } })} />);
    await user.click(screen.getByRole("button", { name: "Go to Length" }));
    expect(screen.getByLabelText("Finished length in metres")).toBeTruthy();
  });

  it("keeps a description written before the sling was drawn", async () => {
    const user = userEvent.setup();
    render(<Harness start={{ description: "20mm (6x24 FC) galv, thimble eye both ends, 4 mtr", quantity: "2 lengths" }} />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "Finish");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toBe("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr");
  });

  it("keeps a hand-written description when Guided finishes again", async () => {
    const user = userEvent.setup();
    render(<Harness start={done({ quantity: "2 lengths", description: "Per customer drawing 4471" })} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: "Step 8: Quantity" }));
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByTestId("description").textContent).toBe("Per customer drawing 4471");
  });
});

describe("Part list pickers", () => {
  it("filter as you type, offer anything else as not stock, and flag it in the materials", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));

    const size = screen.getByRole("combobox", { name: "Size" });
    // a size has to be a number: other text isn't offered, and leaving the field puts the size back
    await user.clear(size);
    await user.type(size, "abc");
    expect(screen.queryByRole("option", { name: /not on list/ })).toBeNull();
    await user.click(document.body);
    // no size picked yet, so leaving the field leaves it empty, and Guided waits for one
    expect((size as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Pick a size to go on")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Next/ })).toBeNull();
    await user.clear(size);
    await user.type(size, "3");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["32mm", "36mm", "38mm", "Use “3mm” not on list"]);
    await user.type(size, "0");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Use “30mm” not on list"]);
    await user.click(screen.getByRole("option", { name: /Use “30mm”/ }));
    expect((size as HTMLInputElement).value).toBe("30mm");
    expect(screen.getByText("Not on list")).toBeTruthy();

    // a construction not on the list is not stock too, until a listed one is picked
    await pick(user, "Construction", "6x24");
    expect(screen.getAllByText("Not on list")).toHaveLength(2);
    await pick(user, "Construction", "6x24 FC");
    expect(screen.getAllByText("Not on list")).toHaveLength(1);

    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "4");
    await nextUntil(user, "How many?");
    await user.type(screen.getByLabelText("Quantity"), "2");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    const rope = materialRows().find((r) => r?.startsWith("Wire rope, 30mm thick (6x24 FC galv)"));
    expect(rope).toContain("Not on list");
    expect(materialRows().filter((r) => r?.includes("Not on list"))).toHaveLength(1);
  });
});

describe("Full screen", () => {
  const singmar = SAMPLE_SPECS.singmar;
  const finished: SlingDraft = { description: "", quantity: "2 lengths", drawing: { source: "guided", spec: singmar, graph: layout(singmar), finished: true } };
  /** The FW around the sling: the rest of the page, which full screen puts out of reach. */
  function OnFw({ start }: { start: SlingDraft }) {
    return (<><button type="button">Save</button><div className="sling"><Harness start={start} /></div></>);
  }
  const tag = () => screen.getByRole("region", { name: "Sling A" });
  const enter = (user: User) => user.click(screen.getByRole("button", { name: "Full screen Sling A" }));
  const exitButton = () => screen.getByRole("button", { name: /^Exit full screen/ });

  it("works for a finished sling: the rest of the FW is out of reach, and Exit returns focus to the button", async () => {
    const user = userEvent.setup();
    render(<OnFw start={finished} />);
    expect(screen.getByTestId("description")).toBeTruthy();
    await enter(user);
    expect(tag().classList.contains("is-full")).toBe(true);
    // the drawing and its materials fill the window; the FW's own fields stay behind
    expect(within(tag()).getByRole("region", { name: "Materials" })).toBeTruthy();
    expect(screen.queryByTestId("description")).toBeNull();
    // everything around the sling is inert, so focus can't leave it
    expect(screen.getByRole("button", { name: "Save" }).closest("[inert]")).toBeTruthy();
    expect(tag().closest("[inert]")).toBeNull();

    await user.click(exitButton());
    expect(tag().classList.contains("is-full")).toBe(false);
    expect(screen.getByRole("button", { name: "Save" }).closest("[inert]")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Full screen Sling A" }));
  });

  it("works on a Guided step, with Back and Next inside it, and Esc returns to the FW", async () => {
    const user = userEvent.setup();
    render(<OnFw start={{ description: "", quantity: "" }} />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await enter(user);
    // the pinned Back / Next bar moves inside the full-screen tag, so it can still be used
    expect(within(tag()).getByRole("navigation", { name: "Sling A steps" })).toBeTruthy();
    await user.click(within(tag()).getByRole("button", { name: /Wire rope/ }));
    expect(screen.getByRole("heading", { name: "Rope size and construction" })).toBeTruthy();

    await user.keyboard("{Escape}");
    expect(tag().classList.contains("is-full")).toBe(false);
    // still on the same question: nothing started over
    expect(screen.getByRole("heading", { name: "Rope size and construction" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Full screen Sling A" }));
  });

  it("Esc on an open part list only closes the list", async () => {
    const user = userEvent.setup();
    render(<OnFw start={{ description: "", quantity: "" }} />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await enter(user);
    await user.click(screen.getByRole("combobox", { name: "Construction" }));
    expect(screen.getByRole("listbox")).toBeTruthy();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(tag().classList.contains("is-full")).toBe(true);

    await user.keyboard("{Escape}");
    expect(tag().classList.contains("is-full")).toBe(false);
  });

  it("works in Custom; Esc while placing a part only cancels the placing", async () => {
    const user = userEvent.setup();
    render(<OnFw start={{ ...finished, drawing: { ...finished.drawing!, source: "custom" } }} />);
    await user.click(screen.getByRole("button", { name: "Edit in Custom" }));
    await enter(user);
    expect(within(tag()).getByRole("navigation", { name: "Sling A parts" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Masterlink" }));
    expect(screen.getByRole("button", { name: "Masterlink" }).getAttribute("aria-pressed")).toBe("true");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Masterlink" }).getAttribute("aria-pressed")).toBe("false");
    expect(tag().classList.contains("is-full")).toBe(true);

    await user.keyboard("{Escape}");
    expect(tag().classList.contains("is-full")).toBe(false);
    // Custom is still open, with its work
    expect(screen.getByRole("navigation", { name: "Sling A parts" })).toBeTruthy();
  });
});

describe("eye sizes on soft eyes in Guided (#51)", () => {
  /** Up to the top end of a 1-leg wire sling, or of a 2-leg one. */
  async function toTopEnd(user: User, legs: "1 leg" | "2 legs") {
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: legs }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Size", "26");
    await nextUntil(user, legs === "1 leg" ? "What's on the top end?" : "What's on the top end of each leg?");
  }

  it("draws Ho Lee B with 500mm soft eyes at both ends, and says so in its text and materials", async () => {
    const user = userEvent.setup();
    await toTopEnd(user, "1 leg");
    // asked only once soft eye is picked
    expect(screen.queryByLabelText("Top eye size in mm")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Soft eye/ }));
    await user.type(screen.getByLabelText("Top eye size in mm"), "500");
    await user.click(nextButton());
    expect(screen.queryByLabelText("Bottom eye size in mm")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Soft eye/ }));
    await user.type(screen.getByLabelText("Bottom eye size in mm"), "500");
    // the preview draws the eyes' dimensions as they are keyed in
    expect(screen.getAllByRole("group", { name: /^Eye 500mm/ })).toHaveLength(2);
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "6");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), "4");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));

    expect(screen.getByTestId("description").textContent).toBe("26mm (6x24 FC) galv, 500mm soft eye both ends, 6 mtr");
    expect(materialRows()[0]).toContain("measured end to end, 500mm soft eye both ends");
    expect(screen.getAllByRole("group", { name: /^Eye 500mm/ })).toHaveLength(2);
  });

  it("drops the size when the soft eye is changed to another end, and gives it back empty if soft eye is picked again", async () => {
    const user = userEvent.setup();
    await toTopEnd(user, "1 leg");
    await user.click(screen.getByRole("button", { name: /^Soft eye/ }));
    await user.type(screen.getByLabelText("Top eye size in mm"), "500");
    await user.click(screen.getByRole("button", { name: /^Thimble eye/ }));
    expect(screen.queryByLabelText("Top eye size in mm")).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Soft eye/ }));
    expect((screen.getByLabelText("Top eye size in mm") as HTMLInputElement).value).toBe("");
  });

  it("asks a bottom eye size per leg when the bottom ends differ per leg, only on legs with a soft eye", async () => {
    const user = userEvent.setup();
    await toTopEnd(user, "2 legs");
    await user.click(nextButton());
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    await user.selectOptions(screen.getByLabelText("Leg 1 bottom end"), "soft-eye");
    expect(screen.queryByLabelText("Leg 2 eye size in mm")).toBeNull();
    await user.type(screen.getByLabelText("Leg 1 eye size in mm"), "300");
    expect(screen.getAllByRole("group", { name: /^Eye 300mm, bottom end/ })).toHaveLength(1);
    // another end on leg 1 takes its size away
    await user.selectOptions(screen.getByLabelText("Leg 1 bottom end"), "plain");
    expect(screen.queryByRole("group", { name: /^Eye/ })).toBeNull();
  });

  it("copies one bottom eye size to every leg when the bottom ends are the same for every leg", async () => {
    const user = userEvent.setup();
    await toTopEnd(user, "2 legs");
    await user.click(nextButton());
    await user.click(screen.getByRole("button", { name: /^Soft eye/ }));
    await user.type(screen.getByLabelText("Bottom eye size in mm"), "400");
    expect(screen.getAllByRole("group", { name: /^Eye 400mm, bottom end/ })).toHaveLength(2);
  });
});

describe("clipped eyes in Guided (#55)", () => {
  it("draws a 16mm galv rope with clipped eyes and lists their clips and thimbles, no ferrules", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Size", "16");
    await nextUntil(user, "What's on the top end?");
    await user.click(screen.getByRole("button", { name: "More ends…" }));
    await user.click(screen.getByRole("button", { name: /^Clipped eye/ }));
    // 3 clips for 16mm rope (the clip table), their type and size from the rope
    expect((screen.getByLabelText("Top clips") as HTMLInputElement).value).toBe("3");
    expect((screen.getByRole("combobox", { name: "Top clip type" }) as HTMLInputElement).value).toBe("GALVD");
    expect((screen.getByRole("combobox", { name: "Top clip size" }) as HTMLInputElement).value).toBe("16mm");
    // the first Next shows the clipped-eye Check (#62) and stays; the next goes on
    await user.click(nextButton());
    expect(screen.getByText(/Clipped eye: not a standard lifting sling termination/)).toBeTruthy();
    await user.click(nextButton());
    await user.click(screen.getByRole("button", { name: "More ends…" }));
    await user.click(screen.getByRole("button", { name: /^Clipped eye/ }));
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "4");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), "1");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));

    expect(screen.getByTestId("description").textContent).toBe("16mm (6x24 FC) galv, clipped eye both ends, 4 mtr");
    const rows = materialRows();
    expect(rows).toContain("Thimble 16mm (JIS)2");
    expect(rows).toContain("Wire rope clip GALVD 16mm6");
    expect(rows.some((r) => r?.includes("Ferrule"))).toBe(false);
    expect(screen.getByText("16mm clipped eye: turn back about 305mm of rope for 3 clips (Crosby G-450).")).toBeTruthy();
  });

  it("gives S/S 304 rope S/S 304 clips, and counts the clips as changed", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Finish", "S/S 304");
    await pick(user, "Size", "16");
    await nextUntil(user, "What's on the top end?");
    await user.click(screen.getByRole("button", { name: "More ends…" }));
    await user.click(screen.getByRole("button", { name: /^Clipped eye/ }));
    expect((screen.getByRole("combobox", { name: "Top clip type" }) as HTMLInputElement).value).toBe("S/S 304");
    await user.clear(screen.getByLabelText("Top clips"));
    await user.type(screen.getByLabelText("Top clips"), "4");
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "4");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), "2");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    // 4 clips on the top eye, none below (a thimble eye there), times 2 lengths
    expect(materialRows()).toContain("Wire rope clip S/S 304 16mm8");
  });

  it("asks a clip count per leg when the bottom ends differ per leg", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "2 legs" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "What's on the bottom end?");
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    await user.selectOptions(screen.getByLabelText("Leg 2 bottom end"), "clipped-eye");
    expect(screen.queryByLabelText("Leg 1 clips")).toBeNull();
    // the default 20mm rope takes 4 clips (the clip table)
    expect((screen.getByLabelText("Leg 2 clips") as HTMLInputElement).value).toBe("4");
  });
});

describe("clips per eye by rope size in Guided (#61)", () => {
  it("checks too few clips on the top end's own step, and fixes them", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await pick(user, "Size", "20");
    await nextUntil(user, "What's on the top end?");
    await user.click(screen.getByRole("button", { name: "More ends…" }));
    await user.click(screen.getByRole("button", { name: /^Clipped eye/ }));
    expect((screen.getByLabelText("Top clips") as HTMLInputElement).value).toBe("4");
    await user.clear(screen.getByLabelText("Top clips"));
    await user.type(screen.getByLabelText("Top clips"), "3");
    // the first Next shows the Check and stays on the question
    await user.click(nextButton());
    expect(screen.getByText(/A 20mm clipped eye needs at least 4 clips \(Crosby G-450\)\./)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Make it 4 clips" }));
    expect((screen.getByLabelText("Top clips") as HTMLInputElement).value).toBe("4");
    expect(screen.queryByText(/needs at least/)).toBeNull();
  });
});

describe("shortening clutches in Guided (#56)", () => {
  /** A 2-leg 13mm chain sling, up to the clutch question. */
  async function toClutch(user: User) {
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "2 legs" }));
    await user.click(screen.getByRole("button", { name: /Chain/ }));
    await pick(user, "Size", "13");
    await nextUntil(user, "Shortening clutch?");
  }
  async function finishWith(user: User, qty: string) {
    await nextUntil(user, "Finished length");
    await user.type(screen.getByLabelText("Finished length in metres"), "2");
    await user.click(nextButton());
    await user.type(screen.getByLabelText("Quantity"), qty);
    await user.click(screen.getByRole("button", { name: /^Finish drawing/ }));
  }

  it("puts a clutch of the chain's size on both legs, and lists 4 for 2 sets", async () => {
    const user = userEvent.setup();
    await toClutch(user);
    await user.click(screen.getByRole("button", { name: /^Yes/ }));
    expect((screen.getByRole("combobox", { name: "Clutch size" }) as HTMLInputElement).value).toBe("13mm");
    expect(screen.getAllByRole("img", { name: /^Shortening clutch, leg/ })).toHaveLength(2);
    await finishWith(user, "2");
    expect(materialRows()).toContain("Shortening clutch 13mm4");
    expect(screen.getByTestId("description").textContent).toContain("13mm shortening clutch on each leg");
  });

  it("puts one on leg 1 only when it differs per leg", async () => {
    const user = userEvent.setup();
    await toClutch(user);
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    await user.selectOptions(screen.getByLabelText("Leg 1 shortening clutch"), "yes");
    expect(screen.getAllByRole("img", { name: /^Shortening clutch, leg/ })).toHaveLength(1);
    await finishWith(user, "1");
    expect(materialRows()).toContain("Shortening clutch 13mm1");
  });

  it("points out a clutch that isn't the chain's size, and fixes it", async () => {
    const user = userEvent.setup();
    await toClutch(user);
    await user.click(screen.getByRole("button", { name: /^Yes/ }));
    await pick(user, "Clutch size", "10");
    await user.click(nextButton());
    expect(screen.getByText("Legs 1-2: the shortening clutch is 10mm but the chain is 13mm.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Make it 13mm" }));
    expect((screen.getByRole("combobox", { name: "Clutch size" }) as HTMLInputElement).value).toBe("13mm");
  });

  it("opens the whole size list on a size that isn't on it, not only sizes containing it", async () => {
    const user = userEvent.setup();
    await toClutch(user);
    await user.click(screen.getByRole("button", { name: /^Yes/ }));
    await pick(user, "Clutch size", "6");
    expect(screen.getByText("Not on list")).toBeTruthy();
    await user.click(screen.getByRole("combobox", { name: "Clutch size" })); // the list opens on focus
    const options = within(screen.getByRole("listbox")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["8mm", "10mm", "13mm", "16mm", "19mm", "Use “6mm” not on list"]);
  });

  it("isn't asked on wire rope", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "2 legs" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await nextUntil(user, "Finish");
    expect(screen.queryByRole("button", { name: /Clutch/ })).toBeNull();
  });
});

describe("A finished sling with no size", () => {
  it("shows a Check when its rope is changed to chain and no size is picked, and the Check goes to Size", async () => {
    const user = userEvent.setup();
    const spec = SAMPLE_SPECS.altechA;
    render(<Harness start={{ description: description(spec), quantity: "2 sets", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
    await user.click(screen.getByRole("button", { name: "Step 2: Wire or chain" }));
    await user.click(screen.getByRole("button", { name: /^Chain/ }));
    await user.click(screen.getByRole("button", { name: "Step 9: Quantity" }));
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));
    expect(screen.getByText("Legs 1-4: the chain has no size.")).toBeTruthy();
    expect(materialRows()[0]).toContain("Chain, no size (alloy)");
    await user.click(screen.getByRole("button", { name: "Go to Size" }));
    expect(screen.getByRole("heading", { name: "Chain size" })).toBeTruthy();
    await pick(user, "Size", "13");
    expect(screen.queryByText("Legs 1-4: the chain has no size.")).toBeNull();
  });
});

describe("Same for every leg", () => {
  const perLegOn = (on: boolean) => screen.getByRole("button", { name: "Different per leg" }).getAttribute("aria-pressed") === String(on);
  const step = (user: User, name: RegExp) => user.click(screen.getByRole("button", { name }));
  const open = async (user: User, spec: Spec) => {
    render(<Harness start={{ description: description(spec), quantity: "1 set", drawing: { source: "guided", spec, graph: layout(spec), finished: true } }} />);
    await user.click(screen.getByRole("button", { name: "Change answers" }));
  };
  const value = (label: string) => (screen.getByLabelText(label) as HTMLSelectElement).value;

  it("on Add-ons keeps the bottom ends that differ per leg, and the other way round", async () => {
    const user = userEvent.setup();
    await open(user, SAMPLE_SPECS.altechA);
    await step(user, /^Step 6: Bottom end/);
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    await user.selectOptions(screen.getByLabelText("Leg 2 bottom end"), "soft-eye");
    await user.type(screen.getByLabelText("Leg 2 eye size in mm"), "300");
    await step(user, /^Step 7: Add-ons/);
    await user.selectOptions(screen.getByLabelText("Leg 3 fitting"), "none");
    await user.click(screen.getByRole("button", { name: "Same for every leg" }));
    expect(perLegOn(false)).toBe(true);

    await step(user, /^Step 6: Bottom end/);
    expect(perLegOn(true)).toBe(true);
    expect([1, 2, 3, 4].map((n) => value(`Leg ${n} bottom end`))).toEqual(["thimble-eye", "soft-eye", "thimble-eye", "thimble-eye"]);
    expect(value("Leg 2 eye size in mm")).toBe("300");

    // the other way: Add-ons differ again, then Bottom end goes back to the same
    await step(user, /^Step 7: Add-ons/);
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    expect([1, 2, 3, 4].map((n) => value(`Leg ${n} fitting`))).toEqual(["shackle", "shackle", "shackle", "shackle"]);
    await user.selectOptions(screen.getByLabelText("Leg 4 fitting"), "none");
    await step(user, /^Step 6: Bottom end/);
    await user.click(screen.getByRole("button", { name: "Same for every leg" }));
    await step(user, /^Step 7: Add-ons/);
    expect([1, 2, 3, 4].map((n) => value(`Leg ${n} fitting`))).toEqual(["shackle", "shackle", "shackle", "none"]);
  });

  it("on Ends keeps a shortening clutch on leg 1 only", async () => {
    const user = userEvent.setup();
    await open(user, { ...SAMPLE_SPECS.altechB, clutches: [{ size: "16" }, null, null, null] });
    await step(user, /^Step 7: Ends/);
    await user.click(screen.getByRole("button", { name: "Same for every leg" }));
    await step(user, /^Step 6: Clutch/);
    expect([1, 2, 3, 4].map((n) => value(`Leg ${n} shortening clutch`))).toEqual(["yes", "no", "no", "no"]);
  });

  it("asks every question once again when nothing differs any more", async () => {
    const user = userEvent.setup();
    await open(user, SAMPLE_SPECS.altechA);
    await step(user, /^Step 6: Bottom end/);
    await user.click(screen.getByRole("button", { name: "Different per leg" }));
    await user.click(screen.getByRole("button", { name: "Same for every leg" }));
    await step(user, /^Step 7: Add-ons/);
    expect(perLegOn(false)).toBe(true);
  });
});

describe("Enter in a part list", () => {
  const atSize = async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await pickGuided(user);
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    return { user, size: screen.getByRole("combobox", { name: "Size" }) as HTMLInputElement };
  };

  it("keeps the size typed, closes the list and opens the way on", async () => {
    const { user, size } = await atSize();
    await user.type(size, "16{Enter}");
    expect(size.value).toBe("16mm");
    expect(screen.getByRole("heading", { name: "Rope size and construction" })).toBeTruthy();
    expect(screen.queryByText("Pick a size to go on")).toBeNull();
    expect(size.getAttribute("aria-expanded")).toBe("false");
    expect(nextButton()).toBeTruthy();
  });

  it("keeps a size that isn't on the list, flagged, and refuses text that isn't a size", async () => {
    const { user, size } = await atSize();
    await user.type(size, "abc{Enter}");
    expect(screen.getByText("Pick a size to go on")).toBeTruthy();
    await user.clear(size);
    await user.type(size, "17{Enter}");
    expect(size.value).toBe("17mm"); expect(size.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Not on list")).toBeTruthy();
  });

  it("still picks the option the arrow keys are on", async () => {
    const { user, size } = await atSize();
    await user.type(size, "1{ArrowDown}");
    const on = document.getElementById(size.getAttribute("aria-activedescendant")!)!.textContent;
    await user.keyboard("{Enter}");
    expect(size.value).toBe(on);
  });
});
