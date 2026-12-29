import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FwDetail } from "../../src/shared/fw";

export { expect };

/** The made-up FWs a new database starts with (src/shared/samples.ts), by id. */
export const SAMPLE = { singmar: 1, sms: 2, hoLee: 3, altech: 4, fourSlings: 5 };
/** The id the next new FW gets. */
export const NEXT_ID = 6;

const freePort = () => new Promise<number>((resolve, reject) => {
  const s = createServer();
  s.once("error", reject);
  s.listen(0, () => { const { port } = s.address() as AddressInfo; s.close(() => resolve(port)); });
});

/** Starts the built server on its own port and a new temporary database, which it fills with the made-up samples. */
async function startServer() {
  const dir = mkdtempSync(join(tmpdir(), "fw-e2e-"));
  const port = await freePort();
  const child = spawn(process.execPath, ["dist/server/main.js"], {
    env: { ...process.env, PORT: String(port), DB_FILE: join(dir, "fw.db"), SEED_SAMPLES: "true" },
    stdio: "pipe",
  });
  let log = "";
  const exited = new Promise<void>((r) => child.once("exit", () => r()));
  const stop = async () => {
    child.kill();
    await exited;
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  try {
    // ready once this very process says so: another test's server answering on the port would not do
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`The server didn't start in 20 s.\n${log}`)), 20_000);
      const read = (b: Buffer) => { log += b; if (log.includes("FW tool on http")) { clearTimeout(t); resolve(); } };
      child.stdout.on("data", read);
      child.stderr.on("data", read);
      void exited.then(() => { clearTimeout(t); reject(new Error(`The server stopped while starting.\n${log}`)); });
    });
  } catch (e) {
    await stop();
    throw e;
  }
  return { url: `http://localhost:${port}`, stop };
}

export const test = base.extend<{ baseURL: string; trouble: void }>({
  baseURL: async ({}, use) => {
    const server = await startServer();
    await use(server.url);
    await server.stop();
  },
  /** Fails a test whose page had an error, a failed server call, or a request to anywhere but the app (ADR 0001: no internet). */
  trouble: [async ({ page, baseURL }, use) => {
    const found: string[] = [];
    page.on("pageerror", (e) => found.push(`page error: ${e.message}`));
    page.on("response", (r) => { if (r.status() >= 500) found.push(`${r.status()} from ${r.url()}`); });
    page.on("request", (r) => { if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(`${baseURL}/`)) found.push(`outside request: ${r.url()}`); });
    await use();
    expect(found).toEqual([]);
  }, { auto: true }],
});

/** The FW as the server has it saved. */
export async function savedFw(request: APIRequestContext, id: number): Promise<FwDetail> {
  const res = await request.get(`/api/fws/${id}`);
  expect(res.status()).toBe(200);
  return await res.json() as FwDetail;
}

export const bar = (page: Page) => page.getByRole("banner");

/** Press Save and wait until the app says which version it made. */
export async function save(page: Page, version: number) {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(`Saved as version ${version}`)).toBeVisible();
}

/** Start a new FW, which opens on the drawing question, and fill in D/O No. and customer from its title. */
export async function newFw(page: Page, doNo: string, customer: string) {
  await page.goto("/fw/new");
  await expect(page.getByRole("heading", { name: "How do you want to draw this sling?" })).toBeVisible();
  await bar(page).getByRole("button", { name: "Add D/O No. and customer" }).click();
  const details = page.getByRole("group", { name: "FW details" });
  await details.getByLabel("D/O No.").fill(doNo);
  await details.getByLabel("Customer").fill(customer);
  await details.getByRole("button", { name: "Done" }).click();
}

export async function createFw(page: Page) {
  await page.getByRole("button", { name: "Create FW" }).click();
  await expect(page).toHaveURL(new RegExp(`/fw/${NEXT_ID}$`));
}

/** Change the customer of the FW on screen. */
export async function setCustomer(page: Page, customer: string) {
  await bar(page).getByRole("button", { expanded: false }).filter({ hasText: "D/O" }).click();
  const details = page.getByRole("group", { name: "FW details" });
  await details.getByLabel("Customer").fill(customer);
  await details.getByRole("button", { name: "Done" }).click();
}

/** Type into a part list picker and click the entry of that name, as on its list ("20mm"). */
export async function pick(page: Page, name: string, entry: string) {
  const box = page.getByRole("combobox", { name, exact: true });
  await box.fill(entry);
  await page.getByRole("option", { name: entry, exact: true }).click();
  await expect(box).toHaveValue(entry);
}

/** The Materials list on screen, a string per row. */
export const materials = (page: Page) => page.getByRole("region", { name: "Materials" }).getByRole("row");
export const drawing = (page: Page) => page.getByRole("img", { name: "Sling drawing" });
