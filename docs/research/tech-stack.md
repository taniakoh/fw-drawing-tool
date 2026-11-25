# Tech stack research: FW drawing tool

Researched 25 Nov 2026 against vendor docs, pricing pages and GitHub repos. Prices are in USD and change often, so check them again before committing.

## Summary and recommended stack

Build one TypeScript codebase. The front end is a **React + Vite SPA that draws slings as plain SVG**: parametric components for guided drawing, plus a small custom drag, snap and connect layer for freehand. No diagram library. The back end is a **small Hono (or Fastify) Node API in the same process**, which also serves the built SPA. Data lives in **one SQLite file** through Drizzle. Each save writes an immutable JSON snapshot row, which gives version history and revert. Print with **CSS `@page { size: A4 }`** and the browser's own "Save as PDF", so there is no headless browser to ship. For staging, use **Fly.io in Singapore (`sin`)**: one Machine, one volume and app-level basic auth. On C&C's server, install **Node LTS and the app folder as a Windows service** (WinSW or NSSM), with a scheduled SQLite backup to a second disk or NAS. Staging and production then run the same Node process and the same SQLite file. Docker only appears on staging.

## 1. Diagram / canvas library

The drawings are small line art: triangles, ovals, hooks and dimension arrows. They must print crisply on A4, so vector output (SVG) matters more than performance with thousands of objects.

| Option | Render | Drag / snap / connect | Crisp print | Licence | Fit |
|---|---|---|---|---|---|
| Plain SVG + React | SVG | Drag via pointer events; snap/connect hand-written (simple for anchor points) | Native vector | n/a | **Best**: full control, prints as-is |
| Konva / react-konva 19.3 | Canvas | `draggable` built in; snap by hand | Raster only; export is pixels at `pixelRatio` | MIT | Weak for print |
| tldraw SDK | DOM/SVG | Rich (bindings, arrows) | Good | **Needs a licence key in production**: 100-day trial, then commercial licence (price on request); hobby licence is non-commercial with watermark | Overkill + cost |
| Excalidraw | Canvas | Arrows bind to shapes | SVG export | MIT | Hand-drawn look is wrong for a workshop form |
| Fabric.js 6.x | Canvas | Move/scale/rotate; aligning guides as a separate extension; no connectors | SVG export | MIT | Possible, but you fight its object model |
| JointJS core | SVG | Ports/links built in | Native vector | MPL 2.0 core; JointJS+ $3,468 per developer (perpetual) | Strong fallback if snapping gets hard |
| React Flow (`@xyflow/react`) | HTML nodes | Node/edge graphs | Mixed | MIT; Pro subscription optional | Graph editor, not a parts drawing |

Sources: react-konva https://github.com/konvajs/react-konva · Konva export is raster https://konvajs.org/docs/data_and_serialization/High-Quality-Export.html, https://konvajs.org/docs/sandbox/Canvas_to_PDF.html · tldraw licence https://tldraw.dev/community/license · Excalidraw https://github.com/excalidraw/excalidraw · Fabric https://github.com/fabricjs/fabric.js · JointJS https://www.jointjs.com/license · React Flow https://github.com/xyflow/xyflow

**Recommendation:** plain SVG. Guided mode is then a pure function from the sling to SVG, and freehand mode reuses the same part components with anchor points to snap to. The same SVG renders on screen and in print. If freehand needs real port-and-link routing, JointJS core is the fallback (open source, SVG).

## 2. App framework and language

| Option | Pros | Cons |
|---|---|---|
| **React + Vite SPA + Hono/Fastify API** | One language; tiny server; the same process serves the static files; easy to run as a Windows service | You wire up routing and the API yourself (small job) |
| Next.js | Batteries included | Server components and build output are more than a LAN tool needs; heavier to self-host on Windows |
| SvelteKit | Small, fast | Smaller ecosystem for SVG editors |
| Django / FastAPI | Mature admin (Django) | Two languages; Python packaging and services on Windows add friction |

Hono has built-in basic auth (`app.use('/*', basicAuth({...}))`), which covers staging protection: https://hono.dev/docs/middleware/builtin/basic-auth. Node 22, 24 and 26 are all listed as LTS: https://nodejs.org/en/about/previous-releases. Use the newest LTS.

## 3. Storage and version history

| Option | Backup on Windows | Ops | Notes |
|---|---|---|---|
| **SQLite (one file)** | Copy the file via the backup API or `VACUUM INTO` on a schedule | None | 5-20 users on a LAN is well within single-writer limits |
| PostgreSQL | `pg_dump` + a Windows service | A second service to install and upgrade | Not needed at this scale |

Drivers: Drizzle supports `better-sqlite3`, `libsql` and `node:sqlite` (https://orm.drizzle.team/docs/get-started-sqlite). `better-sqlite3` is MIT with prebuilt binaries (https://github.com/WiseLibs/better-sqlite3), but it is a native addon. The built-in `node:sqlite` has no native addon, has needed no flag since v22.13/v23.4, is a **release candidate (Stability 1.2) since v25.7**, and documents `sqlite.backup()` (https://nodejs.org/api/sqlite.html). That makes packaging simpler (see section 4).

**Version history:** use a `fw` table (D/O No., customer, current version id) plus an append-only `fw_version` table (fw id, n, saved_at, saved_by name, JSON of slings/legs/parts). Revert copies an old snapshot forward as a new version, so nothing is lost. Search D/O No. and customer with indexed columns, or SQLite FTS5 if needed. The catalogue (low thousands of rows) is a normal table.

## 4. Packaging for a Windows server with no IT

| Option | Install / update | Caveats |
|---|---|---|
| **Node LTS installer + app folder + WinSW/NSSM service** | Install Node once; update = replace folder, restart service | NSSM's last stable release is 2.24 (2014); Windows 10 Creators Update or later needs pre-release 2.24-101 (2017) (https://nssm.cc/download). WinSW and `node-windows` are alternatives (not verified here) |
| Node SEA single `.exe` | Copy one file | SEA is "Active development" (1.1); the asset VFS (v26.9) is "Early development"; native addons must be extracted to temp and loaded with `process.dlopen` (https://nodejs.org/api/single-executable-applications.html). With `node:sqlite` there is no addon, so this becomes viable later |
| Bun `--compile` | One file | Docs URL had moved during research, so not verified. Also a different runtime from staging |
| Docker Desktop on Windows | Same image as staging | Free only under 250 staff **and** under US$10M revenue (https://www.docker.com/pricing/faq/). The plain Engine binaries on Windows run Windows containers only, not Linux (https://docs.docker.com/engine/install/binaries/), so Linux containers need Docker Desktop. Too much for a box with no IT |
| Desktop wrapper (Electron etc.) | Per-PC install | Wrong shape: the data must be shared across users |

**Recommendation:** in phase 2, install Node LTS and a zipped app folder, run it as a service with WinSW or NSSM, and add `install.ps1` / `update.ps1` / `backup.ps1` scripts plus a Task Scheduler backup job. Revisit Node SEA once its VFS stabilises.

## 5. Hosted staging (Singapore)

| Host | Cost for this app | SQLite volume | Singapore | Password |
|---|---|---|---|---|
| **Fly.io** | shared-cpu-1x 256 MB = $2.19/mo (US price; `sin` costs more, about +27% in Fly's 1 GB example); volumes $0.15/GB/mo; $5/mo usage included once a card is added | Yes; one volume per Machine; daily snapshots kept 5 days | Yes (`sin`) | App-level (Hono basic auth) |
| Railway | Hobby $5/mo including $5 usage; Free plan sleeps and caps volumes at 0.5 GB | Yes; 5 GB on Hobby, $0.15/GB | Yes (Southeast Asia Metal) | App-level |
| Render | Free tier spins down after 15 min and **cannot use disks** | Paid only; single instance; seconds of downtime per deploy | Yes | App-level |

Sources: https://docs.fly.io/about/pricing · https://docs.fly.io/volumes/overview · https://railway.com/pricing · https://docs.railway.com/reference/deployment-regions · https://render.com/docs/free · https://render.com/docs/disks · https://render.com/docs/regions. Render's paid prices did not render on its pricing page when fetched.

**Recommendation:** Fly.io `sin`, 1 Machine + 1 GB volume. That should cost a few dollars a month and likely fall inside the included usage. Railway Hobby is the simplest-UX alternative.

## 6. Printing A4

| Option | Offline | Fidelity | Cost |
|---|---|---|---|
| **Browser print + CSS `@page { size: A4 }`** | Yes | SVG prints as vectors; users pick "Save as PDF" when they need a file | None. `size` is Baseline 2024 (https://developer.mozilla.org/en-US/docs/Web/CSS/@page/size) |
| Server-side Playwright/Puppeteer | Needs a 180-280 MB browser binary downloaded at install, or `channel: 'msedge'` to drive the server's installed Edge (https://playwright.dev/docs/browsers) | Identical PDFs every time | Heavy install; another moving part |
| Client-side PDF (pdf-lib, jsPDF, react-pdf) | Yes | You lay out the form twice (screen + PDF) | Double maintenance (libraries not verified here) |

**Recommendation:** print CSS first. Add a server PDF later only if C&C needs to email or archive PDFs automatically. If so, use Playwright with `channel: 'msedge'`, since Edge is already on Windows.

## Open questions for the human

1. What OS and specs does C&C's office server have, and does it stay on 24/7? Is there a NAS or second disk for backups?
2. Who installs updates: a C&C staff member running a script, or the developer over remote access?
3. Is "no logins" final? Version history records "saved by", so should that be a name picked from a list?
4. Do they need PDF files (email, archive), or is paper only?
5. Is staging basic auth with one shared password enough?
6. Does freehand mode need true connected links (moving a part drags its attached parts along), or just snap-to-anchor? This decides plain SVG vs JointJS.
