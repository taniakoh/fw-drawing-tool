import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type MiddlewareHandler } from "hono";
import { relative } from "node:path";

/** How long a browser may keep what was served, once something was. */
const keep = (how: string): MiddlewareHandler => async (c, next) => {
  await next();
  if (c.res.ok) c.res.headers.set("Cache-Control", how);
};

/**
 * Releases before 25 Dec 2026 sent the page without "no-cache", so a browser that kept it can go on opening the old app
 * without asking the server. That old app does still ask for its data: the first answer each browser gets tells it, once,
 * to drop what it kept, and its next visit opens the current release. (Browsers heed this over https and on localhost.)
 */
export const dropOldPages: MiddlewareHandler = async (c, next) => {
  await next();
  if (/(^|;\s*)fw-cache=1(;|$)/.test(c.req.header("cookie") ?? "")) return;
  c.res.headers.set("Clear-Site-Data", '"cache"');
  c.res.headers.append("Set-Cookie", "fw-cache=1; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly");
};

/** The built client in `dir`. */
export function site(dir: string) {
  const app = new Hono();
  const root = relative(process.cwd(), dir);
  // Built files have a hash of their contents in their name, so a browser can keep them for good. A file from an
  // older release is answered with 404, not with the page.
  app.get("/assets/*", keep("public, max-age=31536000, immutable"), serveStatic({ root }), (c) => c.notFound());
  // The page itself is checked on every visit, so a new release shows at once.
  app.get("/*", keep("no-cache"), serveStatic({ root }), serveStatic({ root, path: "index.html" }));
  return app;
}
