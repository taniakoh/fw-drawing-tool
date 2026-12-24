// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyChange, seedEntries, type PartChange, type PartListsData } from "../shared/parts";
import { PartListsProvider, PartPicker } from "./parts";
import { PartListsPage } from "./PartListsPage";

// jsdom has no CSS.escape, which React Aria reads; browsers all have it.
globalThis.CSS ??= {} as typeof CSS;
CSS.escape ??= (s: string) => s.replace(/[^\w-]/g, (c) => `\${c}`);

/** The server, in memory: the same rules the repository applies. */
let store: PartListsData;
/** Set to make the next calls fail as if the server were down. */
let down = false;
vi.mock("./api", () => ({
  api: {
    parts: async () => { if (down) throw new Error("offline"); return store; },
    changeParts: async (c: PartChange) => {
      if (down) throw new Error("offline");
      const r = applyChange(store, c, "2026-12-05T08:30:00Z");
      if ("error" in r) return r;
      return (store = r);
    },
  },
}));
beforeEach(() => { store = { entries: seedEntries(), log: [] }; down = false; });
afterEach(cleanup);

const card = (name: string) => screen.getByRole("region", { name });

describe("Part lists page", () => {
  it("adds, renames and hides entries, logs each with its date, and the pickers follow", async () => {
    const user = userEvent.setup();
    render(
      <PartListsProvider>
        <PartListsPage />
        <PartPicker list="constructions" label="Construction" value="" onChange={() => {}} />
      </PartListsProvider>,
    );
    expect(await screen.findByText(/No changes yet/)).toBeTruthy();
    // chain grades aren't picked any more (#46), so their list isn't shown
    expect(screen.queryByRole("region", { name: "Chain grades" })).toBeNull();
    expect(card("Chain sizes")).toBeTruthy();

    const sizes = card("Wire rope sizes (galv)");
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes (galv)"), "30mm");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByText("30mm")).toBeTruthy();

    // a size already there is refused, with the reason
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes (galv)"), "16");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByRole("alert").textContent).toBe('"16mm" is already on this list.');

    const links = card("Masterlink sizes");
    await user.click(within(links).getByRole("button", { name: "Rename 16B7" }));
    const name = within(links).getByLabelText("New name for 16B7");
    await user.clear(name);
    await user.type(name, "16B7 Gunnebo{Enter}");
    expect(within(links).getByText("16B7 Gunnebo")).toBeTruthy();

    const cons = card("Wire rope constructions");
    await user.click(within(cons).getByRole("button", { name: "Hide 6x19 FC" }));
    expect(within(cons).getByRole("button", { name: "Show 6x19 FC" })).toBeTruthy();
    expect(within(cons).getByText("Hidden")).toBeTruthy();

    const log = within(card("Change log")).getAllByRole("row").slice(1).map((r) => r.textContent);
    expect(log).toHaveLength(3);
    expect(log[0]).toMatch(/^5 Dec 2026.*Hid "6x19 FC" on Wire rope constructions$/);
    expect(log[1]).toMatch(/Renamed "16B7" to "16B7 Gunnebo" on Masterlink sizes$/);
    expect(log[2]).toMatch(/Added "30mm" to Wire rope sizes \(galv\)$/);

    // the hidden construction is no longer offered when drawing
    await user.click(screen.getByRole("combobox", { name: "Construction" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "4x39 FC", "6x7 FC", "6x12 FC", "6x19 IWRC", "6x24 FC", "6x29 IWRC", "6x31 IWRC", "6x36 IWRC", "6x37 FC",
      "7x7 IWRC", "7x19 IWRC", "8x26 IWRC", "19x7 IWRC", "35x7 IWRC Left Hand", "35x7 IWRC Right Hand",
    ]);
  });

  it("offers constructions by strands and wires, whenever they were added, and finds one by typing", async () => {
    const user = userEvent.setup();
    const added = applyChange(store, { kind: "add", list: "constructions", value: "6x25 FC" }, "2026-12-22T00:00:00Z") as PartListsData;
    store = applyChange(added, { kind: "add", list: "constructions", value: "Cable laid" }, "2026-12-22T00:00:00Z") as PartListsData;
    render(<PartListsProvider><PartPicker list="constructions" label="Construction" value="" onChange={() => {}} /></PartListsProvider>);
    const box = screen.getByRole("combobox", { name: "Construction" });
    const offered = () => screen.getAllByRole("option").map((o) => o.textContent);
    await user.click(box);
    await waitFor(() => expect(offered()).toEqual([
      "4x39 FC", "6x7 FC", "6x12 FC", "6x19 FC", "6x19 IWRC", "6x24 FC", "6x25 FC", "6x29 IWRC", "6x31 IWRC", "6x36 IWRC", "6x37 FC",
      "7x7 IWRC", "7x19 IWRC", "8x26 IWRC", "19x7 IWRC", "35x7 IWRC Left Hand", "35x7 IWRC Right Hand", "Cable laid",
    ]));
    await user.type(box, "35x7");
    expect(offered().slice(0, 2)).toEqual(["35x7 IWRC Left Hand", "35x7 IWRC Right Hand"]);
    expect(offered()).toHaveLength(3); // and "35x7" itself, as not on list
  });

  it("lists constructions on the page in the pickers' order, hidden ones in their place", async () => {
    store = applyChange(store, { kind: "hide", id: store.entries.find((e) => e.value === "6x19 FC")!.id, hidden: true }, "2026-12-24T00:00:00Z") as PartListsData;
    render(<PartListsProvider><PartListsPage /></PartListsProvider>);
    await screen.findByText(/Hid "6x19 FC"/);
    const names = within(card("Wire rope constructions")).getAllByRole("listitem").map((li) => li.firstElementChild!.textContent);
    expect(names.slice(0, 5)).toEqual(["4x39 FC", "6x7 FC", "6x12 FC", "6x19 FC", "6x19 IWRC"]);
    expect(names.at(-1)).toBe("35x7 IWRC Right Hand");
  });

  it("groups lists by part type, finds a list by name, and adds a type with its drawing and sizes", async () => {
    const user = userEvent.setup();
    render(<PartListsProvider><PartListsPage /></PartListsProvider>);
    await screen.findByText(/No changes yet/);
    const groups = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(groups).toEqual(["Wire rope", "Chain", "Masterlink", "Hammerlock", "Shackle", "Hook", "Wire rope clip", "Shortening clutch", "Change log"]);
    expect(within(card("Shackle")).getAllByRole("heading", { level: 3 }).map((h) => h.textContent))
      .toEqual(["Shackle types", "Shackle Bow SP sizes", "Shackle Bow B/N sizes", "Shackle Dee SP sizes", "Shackle Dee B/N sizes"]);
    expect(within(card("Shackle Dee SP sizes")).getByText("4.75T")).toBeTruthy();

    // a new hook type needs its drawing and its unit
    const hooks = card("Hook types");
    await user.type(within(hooks).getByLabelText("Add to Hook types"), "Crosby S-320");
    await user.click(within(hooks).getByRole("button", { name: "Add" }));
    expect(within(hooks).getByRole("alert").textContent).toBe("Pick the drawing it uses.");
    await user.selectOptions(within(hooks).getByLabelText("Drawn as"), "Swivel");
    await user.selectOptions(within(hooks).getByLabelText("Sized in"), "tonnes");
    await user.click(within(hooks).getByRole("button", { name: "Add" }));
    expect(within(hooks).getByText("Crosby S-320")).toBeTruthy();
    const sizes = card("Hook Crosby S-320 sizes");
    await user.type(within(sizes).getByLabelText("Add to Hook Crosby S-320 sizes"), "3 ton");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByText("3T")).toBeTruthy();

    await user.type(screen.getByLabelText("Find a list"), "s/s 304");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Wire rope sizes (S/S 304)", "Wire rope clip S/S 304 sizes"]);
    await user.clear(screen.getByLabelText("Find a list"));
    await user.type(screen.getByLabelText("Find a list"), "hook");
    expect(screen.getAllByRole("heading", { level: 3 })[0]!.textContent).toBe("Hook types");
  });

  it("says when the lists can't be loaded or a change can't be saved, and tries again", async () => {
    const user = userEvent.setup();
    down = true;
    render(<PartListsProvider><PartListsPage /></PartListsProvider>);
    expect((await screen.findByRole("alert")).textContent).toContain("couldn't be loaded");
    down = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/No changes yet/)).toBeTruthy();

    down = true;
    const sizes = card("Wire rope sizes (galv)");
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes (galv)"), "30");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByRole("alert").textContent).toMatch(/couldn't be saved/);
  });
});
