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
npm run test:e2e   # end to end, about 2 minutes
```

`npm run test:e2e` builds the app and drives it in Microsoft Edge, one file per area in `e2e/`: FWs, versions, Guided, Custom, part lists, print and the Excel file. Every test starts its own server on a free port with a temporary database of made-up FWs, so it never touches staging or `data/fw.db`. One area alone: `npm run test:e2e -- e2e/print`.

If `npm install` fails compiling `better-sqlite3`, run `npm install --ignore-scripts`: the package already includes its Windows build.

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

## Backup and restore

Deleting an FW in the app is for good (ADR 0003), so a backup is the only way back. Two scripts in `scripts/backup` do it. They run on the server itself and need no internet.

### Set up, once

The app folder on the server must include `scripts\backup` beside `node_modules`.

1. Make a folder for the copies on a **second disk or a NAS**, not the disk the database is on.
2. In `scripts\backup`, copy `settings.example.psd1` to `settings.psd1`. Open it in Notepad and fill in the paths; each one is explained there.
3. Open PowerShell in the app folder and take a first backup:

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\backup.ps1
   ```

   It should print `OK:`, with the number of FWs and versions copied. Staff can keep using the app meanwhile.
4. In Windows **Task Scheduler**, choose **Create Task**:
   - **General**: "Run whether user is logged on or not", with an account that can open the database and the backup folder.
   - **Triggers**: daily, at a time the server is on.
   - **Actions**: Start a program, `powershell.exe`, with the arguments `-NoProfile -ExecutionPolicy Bypass -File "<app folder>\scripts\backup\backup.ps1"`.
   - **Settings**: tick "Run task as soon as possible after a scheduled start is missed".
5. Right-click the task, choose **Run**, and check that a new file is in the folder.

Each copy is one file named by date and time, e.g. `fw-2026-12-25_190000.db`. It is checked before it counts, and only then are copies beyond `Keep` (30 unless changed) deleted. 30 daily copies reach back about a month.

**Look once a week** that the newest file is recent. If not, the last lines of the log (`LogFile` in the settings) say why. Nobody is alerted when a backup fails.

### Restore

This brings back **everything** as it was at the backup: FWs and versions saved after it are no longer in the app. Tell staff first.

1. See which backups there are (this changes nothing):

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\restore.ps1
   ```
2. Stop the app.
3. Restore one, by its name from the list:

   ```
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup\restore.ps1 -Backup fw-2026-12-25_190000.db
   ```
4. When it prints `RESTORED:`, start the app and check the FW list.

The database from before is moved, not deleted, to `set-aside\<date and time>` beside the database. To go back to it, stop the app and restore again with `-Backup` and the full path of the `fw.db` in that folder. These folders are never cleared by the tool; delete one by hand when it's no longer needed.

### To confirm with C&C (issue 5)

- Where the database and the app folder are, and whether an update replaces the app folder. If it does, keep `settings.psd1` elsewhere and add `-Settings "<path>"` to both commands.
- Which second disk or NAS holds the copies, and that it has room.
- Which Windows account runs the task, and that it can write to that folder. A NAS needs its `\\server\share` address: drive letters often don't exist for a scheduled task.
- Where Node.js is installed. If the task can't find it, put the full path in `NodeExe`.
- What time to run, how often, and how many copies to keep. Work since the last backup is lost if the disk fails.
- How the app is stopped and started (the service's name), and who looks at the backups each week.
