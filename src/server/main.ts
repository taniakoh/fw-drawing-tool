import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { mkdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./app.js";
import { openDb } from "./repo.js";
import { seedIfEmpty } from "./seed.js";

const dbFile = resolve(process.env.DB_FILE ?? "data/fw.db");
mkdirSync(dirname(dbFile), { recursive: true });
const db = openDb(dbFile);
if (process.env.SEED_SAMPLES !== "false") seedIfEmpty(db);

const app = new Hono();
app.get("/healthz", (c) => c.text("ok"));
app.route("/api", api(db));

// In production the built client sits next to the server bundle.
const clientDir = join(dirname(fileURLToPath(import.meta.url)), "../client");
const root = relative(process.cwd(), clientDir);
app.use("/*", serveStatic({ root }));
app.get("/*", serveStatic({ root, path: "index.html" }));

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => console.log(`FW tool on http://localhost:${port} (db ${dbFile})`));
