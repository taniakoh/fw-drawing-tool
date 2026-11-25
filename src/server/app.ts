import { Hono } from "hono";
import type { Db } from "./repo.js";
import { createFw, duplicateFw, getFw, listFws, revertFw, saveFw } from "./repo.js";
import type { FwData } from "../shared/fw.js";

export function api(db: Db) {
  const app = new Hono();
  const idOf = (s: string) => Number.parseInt(s, 10);

  app.get("/fws", (c) => c.json(listFws(db, c.req.query("q") ?? "")));
  app.post("/fws", async (c) => c.json(createFw(db, await c.req.json<FwData>()), 201));
  app.get("/fws/:id", (c) => {
    const fw = getFw(db, idOf(c.req.param("id")));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.put("/fws/:id", async (c) => {
    const fw = saveFw(db, idOf(c.req.param("id")), await c.req.json<FwData>());
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.post("/fws/:id/revert/:version", (c) => {
    const fw = revertFw(db, idOf(c.req.param("id")), idOf(c.req.param("version")));
    return fw ? c.json(fw) : c.json({ error: "Not found" }, 404);
  });
  app.post("/fws/:id/duplicate", (c) => {
    const fw = duplicateFw(db, idOf(c.req.param("id")));
    return fw ? c.json(fw, 201) : c.json({ error: "Not found" }, 404);
  });
  return app;
}
