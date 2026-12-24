// @vitest-environment jsdom
// The demo keeps its part lists in the browser: they get the same one-time top-ups as the server's database.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { visibleLists, type PartEntry } from "../shared/parts";

const KEY = "fw-demo-parts-v1";
/** The demo as a page that has just been opened: nothing in memory, only what the browser stored. */
async function openDemo() {
  vi.resetModules();
  return (await import("./localApi")).localApi;
}
beforeEach(() => localStorage.clear());

describe("Part lists in the demo", () => {
  it("adds the December feedback's entries once to lists this browser already has, keeping what was changed", async () => {
    let id = 1;
    const e = (list: PartEntry["list"], value: string, hidden = false): PartEntry => ({ id: id++, list, value, hidden });
    // stored before the feedback (#99): 16B7 renamed, 7x19 IWRC added then hidden
    const entries = [e("constructions", "6x24 FC"), e("constructions", "7x19 IWRC", true), e("finishes", "galv"), e("masterlinkSizes", "16B7 Gunnebo")];
    localStorage.setItem(KEY, JSON.stringify({ entries, log: [], toppedUp: true }));

    const demo = await openDemo();
    const after = await demo.parts();
    const lists = visibleLists(after.entries);
    expect(lists.finishes).toEqual(["galv", "PVC Coated"]);
    expect(lists.constructions).toHaveLength(12); // 6x24 FC and the 11 it didn't have; 7x19 IWRC stays hidden
    expect(lists.constructions).toContain("35x7 IWRC Left Hand");
    // the spreadsheet's top-up doesn't run again
    expect(lists.masterlinkSizes).toEqual(["16B7 Gunnebo"]);
    expect(after.log).toHaveLength(2);

    await demo.changeParts({ kind: "rename", id: after.entries.find((x) => x.value === "PVC Coated")!.id, value: "PVC" });
    const again = await (await openDemo()).parts();
    expect(visibleLists(again.entries).finishes).toEqual(["galv", "PVC"]);
    expect(again.log).toHaveLength(3);
  });

  it("stays marked as topped up for the build before this one, which reads another mark", async () => {
    const demo = await openDemo();
    const id = (await demo.parts()).entries.find((x) => x.value === "16B7")!.id;
    await demo.changeParts({ kind: "rename", id, value: "16B7 Gunnebo" });
    // without it, going back to that build would put 16B7 back
    expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ toppedUp: true });
  });

  it("starts a new browser with everything, and nothing logged", async () => {
    const d = await (await openDemo()).parts();
    expect(visibleLists(d.entries).constructions).toHaveLength(16);
    expect(d.log).toEqual([]);
  });
});
