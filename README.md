# FW Drawing Tool

In-house tool for C&C International Trading Pte Ltd: draw wire rope and chain slings on a Fabrication Worksheet (FW) and work out the materials the workshop needs. Vocabulary is in [CONTEXT.md](CONTEXT.md); decisions are in [docs/adr](docs/adr); planning lives on the [Wayfinder map](https://github.com/taniakoh/fw-drawing-tool/issues/1).

## Docs

- [docs/source/requirements-spreadsheet.md](docs/source/requirements-spreadsheet.md): C&C's requirements spreadsheet, transcribed, with its part pictures.
- [docs/source/sample-worksheets.md](docs/source/sample-worksheets.md): four real FWs transcribed, and what they show.
- [docs/research/](docs/research/): rigging rules and tech stack research.
- [docs/adr/](docs/adr/): decisions.

## Stack

React + Vite + TypeScript in the browser, a small Hono server on Node, SQLite via better-sqlite3 + Drizzle. See [docs/research/tech-stack.md](docs/research/tech-stack.md).

## Develop

```
npm install
npm run dev        # web on http://localhost:5173, API on :8787
npm test
npm run typecheck
```

`npm run build` then `npm start` runs the production build on port 8787. Settings: `PORT`, `DB_FILE` (default `data/fw.db`), `SEED_SAMPLES=false` to skip the made-up sample FWs.

## Staging

Staging runs on the developer's Windows PC behind a Cloudflare quick tunnel (address changes on each restart). Needs `cloudflared`: either installed, or the portable exe (no admin) at `%LOCALAPPDATA%\fw-staging\bin\cloudflared.exe`:

```
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\fw-staging\bin" | Out-Null
Invoke-WebRequest https://github.com/cloudflare/cloudflared/releases/download/2026.10.7/cloudflared-windows-amd64.exe -OutFile "$env:LOCALAPPDATA\fw-staging\bin\cloudflared.exe"
```

```
powershell -ExecutionPolicy Bypass -File scripts\staging\deploy.ps1   # build, install, start, print address
powershell -ExecutionPolicy Bypass -File scripts\staging\url.ps1      # print current address
powershell -ExecutionPolicy Bypass -File scripts\staging\stop.ps1     # stop and remove the tasks
```

The staging copy and its database live in `%LOCALAPPDATA%\fw-staging`. Staging holds made-up data only.
