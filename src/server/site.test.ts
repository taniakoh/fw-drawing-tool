import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { dropOldPages, site } from "./site.js";

const dir = mkdtempSync(join(tmpdir(), "fw-site-"));
mkdirSync(join(dir, "assets"));
writeFileSync(join(dir, "index.html"), "<title>FW</title>");
writeFileSync(join(dir, "assets/index-abc.js"), "1");

describe("Serving the built client", () => {
  it("lets browsers keep the built files, but check the page on every visit", async () => {
    const app = site(dir);
    const js = await app.request("/assets/index-abc.js");
    expect([js.status, js.headers.get("Cache-Control")]).toEqual([200, "public, max-age=31536000, immutable"]);
    for (const path of ["/", "/fw/3"]) {
      const page = await app.request(path);
      expect(await page.text()).toContain("<title>FW</title>");
      expect(page.headers.get("Cache-Control")).toBe("no-cache");
    }
  });

  it("answers 404 for a file from an older release, not the page", async () => {
    const r = await site(dir).request("/assets/index-old.js");
    expect([r.status, r.headers.get("Cache-Control")]).toEqual([404, null]);
  });

  it("tells each browser once, with its first data, to drop pages kept from older releases", async () => {
    const app = new Hono().use("/api/*", dropOldPages).get("/api/fws", (c) => c.json([]));
    const first = await app.request("/api/fws");
    expect(first.headers.get("Clear-Site-Data")).toBe('"cache"');
    const cookie = first.headers.get("Set-Cookie")!.split(";")[0]!;
    const next = await app.request("/api/fws", { headers: { cookie: `other=2; ${cookie}` } });
    expect([next.status, next.headers.get("Clear-Site-Data"), next.headers.get("Set-Cookie")]).toEqual([200, null, null]);
  });
});
