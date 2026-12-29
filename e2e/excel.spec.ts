import { readFile } from "node:fs/promises";
import { hostname } from "node:os";
import type { Page } from "@playwright/test";
import { expect, SAMPLE, save, setCustomer, test } from "./support/app";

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
  expect(rows[0]).toEqual(["FW", "Version", "D/O No.", "Customer", "Sling", "Item", "Size", "Quantity", "Unit", "Flag"]);
  const singmar = rows.filter((r) => r[0] === "FW-1");
  expect(singmar.map((r) => [r[2], r[3], r[4], r[7]])).toEqual([
    ["09/0974", "Singmar", "A", "8"], ["09/0974", "Singmar", "A", "4"], ["09/0974", "Singmar", "A", "4"],
  ]);
  expect(new Set(rows.slice(1).map((r) => r[0]))).toEqual(new Set(["FW-1", "FW-2", "FW-3", "FW-4", "FW-5"]));

  // the address Excel refreshes from names this computer, not "localhost", on the port the app is on
  const link = new URL(/url="([^"]+)"/.exec(files.get("xl/connections.xml")!)![1]!);
  expect(link.hostname).toBe(hostname().toLowerCase());
  expect(link.port).toBe(new URL(baseURL).port);
  const refresh = async () => {
    const res = await request.get(link.pathname);
    expect(res.status()).toBe(200);
    return rowsIn(page, await res.text(), "text/html");
  };
  expect(await refresh()).toEqual(rows);

  await page.goto(`/fw/${SAMPLE.singmar}`);
  await setCustomer(page, "Singmar Test Yard");
  await page.getByRole("region", { name: "Materials" }).getByLabel("Quantity").getByRole("spinbutton").fill("5");
  await save(page, 2);
  const after = (await refresh()).filter((r) => r[0] === "FW-1");
  expect(after).toHaveLength(3);
  for (const r of after) expect(r.slice(1, 4)).toEqual(["2", "09/0974", "Singmar Test Yard"]);
  expect(after.map((r) => r[7])).toEqual(["20", "10", "10"]); // 5 lengths now, not 2
});
