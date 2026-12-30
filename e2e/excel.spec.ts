import { readFile } from "node:fs/promises";
import { hostname } from "node:os";
import type { Page } from "@playwright/test";
import { bar, expect, SAMPLE, save, setCustomer, test } from "./support/app";

/** The files in the workbook. It is a zip that stores its files uncompressed, each after a header with its name and size. */
function unzip(zip: Buffer) {
  const files = new Map<string, string>();
  for (let at = 0; zip.readUInt32LE(at) === 0x04034b50;) {
    const size = zip.readUInt32LE(at + 18), name = zip.readUInt16LE(at + 26), start = at + 30 + name + zip.readUInt16LE(at + 28);
    files.set(zip.toString("utf8", at + 30, at + 30 + name), zip.toString("utf8", start, start + size));
    at = start + size;
  }
  return files;
}
/** The rows of a sheet or of the linked page, read by the browser's own parser. */
const rowsIn = (page: Page, text: string, type: "application/xml" | "text/html") => page.evaluate(([t, kind]) =>
  [...new DOMParser().parseFromString(t!, kind as DOMParserSupportedType).querySelectorAll("row, tr")]
    .map((r) => [...r.children].map((c) => c.textContent ?? "")), [text, type]);

test("Materials in Excel downloads every FW's materials, linked to a page that follows each save", async ({ page, request, baseURL }) => {
  await page.goto("/");
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Materials in Excel" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe("FW materials.xlsx");
  const files = unzip(await readFile(await file.path()));

  const rows = await rowsIn(page, files.get("xl/worksheets/sheet1.xml")!, "application/xml");
  expect(rows[0]).toEqual(["Required by", "Required time", "D/O No.", "Customer", "Sling", "Item", "Size", "Quantity", "Unit", "Flag", "FW date", "FW", "Version", "Last refreshed"]);
  const singmar = rows.filter((r) => r[11] === "FW-1");
  expect(singmar.map((r) => [r[2], r[3], r[4], r[7]])).toEqual([
    ["09/0974", "Singmar", "A", "8"], ["09/0974", "Singmar", "A", "4"], ["09/0974", "Singmar", "A", "4"],
  ]);
  expect(new Set(rows.slice(1).map((r) => r[11]))).toEqual(new Set(["FW-1", "FW-2", "FW-3", "FW-4", "FW-5"]));

  // the address Excel refreshes from names this computer, not "localhost", on the port the app is on
  const link = new URL(/url="([^"]+)"/.exec(files.get("xl/connections.xml")!)![1]!);
  expect(link.hostname).toBe(hostname().toLowerCase());
  expect(link.port).toBe(new URL(baseURL).port);
  const refresh = async () => {
    const res = await request.get(link.pathname);
    expect(res.status()).toBe(200);
    return rowsIn(page, await res.text(), "text/html");
  };
  // "Last refreshed", the last column, moves on with the clock
  const settled = (all: string[][]) => all.map((r) => r.slice(0, -1));
  const pulled = await refresh();
  expect(settled(pulled)).toEqual(settled(rows));
  expect(pulled.slice(1).every((r) => Number(r.at(-1)) >= Number(rows[1]!.at(-1)))).toBe(true);
  expect([singmar[0]![10], singmar[0]![0], singmar[0]![1]]).toEqual(["46281", "46282", "0.5"]); // 16 Sep 2026, needed 17 Sep at 12:00

  await page.goto(`/fw/${SAMPLE.singmar}`);
  await setCustomer(page, "Singmar Test Yard");
  const keyDue = async (day: string, time: string) => {
    await bar(page).getByRole("button", { name: /Singmar Test Yard/ }).click();
    await page.getByLabel("Required by date").fill(day);
    await page.getByLabel("Required by time").fill(time);
    await page.getByRole("button", { name: "Done", exact: true }).click();
  };
  await keyDue("2026-09-21", "15:45");
  await page.getByRole("region", { name: "Materials" }).getByLabel("Quantity").getByRole("spinbutton").fill("5");
  await save(page, 2);
  const after = (await refresh()).filter((r) => r[11] === "FW-1");
  expect(after).toHaveLength(3);
  for (const r of after) expect([r[12], r[2], r[3]]).toEqual(["2", "09/0974", "Singmar Test Yard"]);
  expect(after.map((r) => r[7])).toEqual(["20", "10", "10"]); // 5 lengths now, not 2
  for (const r of after) expect([r[0], r[1], r[9]]).toEqual(["46286", "0.65625", ""]);

  // a year typed as "26": no date Excel can show, so the row says to check it
  await keyDue("0026-09-21", "15:45");
  await save(page, 3);
  for (const r of (await refresh()).filter((x) => x[11] === "FW-1")) expect([r[0], r[9]]).toEqual(["", "Check Required by date"]);
});
