// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyFw, type FwData, type FwDetail } from "../shared/fw";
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
    save: async (id: number, data: FwData) => {
      const fw = fws.get(id)!;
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
  },
}));

const start = (path: string) => {
  history.replaceState(null, "", path);
  render(<ConfirmProvider><App /></ConfirmProvider>);
};
/** The browser's Back button. jsdom fires popstate asynchronously. */
const back = () => act(async () => {
  history.back();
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
    expect(document.title).toBe("D/O 09/0974 · Fabrication Worksheets");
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

  it("gives a new FW its own address once created, without leaving the blank form in history", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("button", { name: "New FW" }));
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
    await user.type(await screen.findByLabelText("Customer"), "Singmar");
    await user.click(screen.getByRole("button", { name: "Create FW" }));

    expect(screen.getByText("Needed to save")).toBeTruthy();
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

  it("asks before leaving unsaved changes, and Stay keeps them", async () => {
    const user = userEvent.setup();
    start("/");
    await user.click(await screen.findByRole("link", { name: "09/0974" }));
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    const customer = screen.getByDisplayValue("Altech");
    await user.type(customer, " Pte");

    await user.click(screen.getByRole("button", { name: "All FWs" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Stay" }));
    expect(location.pathname).toBe("/fw/1");
    // the details close when focus leaves them; the bar's title still shows the edited customer
    expect(screen.getByRole("heading", { name: /Altech Pte/ })).toBeTruthy();

    await back();
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    expect(location.pathname).toBe("/fw/1");
    await user.click(screen.getByRole("button", { name: "Leave" }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(location.pathname).toBe("/");
    expect(await screen.findByRole("heading", { name: "Fabrication Worksheets" })).toBeTruthy();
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
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(await screen.findByRole("button", { name: "Print" }));
    expect(document.querySelector(".fw-print__ver")?.textContent).toMatch(/^FW-1 · version 1 · printed \d+ \w{3}, \d+:\d\d [ap]m$/);
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(printed).toEqual([[1, 1]]);
    expect(await screen.findByText(/^Printed 25 Nov/)).toBeTruthy();
    // nothing changed yet: no note
    expect(screen.queryByText(/was printed/)).toBeNull();
  });

  it("says to print again after changing a printed FW, without blocking Save or Print", async () => {
    const user = userEvent.setup();
    fws.set(1, { ...fws.get(1)!, versions: [{ version: 1, savedAt: "2026-11-30T10:00:00Z", note: "Created", printedAt: "2026-11-30T10:05:00Z" }] });
    start("/fw/1");
    await user.click(await screen.findByRole("button", { name: /09\/0974/, expanded: false }));
    await user.type(screen.getByDisplayValue("Altech"), " Pte");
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
