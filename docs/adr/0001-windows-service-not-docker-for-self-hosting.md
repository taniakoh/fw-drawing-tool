# 1. Run as a plain Node Windows service on C&C's server, not Docker

Date: 2026-11-25

## Status

Accepted

## Context

The tool will be self-hosted on C&C's own office server: OS likely Windows, no dedicated IT, no internet needed at runtime. Docker would make the office install identical to a containerised staging environment, but Linux containers on Windows need Docker Desktop, which requires a paid subscription for companies over 250 staff or US$10M revenue and is a heavy thing to keep running without IT (see `docs/research/tech-stack.md`).

## Decision

On C&C's server the app runs on an installed Node LTS as a Windows service (WinSW or NSSM), with PowerShell scripts for install, update and backup, and a scheduled task that copies the SQLite database file to a second disk or NAS. Staging may use Docker where the host requires it.

## Consequences

- Install, update and backup are simple file and service operations a non-specialist can follow.
- Staging and the office server are not set up identically, so the install scripts must be tested on Windows before handover, not only on staging.
- Native modules (`better-sqlite3`) must have Windows prebuilds for the Node version installed at C&C.
