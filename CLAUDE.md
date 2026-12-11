# Project instructions

- Read `CONTEXT.md` first and use its terms (FW, Sling, Leg, Termination, Add-on, Finished length, Cut length...). Update it when a term is settled.
- Planning happens on the Wayfinder map: GitHub issue #1 on taniakoh/fw-drawing-tool (label `wayfinder:map`). The active `gh` account may be a different user; use `GH_TOKEN=$(gh auth token --user taniakoh)` for gh calls on this repo.
- Hard-to-reverse decisions go in `docs/adr/`. Research notes go in `docs/research/`.
- Every FW save is a new version; reverting copies an old version forward. Never overwrite or delete a version; the only way versions go is deleting the whole FW, for good, after asking (ADR 0003).
- Staging is made-up data only. C&C's own server is Windows, self-hosted, no internet at runtime (see ADR 0001).
- Run `npm test` and `npm run typecheck` before committing.
