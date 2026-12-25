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

Staging runs on the developer's Windows PC and is published with Tailscale Funnel, at a fixed address `https://<machine>.<tailnet>.ts.net`. The address changes only if the machine or the tailnet is renamed in the Tailscale admin console, so choose both names before sharing the link. Renaming either also stops every "Materials in Excel" file already downloaded from updating; staff then download it again (ADR 0004).

One-time setup (needs admin):

1. `winget install Tailscale.Tailscale`, then sign in from the Tailscale tray icon.
2. Optional: in the admin console, rename this machine (e.g. `fw-staging`) under **Machines** and choose a tailnet name under **DNS**.
3. The first `deploy.ps1` prints a link to approve HTTPS and Funnel for the tailnet and waits until it is approved.

```
powershell -ExecutionPolicy Bypass -File scripts\staging\deploy.ps1   # build, install, start, publish, print address
powershell -ExecutionPolicy Bypass -File scripts\staging\url.ps1      # print the address
powershell -ExecutionPolicy Bypass -File scripts\staging\stop.ps1     # stop, turn Funnel off, remove the task
```

The app runs as a scheduled task that also starts at logon. Tailscale keeps the Funnel setting across reboots. `tailscale funnel status` shows what is published.

The staging copy and its database live in `%LOCALAPPDATA%\fw-staging`. Staging holds made-up data only.
