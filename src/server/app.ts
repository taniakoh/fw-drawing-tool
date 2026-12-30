import { hostname } from "node:os";
import { Hono, type Context } from "hono";
import { materialRows, materialsPage, materialsWorkbook } from "./materialsFeed.js";
import type { Db } from "./repo.js";
import { changeParts, createFw, deleteFw, duplicateFw, getFw, listFws, listParts, OutOfDate, recordPrint, revertFw, saveFw } from "./repo.js";
import { FW_SORTS, type FwData } from "../shared/fw.js";
import { isPartChange } from "../shared/parts.js";

export function api(db: Db) {
  const app = new Hono();
  const idOf = (s: string) => Number.parseInt(s, 10);
  /** ?base=3: the version a change was made from. */
  const baseOf = (c: Context) => idOf(c.req.query("base") ?? "") || undefined;
  app.onError((e, c) => {
    if (e instanceof OutOfDate) return c.json({ error: e.message }, 409);
    console.error(e);
    return c.text("Internal Server Error", 500);
  });

  app.get("/fws", (c) => {
    const limit = idOf(c.req.query("limit") ?? "");
    const sort = FW_SORTS.find((s) => s === c.req.query("sort"));
    return c.json(listFws(db, c.req.query("q") ?? "", limit > 0 ? limit : undefined, sort));
  });
  app.post("/fws", async (c) => c.json(createFw(db, await c.req.json<FwData>()), 201));
  app.get("/fws/:id", (c) => {
    const fw = getFw(db, idOf(c.req.param("id")));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.put("/fws/:id", async (c) => {
    const fw = saveFw(db, idOf(c.req.param("id")), await c.req.json<FwData>(), undefined, baseOf(c));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.post("/fws/:id/revert/:version", (c) => {
    const fw = revertFw(db, idOf(c.req.param("id")), idOf(c.req.param("version")), baseOf(c));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.post("/fws/:id/print/:version", (c) => {
    const fw = recordPrint(db, idOf(c.req.param("id")), idOf(c.req.param("version")));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.post("/fws/:id/duplicate", (c) => {
    const fw = duplicateFw(db, idOf(c.req.param("id")));
    return fw ? c.json(fw, 201) : c.json({ error: "Not found" }, 404);
  });
  app.delete("/fws/:id", (c) => (deleteFw(db, idOf(c.req.param("id"))) ? c.json({ deleted: true }) : c.json({ error: "Not found" }, 404)));
  // The linked Excel sheet (#97): the workbook staff download once, and the page it then pulls its rows from.
  app.get("/materials", (c) => c.html(materialsPage(materialRows(db)), 200, { "Cache-Control": "no-store" }));
  app.get("/materials.xlsx", (c) => {
    // The link goes to the address the workbook was downloaded from; behind staging's tunnel that is https.
    const url = new URL(c.req.url);
    if (c.req.header("x-forwarded-proto") === "https") url.protocol = "https:";
    // "localhost" is a different computer for everyone the file is passed to, so the link names this one.
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) url.hostname = hostname();
    const page = `${url.origin}${url.pathname.replace(/\.xlsx$/, "")}`;
    return c.body(new Uint8Array(materialsWorkbook(materialRows(db), page)), 200, {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="FW materials.xlsx"',
      "Cache-Control": "no-store",
    });
  });
  app.get("/parts", (c) => c.json(listParts(db)));
  app.post("/parts", async (c) => {
    const body: unknown = await c.req.json().catch(() => null);
    if (!isPartChange(body)) return c.json({ error: "That isn't a part list change." }, 400);
    const r = changeParts(db, body);
    return "error" in r ? c.json(r, 400) : c.json(r);
  });
  return app;
}
