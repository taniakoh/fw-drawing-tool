import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./app.js";
import { openDb } from "./repo.js";
import { seedIfEmpty } from "./seed.js";
import { dropOldPages, site } from "./site.js";

const dbFile = resolve(process.env.DB_FILE ?? "data/fw.db");
mkdirSync(dirname(dbFile), { recursive: true });
const db = openDb(dbFile);
if (process.env.SEED_SAMPLES !== "false") seedIfEmpty(db);

const app = new Hono();
app.use(compress());
app.get("/healthz", (c) => c.text("ok"));
app.use("/api/*", dropOldPages);
app.route("/api", api(db));
// In production the built client sits next to the server bundle.
app.route("/", site(join(dirname(fileURLToPath(import.meta.url)), "../client")));

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => console.log(`FW tool on http://localhost:${port} (db ${dbFile})`));
