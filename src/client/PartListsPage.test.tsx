// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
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

    const sizes = card("Wire rope sizes");
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes"), "30mm");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByText("30mm")).toBeTruthy();

    // a size already there is refused, with the reason
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes"), "16");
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
    expect(log[2]).toMatch(/Added "30mm" to Wire rope sizes$/);

    // the hidden construction is no longer offered when drawing
    await user.click(screen.getByRole("combobox", { name: "Construction" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["6x24 FC", "6x36 IWRC", "6x37 FC"]);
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
    const sizes = card("Wire rope sizes");
    await user.type(within(sizes).getByLabelText("Add to Wire rope sizes"), "30");
    await user.click(within(sizes).getByRole("button", { name: "Add" }));
    expect(within(sizes).getByRole("alert").textContent).toMatch(/couldn't be saved/);
  });
});
