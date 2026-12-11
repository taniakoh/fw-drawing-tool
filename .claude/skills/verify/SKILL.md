---
name: verify
description: Run the FW drawing tool in the browser pane on throwaway ports and drive a change through the real UI, without touching the user's staging server on 8787.
---

# Verify a change in the running app

Never use the user's staging server (port 8787) or its database. Run a throwaway pair instead.

## Start

1. Back up `.claude/launch.json` to the scratchpad.
2. Write `.claude/vite.check.config.mjs` (it must live inside the repo so `@vitejs/plugin-react` resolves):
   ```js
   import { defineConfig } from "vite";
   import react from "@vitejs/plugin-react";
   export default defineConfig({
     plugins: [react()],
     root: "<repo>/src/client",
     server: { port: 5199, strictPort: true, proxy: { "/api/": "http://localhost:8799" } },
   });
   ```
3. Add two configurations to `.claude/launch.json`:
   - `check-api`: `npx tsx src/server/main.ts`, port 8799, env `PORT=8799`, `DB_FILE=<scratchpad>/<name>.db` (a new file seeds the made-up sample FWs).
   - `check-web`: `npx vite --config .claude/vite.check.config.mjs`, port 5199.
4. `preview_start` both, close the API's own tab, and `resize_window` to 1366×768 (the target screen).

## Drive

- Sample FWs are at `/fw/1` to `/fw/5`. `/fw/4` (Altech) has a finished 4-leg wire sling A and a chain sling B.
- "Add sling" on the strip gives a blank sling for Guided or Custom.
- The SVG-to-screen scale at 1366 wide is about 1.7 (screenshots are 800 wide). Drag a part by its ring, not the gap in an assembly's middle, or the drag pans the view instead.
- `javascript_tool` is the easiest way to read state: `.ui-tag.is-full`, `[inert]`, `document.activeElement`, the `.pd-part` transforms.

## Stop

Reset the viewport (preset desktop), `preview_stop` both servers, restore `launch.json` from the backup, and delete `.claude/vite.check.config.mjs`.
