// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyOfFw, emptyFw, type FwData, type FwDetail, type SlingDraft } from "../shared/fw";
import { SAMPLES } from "../shared/samples";
import { description, layout, SAMPLE_SPECS, type Spec } from "../shared/sling";
import { api } from "./api";
import { App } from "./App";
import { ConfirmProvider } from "./ui/aria";

// jsdom has no CSS.escape; react-aria's Modal calls it. Enough for the plain keys it passes.
globalThis.CSS ??= {} as typeof CSS;
CSS.escape ??= (v: string) => v.replace(/["\\]/g, "\\$&");

const fws = new Map<number, FwDetail>();
const printed: [number, number][] = [];
const detail = (id: number, data: FwData): FwDetail => ({
  id, doNo: data.doNo, customer: data.customer, currentVersion: 1, updatedAt: "2026-11-30T10:00:00Z", data,
  versions: [{ version: 1, savedAt: "2026-11-30T10:00:00Z", note: "Created" }],
});

vi.mock("./api", () => ({
  api: {
    list: async () => [...fws.values()],
    parts: async () => { throw new Error("no part lists in this test"); },
    get: async (id: number) => {
      const fw = fws.get(id);
      if (!fw) throw new Error("404");
      return fw;
    },
    save: async (id: number, data: FwData, base: number) => {
      const fw = fws.get(id)!;
      if (base !== fw.currentVersion) throw new Error("409 saved since");
      const v = fw.currentVersion + 1;
      const next = { ...fw, data, currentVersion: v, versions: [{ version: v, savedAt: "2026-11-30T11:00:00Z", note: "Saved" }, ...fw.versions] };
      fws.set(id, next);
      return next;
    },
    print: async (id: number, v: number) => {
      const fw = fws.get(id)!;
      const next = { ...fw, versions: fw.versions.map((x) => (x.version === v ? { ...x, printedAt: "2026-11-25T06:20:00Z" } : x)) };
      fws.set(id, next);
      printed.push([id, v]);
      return next;
    },
    create: async (data: FwData) => {
      const fw = detail(fws.size + 1, data);
      fws.set(fw.id, fw);
      return fw;
    },
    duplicate: async (id: number) => {
      const fw = detail(Math.max(...fws.keys()) + 1, copyOfFw(fws.get(id)!.data, "2026-12-29"));
      fws.set(fw.id, fw);
      return fw;
    },
    remove: async (id: number) => {
      if (!fws.delete(id)) throw new Error("404");
      return { deleted: true };
    },
  },
}));

const start = (path: string) => {
  history.replaceState(null, "", path);
  render(<ConfirmProvider><App /></ConfirmProvider>);
};
/** The browser's Back button. jsdom fires popstate asynchronously. */
const back = () => act(async () => {
  // until it has gone back, however long that takes on a busy machine, and then for the page to act on it
  const gone = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
  history.back();
  await gone;
  await new Promise((r) => setTimeout(r, 20));
});

beforeEach(() => {
  fws.clear();
  printed.length = 0;
  fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech" }));
});
afterEach(cleanup);

describe("Every FW has its own address", () => {
  it("opens the FW named in the address", async () => {
    start("/fw/1");
    expect(await screen.findByRole("heading", { name: /D\/O 09\/0974/ })).toBeTruthy();
    await waitFor(() => expect(document.title).toBe("D/O 09/0974 · Fabrication Worksheets"));
  });

  it("links each FW in the list to its address, and Back returns to the list", async () => {
    const user = userEvent.setup();
    start("/");
    const link = await screen.findByRole("link", { name: "09/0974" });
    expect(link.getAttribute("href")).toBe("/fw/1");
    await user.click(link);
    expect(location.pathname).toBe("/fw/1");
    expect(await screen.findByRole("heading", { name: /D\/O 09\/0974/ })).toBeTruthy();

    await back();
    expect(location.pathname).toBe("/");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
  });

  it("offers the materials of every saved FW as an Excel file (#97)", async () => {
    start("/");
    expect((await screen.findByRole("link", { name: "Materials in Excel" })).getAttribute("href")).toBe("/api/materials.xlsx");
    expect(screen.getByText("Download the Excel file once. It keeps itself up to date.")).toBeTruthy();
  });

  it("gives a new FW its own address once created, without leaving the blank form in history", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
    await user.click(screen.getByRole("button", { name: /Add D\/O No/ }));
    expect(location.pathname).toBe("/fw/new");
    await user.type(screen.getByLabelText("D/O No."), "10/0001");
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: "Create FW" }));
    await screen.findByText(/FW-2 · version 1/);
    expect(location.pathname).toBe("/fw/2");

    await back();
    expect(location.pathname).toBe("/");
  });

  it("says what's missing when Create FW is pressed without a D/O No.", async () => {
    const user = userEvent.setup();
    start("/fw/new");
    await user.click(await screen.findByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: "Create FW" }));

    expect(screen.getByText("Needed to save")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Singmar\s*Add D\/O No\.$/ })).toBeTruthy(); // names only what is still empty
    const doNo = screen.getByLabelText("D/O No.");
    expect(doNo.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(doNo);
    expect(location.pathname).toBe("/fw/new");

    await user.type(doNo, "10/0002");
    await user.click(screen.getByRole("button", { name: "Create FW" }));
    await screen.findByText(/FW-2 · version 1/);
    expect(location.pathname).toBe("/fw/2");
  });

  it("says so when the address names an FW that doesn't exist", async () => {
    start("/fw/999");
    expect(await screen.findByRole("heading", { name: "FW-999 not found" })).toBeTruthy();
  });

  it("asks before leaving unsaved changes, and Keep editing keeps them", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("link", { name: "09/0974" }));
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    const customer = screen.getByDisplayValue("Altech");
    await user.type(customer, " Pte");

    await user.click(screen.getByRole("button", { name: "All FWs" }));
    expect(await screen.findByRole("alertdialog", { name: "Discard your changes?" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(location.pathname).toBe("/fw/1");
    // the details close when focus leaves them; the bar's title still shows the edited customer
    expect(screen.getByRole("heading", { name: /Altech Pte/ })).toBeTruthy();

    await back();
    expect(await screen.findByRole("alertdialog", { name: "Discard your changes?" })).toBeTruthy();
    expect(location.pathname).toBe("/fw/1");
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(location.pathname).toBe("/");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
  });
});

describe("The way out of an FW", () => {
  /** Opens a new FW from the list, so leaving has somewhere to go back to. */
  const openNew = async (user: ReturnType<typeof userEvent.setup>) => {
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
  };
  const openSaved = async (user: ReturnType<typeof userEvent.setup>) => {
    start("/");
    await user.click(await screen.findByRole("link", { name: "09/0974" }));
    await screen.findByText(/FW-1 · version 1/);
  };
  const onList = async () => {
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
    expect(location.pathname).toBe("/");
  };

  it("a new FW goes back with All FWs at once when nothing is typed", async () => {
    const user = userEvent.setup();
    await openNew(user);
    const cancel = screen.getByRole("button", { name: "All FWs" });
    expect(cancel.getAttribute("title")).toBe("Back to all FWs (Esc)");
    // the bar's right end is the FW's own actions only
    expect(screen.queryByRole("button", { name: /^(Close|Cancel)$/ })).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();

    await user.click(cancel);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await onList();
  });

  it("a new FW with something typed says it's not created yet, and All FWs then Discard creates nothing", async () => {
    const user = userEvent.setup();
    await openNew(user);
    await user.click(screen.getByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    expect(screen.getByRole("status").textContent).toBe("Not created yet");

    await user.click(screen.getByRole("button", { name: "All FWs" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Discard this FW?" });
    expect(dialog.textContent).toContain("It hasn't been created yet, so what you've entered is lost.");
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await onList();
    expect([...fws.keys()]).toEqual([1]);
  });

  it("a saved FW goes back with All FWs at once when nothing is unsaved", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    const close = screen.getByRole("button", { name: "All FWs" });

    await user.click(close);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await onList();
  });

  it("a saved FW with unsaved changes: Keep editing keeps them, Discard changes leaves the saved version alone", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    expect(screen.getByRole("status").textContent).toBe("Unsaved changes");

    await user.click(screen.getByRole("button", { name: "All FWs" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Discard your changes?" });
    expect(dialog.textContent).toContain("FW-1 stays as version 1. Only the changes since then are lost.");
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(location.pathname).toBe("/fw/1");
    expect(screen.getByRole("heading", { name: /Altech Pte/ })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "All FWs" }));
    await user.click(await screen.findByRole("button", { name: "Discard changes" }));
    await onList();
    expect(fws.get(1)!.currentVersion).toBe(1);
    expect(fws.get(1)!.data.customer).toBe("Altech");
  });
});

describe("Esc closes the FW once nothing else uses it", () => {
  const openSaved = async (user: ReturnType<typeof userEvent.setup>) => {
    start("/");
    await user.click(await screen.findByRole("link", { name: "09/0974" }));
    await screen.findByText(/FW-1 · version 1/);
  };
  const blur = () => (document.activeElement as HTMLElement | null)?.blur();

  it("with nothing unsaved, goes straight to the list", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    blur();
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
    expect(location.pathname).toBe("/");
  });

  it("with unsaved changes, asks the same question as All FWs", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    // Esc in a text field does nothing to the FW
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(location.pathname).toBe("/fw/1");

    blur();
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("alertdialog", { name: "Discard your changes?" })).toBeTruthy();
    // Esc on the prompt only closes the prompt
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(location.pathname).toBe("/fw/1");
  });

  it("closes pinned FW details first, then the FW", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
    // a new FW opens on the drawing question; its details wait behind the title
    expect(screen.queryByLabelText("D/O No.")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Add D\/O No/ }));
    expect(document.activeElement).toBe(screen.getByLabelText("D/O No."));
    blur();
    await user.keyboard("{Escape}");
    expect(screen.queryByLabelText("D/O No.")).toBeNull();
    expect(location.pathname).toBe("/fw/new");

    await user.keyboard("{Escape}");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
  });

  it("tucks away details opened by hovering, and stays on the FW", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.hover(screen.getByRole("button", { name: /09\/0974/ }));
    // opens after a short pause, so passing over the title doesn't flash it
    expect(await screen.findByRole("group", { name: "FW details" })).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "FW details" })).toBeNull();
    expect(location.pathname).toBe("/fw/1");
  });

  it("keeps details opened by hovering open once a field is used, even if the pointer leaves", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    const title = screen.getByRole("button", { name: /09\/0974/ });
    await user.hover(title);
    await screen.findByRole("group", { name: "FW details" });
    act(() => screen.getByLabelText("Requestor").focus());
    await user.unhover(title);
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(screen.getByRole("group", { name: "FW details" })).toBeTruthy();
    // the title closes it all the way
    await user.click(title);
    expect(screen.queryByRole("group", { name: "FW details" })).toBeNull();
  });

  it("starts the discard question on Keep editing, so a reflex Enter loses nothing", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    await user.click(screen.getByRole("button", { name: "All FWs" }));
    await screen.findByRole("alertdialog", { name: "Discard your changes?" });
    expect(document.activeElement?.textContent).toBe("Keep editing");
  });

  it("closes the history first, then the FW", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: "Version history" }));
    expect(await screen.findByRole("dialog", { name: "Version history" })).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Version history" })).toBeNull();
    expect(location.pathname).toBe("/fw/1");

    blur();
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
  });

  it("leaves full screen first, then the FW", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: "Full screen Sling A" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Full screen Sling A" })).toBeTruthy();
    expect(location.pathname).toBe("/fw/1");

    blur();
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
  });

  it("in Custom, lets go of a part being placed, then of the selection, and only then leaves the FW", async () => {
    const user = userEvent.setup();
    await openSaved(user);
    await user.click(screen.getByRole("button", { name: /Custom/ }));
    // a part picked with the pointer waits to be placed: Esc cancels that
    await user.click(screen.getByRole("button", { name: "Masterlink" }));
    blur();
    await user.keyboard("{Escape}");
    expect(location.pathname).toBe("/fw/1");
    expect(screen.queryByRole("alertdialog")).toBeNull();

    // a part placed with the keyboard is selected: Esc lets it go
    screen.getByRole("button", { name: "Masterlink" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("complementary", { name: "Details" })).toBeTruthy();
    blur();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "Details" })).toBeNull();
    expect(location.pathname).toBe("/fw/1");
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await user.keyboard("{Escape}");
    expect(await screen.findByRole("alertdialog", { name: "Discard your changes?" })).toBeTruthy();
  });

  it("does nothing while the FW is being saved, and All FWs waits too", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const create = api.create;
    vi.spyOn(api, "create").mockImplementationOnce((d) => new Promise((r) => { release = () => r(create(d)); }));
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
    await user.click(screen.getByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("D/O No."), "10/0001");
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: "Create FW" }));
    expect((screen.getByRole("button", { name: "All FWs" }) as HTMLButtonElement).disabled).toBe(true);
    blur();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(location.pathname).toBe("/fw/new");

    await act(async () => { release(); await new Promise((r) => setTimeout(r, 20)); });
    expect(location.pathname).toBe("/fw/2");
  });
});

describe("A new FW asks the same question from every way out", () => {
  const typed = async (user: ReturnType<typeof userEvent.setup>) => {
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
    await user.click(screen.getByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const asked = async () => {
    const dialog = await screen.findByRole("alertdialog", { name: "Discard this FW?" });
    expect(dialog.textContent).toContain("It hasn't been created yet, so what you've entered is lost.");
  };

  it("the C&C mark, and Keep editing keeps what was typed", async () => {
    const user = userEvent.setup();
    await typed(user);
    await user.click(screen.getByRole("button", { name: "All FWs" }));
    await asked();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(location.pathname).toBe("/fw/new");
    expect(screen.getByRole("status").textContent).toBe("Not created yet");
    expect(screen.getByRole("heading", { name: /Singmar/ })).toBeTruthy();
  });

  it("Esc, once the open details are closed", async () => {
    const user = userEvent.setup();
    await typed(user);
    // the first Esc closes the pinned details, the second asks
    await user.keyboard("{Escape}");
    await user.keyboard("{Escape}");
    await asked();
    expect(location.pathname).toBe("/fw/new");
  });

  it("the browser's Back, and Discard creates nothing", async () => {
    const user = userEvent.setup();
    await typed(user);
    await back();
    await asked();
    expect(location.pathname).toBe("/fw/new");
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(location.pathname).toBe("/");
    expect([...fws.keys()]).toEqual([1]);
  });
});

describe("When the server doesn't answer", () => {
  it("says a save failed and keeps the changes, then confirms the next save", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "save").mockRejectedValueOnce(new Error("Failed to fetch"));
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn't save. Your changes are still here: check the connection and press Save again.");
    expect(screen.getByRole("status").textContent).toBe("Unsaved changes");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved as version 2")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the list couldn't load, and Try again loads it", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "list").mockRejectedValueOnce(new Error("Failed to fetch"));
    start("/");
    expect((await screen.findByRole("alert")).textContent).toContain("The FWs couldn't be loaded.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "09/0974" })).toBeTruthy();
  });

  it("shows 50 FWs at first, says so, and Show more adds the rest; a new search starts at 50 again", async () => {
    const user = userEvent.setup();
    for (let i = 2; i <= 60; i++) fws.set(i, detail(i, { ...emptyFw("2026-11-30"), doNo: `D${i}`, customer: "SMS" }));
    const list = vi.spyOn(api, "list").mockImplementation(async (_q, limit) => [...fws.values()].slice(0, limit).map((f) => ({ ...f, requiredBy: "2026-09-17", slings: "4-leg wire" })));
    start("/");
    expect((await screen.findAllByText("17/09/2026"))).toHaveLength(50);
    expect(screen.getByText("Showing the 50 most recently saved")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("link", { name: "D60" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    await user.type(screen.getByRole("searchbox"), "S");
    expect(await screen.findByRole("button", { name: "Show more" })).toBeTruthy();
    expect(list).toHaveBeenLastCalledWith("S", 51, "saved");
    list.mockRestore();
  });

  it("sorts by a heading, turns it round, then goes back; the order is kept after opening an FW", async () => {
    const user = userEvent.setup();
    const list = vi.spyOn(api, "list");
    start("/");
    const heading = (name: string) => screen.findByRole("columnheader", { name });
    const press = async () => user.click(within(await heading("Required by")).getByRole("button"));
    await press();
    expect((await heading("Required by")).getAttribute("aria-sort")).toBe("ascending");
    expect(screen.getByText("Required next first, then past dates")).toBeTruthy();
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("", 51, "due"));
    await press();
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("", 51, "dueLatest"));

    await user.click(await screen.findByRole("link", { name: "09/0974" }));
    await screen.findByRole("heading", { name: /D\/O 09\/0974/ });
    await back();
    expect((await heading("Required by")).getAttribute("aria-sort")).toBe("descending");
    await press();
    expect((await heading("Last saved")).getAttribute("aria-sort")).toBe("descending");
    await waitFor(() => expect(list).toHaveBeenLastCalledWith("", 51, "saved"));
    list.mockRestore();
  });

  it("tells an unreachable server apart from an FW that doesn't exist", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "get").mockRejectedValueOnce(new Error("Failed to fetch"));
    start("/fw/1");
    expect(await screen.findByRole("heading", { name: "FW-1 couldn't be opened" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: /D\/O 09\/0974/ })).toBeTruthy();
  });
});

describe("Each FW's row menu on the list", () => {
  it("duplicates an FW and opens the copy", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("button", { name: "Actions for D/O 09/0974" }));
    await user.click(await screen.findByRole("menuitem", { name: "Duplicate" }));
    // the old D/O No. stays behind: the bar asks for the new one, and the page says a print would have none
    expect(await screen.findByRole("heading", { name: /No D\/O No\..*Altech.*Add D\/O No\./ })).toBeTruthy();
    expect(screen.getByText("This FW has no D/O No. yet, so it prints without one.")).toBeTruthy();
    expect(location.pathname).toBe("/fw/2");
    expect(fws.size).toBe(2);
  });

  it("deletes an FW for good only after asking, and opening the row isn't the menu's job", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("button", { name: "Actions for D/O 09/0974" }));
    // the ⋮ menu opened; the FW didn't
    expect(location.pathname).toBe("/");
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const ask = await screen.findByRole("alertdialog", { name: "Delete D/O 09/0974?" });
    expect(ask.textContent).toContain("all its saved versions are deleted for good. This can't be undone.");
    await user.click(within(ask).getByRole("button", { name: "Keep it" }));
    expect(fws.has(1)).toBe(true);

    await user.click(screen.getByRole("button", { name: "Actions for D/O 09/0974" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Delete for good" }));
    expect(fws.has(1)).toBe(false);
    expect(await screen.findByText("No FWs yet.")).toBeTruthy();
  });

  it("deletes the open FW from its top bar, after asking, and goes back to the list without asking about unsaved changes", async () => {
    const user = userEvent.setup();
    start("/fw/1");
    await screen.findByRole("heading", { name: /D\/O 09\/0974/ });
    // an unsaved change: Delete says it goes too, and leaving doesn't ask again
    await user.click(screen.getByRole("button", { name: "Add sling" }));
    await user.click(screen.getByRole("button", { name: "Delete FW" }));
    const ask = await screen.findByRole("alertdialog", { name: "Delete D/O 09/0974?" });
    expect(ask.textContent).toContain("deleted for good, along with your unsaved changes. This can't be undone.");
    await user.click(within(ask).getByRole("button", { name: "Keep it" }));
    expect(fws.has(1)).toBe(true);

    await user.click(screen.getByRole("button", { name: "Delete FW" }));
    await user.click(await screen.findByRole("button", { name: "Delete for good" }));
    expect(fws.has(1)).toBe(false);
    expect(await screen.findByText("No FWs yet.")).toBeTruthy();
    expect(location.pathname).toBe("/");
  });
});

describe("Version history", () => {
  const twoVersions = () => fws.set(1, { ...fws.get(1)!, currentVersion: 2, versions: [
    { version: 2, savedAt: "2026-11-30T11:00:00Z", note: "Saved" }, { version: 1, savedAt: "2026-11-30T10:00:00Z", note: "Created" }] });

  it("won't revert over unsaved changes, and says why", async () => {
    const user = userEvent.setup();
    twoVersions();
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    await user.click(screen.getByRole("button", { name: "Version history" }));
    expect(await screen.findByText("Save or discard your changes before going back to an older version.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Revert to this" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Printing", () => {
  it("builds the paper form only while printing", async () => {
    start("/fw/1");
    await screen.findByRole("heading", { name: /D\/O 09\/0974/ });
    expect(document.querySelector(".fw-print")).toBeNull();
    act(() => { window.dispatchEvent(new Event("beforeprint")); });
    const sheet = document.querySelector(".fw-print");
    expect(sheet?.textContent).toContain("Customer: Altech");
    expect(sheet?.textContent).toContain("FW-1 · version 1");
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(document.querySelector(".fw-print")).toBeNull();
  });

  it("records the printed version, marks it in the history and dates the printout", async () => {
    const user = userEvent.setup();
    start("/fw/1");
    await screen.findByRole("heading", { name: /D\/O 09\/0974/ });
    window.print = () => { window.dispatchEvent(new Event("beforeprint")); };
    // Print is in the bar, not behind More
    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(document.querySelector(".fw-print__ver")?.textContent).toMatch(/^FW-1 · version 1 · printed \d+ \w{3}, \d+:\d\d [ap]m$/);
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(printed).toEqual([[1, 1]]);
    await user.click(screen.getByRole("button", { name: "Version history" }));
    expect(await screen.findByText(/^Printed 25 Nov/)).toBeTruthy();
    // nothing changed yet: the note says the paper is right
    expect(screen.getByText("Version 1 is printed, and the paper is up to date.")).toBeTruthy();
    expect(screen.queryByText(/was printed/)).toBeNull();
  });

  it("says to print again after changing a printed FW, without blocking Save or Print", async () => {
    const user = userEvent.setup();
    fws.set(1, { ...fws.get(1)!, versions: [{ version: 1, savedAt: "2026-11-30T10:00:00Z", note: "Created", printedAt: "2026-11-30T10:05:00Z" }] });
    start("/fw/1");
    // the same line is there before the first edit, so nothing under it moves when it turns into the reminder
    const line = (await screen.findByText("Version 1 is printed, and the paper is up to date.")).closest("p");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    expect(screen.getByText(/^Version 1 was printed/).closest("p")).toBe(line);
    expect(screen.getByText("Version 1 was printed. After saving, print again and replace the paper in the workshop.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(false);

    // Ctrl+P with unsaved changes still prints, but says so and records nothing
    act(() => { window.dispatchEvent(new Event("beforeprint")); });
    expect(document.querySelector(".fw-print__ver")?.textContent).toMatch(/^FW-1 · version 1 with unsaved changes · printed /);
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(printed).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Version 1 was printed. Print version 2 and replace the paper in the workshop.")).toBeTruthy();
  });
});

describe("When a drawing can't be shown (#93)", () => {
  // Any crash while drawing will do: here the browser fails to measure the sling. jsdom itself has no getBBox.
  const proto = SVGElement.prototype as unknown as { getBBox?: () => { x: number; y: number; width: number; height: number } };
  let broken: boolean;
  beforeEach(() => {
    broken = false;
    proto.getBBox = () => {
      if (broken) throw new Error("can't measure");
      return { x: 0, y: 0, width: 300, height: 200 };
    };
    vi.spyOn(console, "error").mockImplementation(() => {}); // React logs the crash it caught
  });
  afterEach(() => { delete proto.getBBox; vi.restoreAllMocks(); });

  /** A new FW, not created yet, with a Custom drawing on it: Done shows the finished drawing, which crashes. */
  const doneInCustom = async (user: ReturnType<typeof userEvent.setup>) => {
    start("/fw/new");
    await user.click(await screen.findByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("D/O No."), "10/0001");
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: /^Custom/ }));
    screen.getByRole("button", { name: "Chain" }).focus();
    await user.keyboard("{Enter}");
    broken = true;
    await user.click(screen.getByRole("button", { name: "Done" }));
  };

  it("says so in place of the drawing, and the FW can still be created with the drawing on it", async () => {
    const user = userEvent.setup();
    await doneInCustom(user);
    expect(screen.getByRole("alert").textContent).toContain("Sling A can't be shown");

    await user.click(screen.getByRole("button", { name: "Create FW" }));
    await screen.findByText(/FW-2 · version 1/);
    const saved = fws.get(2)!.data;
    expect(saved.customer).toBe("Singmar");
    expect(saved.slings[0]!.drawing!.graph.legs).toHaveLength(1);
    expect(saved.slings[0]!.drawing!.finished).toBe(true);
  });

  it("printing keeps the page and the unsaved FW, and the sheet says its drawing did not print", async () => {
    const user = userEvent.setup();
    broken = false;
    start("/fw/new");
    await user.click(await screen.findByRole("button", { name: /Add D\/O No/ }));
    await user.type(screen.getByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: /^Custom/ }));
    screen.getByRole("button", { name: "Chain" }).focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "Done" }));
    broken = true;
    act(() => { window.dispatchEvent(new Event("beforeprint")); });
    expect(document.querySelector(".fw-print")?.textContent).toContain("This drawing didn't print. Please print the FW again.");
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(screen.getByRole("heading", { name: /Singmar/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create FW" })).toBeTruthy();
  });

  it("a crash anywhere else on the FW says so too, and the changes can still be saved", async () => {
    const user = userEvent.setup();
    broken = false;
    const altech = structuredClone(SAMPLES.find((x) => x.customer === "Altech")!);
    const leg = altech.slings![0]!.drawing!.graph.legs[0]!;
    const { rope } = leg;
    // the sling strip reads the rope for its card
    Object.defineProperty(leg, "rope", { enumerable: true, get: () => { if (broken) throw new Error("no rope"); return rope; } });
    fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings: altech.slings! }));
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pt");
    broken = true;
    await user.type(screen.getByDisplayValue("Altech Pt"), "e");
    expect(screen.getByRole("alert").textContent).toContain("your changes are still here");
    expect(screen.getByRole("alert").closest(".no-print")).toBeTruthy(); // Ctrl+P here must not put it on paper

    broken = false; // saving copies the FW, which reads the rope again
    await user.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(fws.get(1)!.data.customer).toBe("Altech Pte"));
  });

  it("removing the sling that can't be shown shows the next one, not its message", async () => {
    const user = userEvent.setup();
    const [a, b] = SAMPLES.find((x) => x.customer === "Altech")!.slings!;
    // only the Custom sling measures itself on screen; Guided ones have a fixed frame
    const custom = { ...a!, drawing: { source: "custom" as const, spec: null, graph: a!.drawing!.graph, finished: true } };
    fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings: [custom, b!] }));
    broken = true;
    start("/fw/1");
    expect((await screen.findByRole("alert")).textContent).toContain("Sling A can't be shown");
    await user.click(screen.getByRole("button", { name: "Remove Sling A" }));
    await user.click(within(await screen.findByRole("alertdialog", { name: "Remove Sling A?" })).getByRole("button", { name: "Remove" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit in Custom" })).toBeTruthy();
  });

  it("Try again shows the drawing once it can be", async () => {
    const user = userEvent.setup();
    await doneInCustom(user);
    broken = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit in Custom" })).toBeTruthy();
  });
});

describe("Each sling's printed line, and removing a sling from the strip", () => {
  /** FW-2: two drawn slings (wire A, chain B), as in the staging samples. */
  const openTwo = async (user: ReturnType<typeof userEvent.setup>) => {
    const altech = SAMPLES.find((x) => x.customer === "Altech")!;
    fws.set(2, detail(2, { ...emptyFw("2026-11-30"), doNo: "09/1561", customer: "Altech", slings: altech.slings! }));
    start("/");
    await user.click(await screen.findByRole("link", { name: "09/1561" }));
    await screen.findByText(/FW-2 · version 1/);
  };

  it("a blank sling asks only how to draw it: no printed line, no Qty box, no bin", async () => {
    start("/fw/1");
    await screen.findByRole("heading", { name: /D\/O 09\/0974/ });
    expect(screen.getByRole("button", { name: /^Guided/ })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Printed line" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: /Qty/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove Sling/ })).toBeNull();
  });

  it("a drawn sling shows its line as it prints, with the quantity from Materials, and Edit changes it", async () => {
    const user = userEvent.setup();
    await openTwo(user);
    const line = screen.getAllByText(/4-leg 16mm \(6x36 IWRC\) galv/).find((el) => el.classList.contains("printed-line__text"))!;
    expect(line.textContent).toBe("4-leg 16mm (6x36 IWRC) galv, 25mm masterlink assembly, 4.75T bow shackles, 2 mtr – Qty: 2 sets");
    expect(screen.queryByRole("textbox", { name: /Qty/ })).toBeNull();

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]!);
    const box = screen.getByRole("textbox", { name: "Printed line" });
    await user.clear(box);
    await user.type(box, "Spare bridle");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByText("Spare bridle", { exact: false }).textContent).toBe("Spare bridle – Qty: 2 sets");
    expect(screen.getByRole("status").textContent).toBe("Unsaved changes");
  });

  it("says whether the line prints: not while it is the one Guided wrote, and yes once the requestor changes it (#95)", async () => {
    const user = userEvent.setup();
    const own = { ...SAMPLES[0]!.slings![0]!, description: description(SAMPLE_SPECS.singmar) };
    fws.set(3, detail(3, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Singmar", slings: [own] }));
    start("/fw/3");
    expect(await screen.findByRole("heading", { name: "Line, not printed" })).toBeTruthy();
    expect(screen.getByText(/^Not printed/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.type(screen.getByRole("textbox", { name: "Printed line" }), ", tag in red");
    expect(screen.getByRole("heading", { name: "Printed line" })).toBeTruthy();
    expect(screen.getByText(/^Prints above the drawing/)).toBeTruthy();
  });

  it("doesn't promise a drawing on the FW when a Custom drawing has no leg to print (#95)", async () => {
    const graph = { ...layout(SAMPLE_SPECS.altechA), legs: [] };
    fws.set(3, detail(3, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Singmar",
      slings: [{ description: "", quantity: "2 sets", drawing: { source: "custom", spec: null, graph, finished: true } }] }));
    start("/fw/3");
    expect(await screen.findByText(/^No drawing prints/)).toBeTruthy();
    expect(screen.queryByText(/the FW has the drawing/)).toBeNull();
  });

  it("puts the bin on the selected sling's card only, and asks before removing a drawn sling", async () => {
    const user = userEvent.setup();
    await openTwo(user);
    expect(screen.getByRole("button", { name: "Remove Sling A" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove Sling B" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Remove Sling A" }));
    await user.click(within(await screen.findByRole("alertdialog", { name: "Remove Sling A?" })).getByRole("button", { name: "Remove" }));
    // the chain sling is now Sling A, and an FW keeps at least one sling, so no bin
    expect(screen.getByText("1 sling")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Remove Sling/ })).toBeNull();
  });
});

describe("Slings that aren't finished, at Print", () => {
  const spec = SAMPLE_SPECS.altechA;
  const drawn = (finished: boolean): SlingDraft => ({ description: "", quantity: "2 sets", drawing: { source: "guided", spec, graph: layout(spec), finished } });
  const withSlings = (slings: SlingDraft[]) => fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings }));
  const note = () => screen.queryByText(/won't print/)?.textContent;
  const opened = () => screen.findByRole("heading", { name: /D\/O 09\/0974/ });
  const printEvent = (name: string) => act(() => { window.dispatchEvent(new Event(name)); });

  it("names the sling whose drawing won't print, without blocking Print, and matches what prints", async () => {
    withSlings([drawn(true), drawn(false)]);
    start("/fw/1");
    await opened();
    expect(note()).toBe("Sling B isn't finished, so its drawing won't print.");
    expect(screen.getByRole("button", { name: "Print" }).hasAttribute("disabled")).toBe(false);
    printEvent("beforeprint");
    expect([...document.querySelectorAll(".fw-print__drawing")].map((d) => !!d.querySelector("svg"))).toEqual([true, false]);
    // on screen only: the page itself doesn't change
    expect(document.querySelector(".fw-print")!.textContent).not.toContain("won't print");
    expect(screen.getByText(/won't print/).closest(".no-print")).toBeTruthy();
    printEvent("afterprint");
  });

  it("names several, counting a sling not started and an empty Custom drawing", async () => {
    withSlings([drawn(true), { description: "", quantity: "" }, { description: "", quantity: "", drawing: { source: "custom", spec: null, graph: { nodes: [], legs: [] }, finished: false } }]);
    start("/fw/1");
    await opened();
    expect(note()).toBe("Slings B and C aren't finished, so their drawings won't print.");
  });

  it("shows a Custom drawing with no leg as in progress on the strip, though Done was pressed", async () => {
    withSlings([{ description: "", quantity: "2 sets", drawing: { source: "custom", spec: null, graph: { nodes: [], legs: [] }, finished: true } }, drawn(true)]);
    start("/fw/1");
    await opened();
    const strip = within(screen.getByRole("navigation", { name: /^Slings on this FW/ }));
    expect(strip.getByRole("button", { name: /^Sling A/ }).textContent).toBe("Sling AIn progressDrawing in Custom");
    expect(strip.getByRole("button", { name: /^Sling B/ }).textContent).not.toContain("In progress");
    expect(note()).toBe("Sling A isn't finished, so its drawing won't print.");
  });

  it("says nothing when every drawing prints, or a sling is only typed text", async () => {
    withSlings([drawn(true), { description: "2 pcs shackle 4.75T", quantity: "2 lengths" }]);
    start("/fw/1");
    await opened();
    expect(note()).toBeUndefined();
  });

  it("keeps quiet while changes are unsaved, but Ctrl+P then says it too", async () => {
    const user = userEvent.setup();
    withSlings([drawn(true), drawn(false)]);
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
    expect(note()).toBeUndefined();
    expect(document.querySelectorAll(".printed-note")).toHaveLength(1); // its room is kept, so the sling doesn't move up
    printEvent("beforeprint");
    expect(note()).toBe("Sling B isn't finished, so its drawing won't print.");
    printEvent("afterprint");
    expect(note()).toBe("Sling B isn't finished, so its drawing won't print.");
  });
});

describe("The mouse wheel over a number box", () => {
  /** What the browser does: a wheel turn over the number box in use steps it, unless the box is read-only or the turn was stopped. */
  const wheelOver = (box: HTMLInputElement) => {
    const e = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
    box.dispatchEvent(e);
    if (!e.defaultPrevented && document.activeElement === box && !box.readOnly) { box.stepDown(); box.dispatchEvent(new Event("input", { bubbles: true })); }
    return e;
  };

  it("leaves the number alone and lets the page scroll, and the box can still be typed in", async () => {
    const user = userEvent.setup();
    const spec = SAMPLE_SPECS.altechA;
    fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings: [{ description: "", quantity: "4 sets", drawing: { source: "guided", spec: { ...spec, qty: "4" }, graph: layout(spec), finished: true } }] }));
    start("/fw/1");
    const box = await screen.findByRole("spinbutton", { name: "Quantity" }) as HTMLInputElement;
    await user.click(box);
    const e = wheelOver(box);
    expect(box.value).toBe("4");
    expect(e.defaultPrevented).toBe(false); // the page scrolls
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(document.activeElement).toBe(box);
    await user.type(box, "2");
    expect(box.value).toBe("42");
  });
});

describe("Someone saved the FW while it was open here", () => {
  /** FW 1 open here with an unsaved customer, and version 2 saved by a colleague meanwhile. */
  const clash = async () => {
    const user = userEvent.setup();
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /D\/O 09\/0974/ }));
    const customer = screen.getByLabelText("Customer");
    await user.clear(customer);
    await user.type(customer, "Mine");
    const was = fws.get(1)!;
    fws.set(1, { ...was, currentVersion: 2, data: { ...was.data, requestor: "Colleague" }, versions: [{ version: 2, savedAt: "2026-11-30T10:30:00Z", note: "Saved" }, ...was.versions] });
    return user;
  };
  const saveIt = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: "Save" }));

  it("saves nothing at first and says so, then saves on top only when told to", async () => {
    const user = await clash();
    await saveIt(user);
    const note = await screen.findByRole("alert");
    expect(note.textContent).toContain("Not saved. Version 2 was saved on another screen");
    expect(fws.get(1)!.data.requestor).toBe("Colleague");
    expect(within(note).getByRole("link", { name: "See version 2 in a new tab" }).getAttribute("href")).toBe("/fw/1");

    await user.click(within(note).getByRole("button", { name: "Save mine as version 3" }));
    await waitFor(() => expect(fws.get(1)!.currentVersion).toBe(3));
    expect(fws.get(1)!.data.customer).toBe("Mine");
    expect(fws.get(1)!.versions.map((v) => v.version)).toEqual([3, 2, 1]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("can take the newer version instead, asking before the changes here go", async () => {
    const user = await clash();
    await saveIt(user);
    await user.click(await screen.findByRole("button", { name: "Discard mine, use version 2" }));
    await user.click(await screen.findByRole("button", { name: "Discard changes" }));
    expect(await screen.findByText("FW-1 · version 2")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fws.get(1)!.currentVersion).toBe(2);
  });

  it("still notices after a print, whose answer names the newer version", async () => {
    const user = userEvent.setup();
    start("/fw/1");
    const title = await screen.findByRole("button", { name: /D\/O 09\/0974/ });
    const was = fws.get(1)!;
    fws.set(1, { ...was, currentVersion: 2, data: { ...was.data, requestor: "Colleague" }, versions: [{ version: 2, savedAt: "2026-11-30T10:30:00Z", note: "Saved" }, ...was.versions] });
    await act(async () => { window.dispatchEvent(new Event("beforeprint")); window.dispatchEvent(new Event("afterprint")); });
    expect(printed).toEqual([[1, 1]]);
    expect(screen.getByText("FW-1 · version 1")).toBeTruthy();
    await user.click(title);
    await user.type(screen.getByLabelText("Customer"), "!");
    await saveIt(user);
    expect((await screen.findByRole("alert")).textContent).toContain("Not saved.");
    expect(fws.get(1)!.data.requestor).toBe("Colleague");
  });
});

describe("A finished sling with details missing", () => {
  const sling = (spec: Spec): SlingDraft => ({ description: "", quantity: "2 sets", drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
  const open = async (spec: Spec) => {
    fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings: [sling(spec)] }));
    start("/fw/1");
    return screen.findByRole("region", { name: "Sling A" });
  };

  it("says how many in amber instead of Drawn, on its card, and beside Print, which still works", async () => {
    const tag = await open({ ...SAMPLE_SPECS.altechA, headSize: "" });
    expect(within(tag).getByRole("button", { name: "1 detail missing" })).toBeTruthy();
    expect(within(tag).queryByText("Drawn")).toBeNull();
    expect(screen.getByRole("button", { name: /^Sling A.*1 missing/ })).toBeTruthy();
    expect(screen.getByText("Sling A has details missing, and prints without them.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Print" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("says Drawn, and nothing beside Print, when nothing is missing", async () => {
    const tag = await open(SAMPLE_SPECS.altechA);
    expect(within(tag).getByText("Drawn")).toBeTruthy();
    expect(screen.queryByText(/details missing/)).toBeNull();
  });
});

describe("Copying a sling within an FW", () => {
  const drawn = (spec: Spec): SlingDraft => ({ description: "Tag in red", quantity: "2 sets", drawing: { source: "guided", spec, graph: layout(spec), finished: true } });
  const open = (slings: SlingDraft[]) => {
    fws.set(1, detail(1, { ...emptyFw("2026-11-30"), doNo: "09/0974", customer: "Altech", slings }));
    start("/fw/1");
    return screen.findByRole("region", { name: "Sling A" });
  };
  const copyButton = () => screen.queryByRole("button", { name: /^Copy Sling/ });

  it("adds the sling on screen as the last one and shows it; changing the copy leaves the first alone", async () => {
    const user = userEvent.setup();
    const a = drawn(SAMPLE_SPECS.altechA);
    await open([a, drawn(SAMPLE_SPECS.altechB)]);
    await user.click(screen.getByRole("button", { name: "Copy Sling A" }));
    expect(screen.getByRole("button", { name: /^Sling C/ }).getAttribute("aria-current")).toBe("true");

    const c = screen.getByRole("region", { name: "Sling C" });
    const qty = within(c).getByRole("spinbutton", { name: "Quantity" });
    await user.clear(qty);
    await user.type(qty, "5");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fws.get(1)!.currentVersion).toBe(2));
    const { slings } = fws.get(1)!.data;
    expect(slings.map((s) => s.quantity)).toEqual(["2 sets", "2 sets", "5 sets"]);
    expect(slings[0]).toEqual(a);
    expect(slings[2]!.drawing!.graph).toEqual(a.drawing!.graph);
    expect(slings[2]!.description).toBe("Tag in red");
  });

  it("isn't offered for a sling with no finished drawing, or once there are 4", async () => {
    const user = userEvent.setup();
    const a = drawn(SAMPLE_SPECS.altechA);
    await open([a, { ...a, drawing: { ...a.drawing!, finished: false } }, { description: "", quantity: "" }]);
    await user.click(screen.getByRole("button", { name: /^Sling B/ }));
    expect(copyButton()).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Sling C/ }));
    expect(copyButton()).toBeNull();
    await user.click(screen.getByRole("button", { name: /^Sling A/ }));
    await user.click(copyButton()!);
    expect(screen.getByRole("button", { name: /^Sling D/ })).toBeTruthy();
    expect(copyButton()).toBeNull();
    expect(screen.queryByRole("button", { name: "Add sling" })).toBeNull();
  });
});
