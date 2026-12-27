// Runs scripts/backup/*.ps1 for real, on throwaway databases in the temp folder.
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it, vi, type TestContext } from "vitest";
import { emptyFw, type FwData, type FwDetail } from "../shared/fw.js";
import { createFw, openDb, type Db } from "./repo.js";

const BACKUP = /^fw-\d{4}-\d{2}-\d{2}_\d{6}\.db$/;
const fw = (customer: string): FwData => ({ ...emptyFw("2026-12-25"), doNo: "09/0974", customer });

/** A throwaway folder with a database path, a backup folder, settings, and a way to run the scripts and the app on them. */
function sandbox(onTestFinished: TestContext["onTestFinished"]) {
  // the space is deliberate: Windows folders often have one
  const root = mkdtempSync(join(tmpdir(), "fw backup-"));
  const dbFile = join(root, "data", "fw.db");
  const folder = join(root, "copies");
  const logFile = join(root, "logs", "backup.log");
  const settings = join(root, "settings.psd1");
  const asideRoot = join(root, "data", "set-aside");
  const running: ChildProcess[] = [];
  mkdirSync(join(root, "data"));
  mkdirSync(folder);

  const writeSettings = (over: { Keep?: number; BackupFolder?: string } = {}) => {
    const { Keep, ...paths } = { Keep: 30, DbFile: dbFile, BackupFolder: folder, LogFile: logFile, NodeExe: process.execPath, ...over };
    const lines = Object.entries(paths).map(([k, v]) => `${k} = '${v.replaceAll("'", "''")}'`);
    writeFileSync(settings, `@{\n${[`Keep = ${Keep}`, ...lines].join("\n")}\n}\n`);
  };
  writeSettings();

  onTestFinished(async () => {
    await Promise.all(running.map(stop));
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });

  return {
    root, dbFile, folder, logFile, asideRoot, writeSettings,
    backups: () => readdirSync(folder).filter((f) => BACKUP.test(f)).sort(),
    asideDirs: () => (existsSync(asideRoot) ? readdirSync(asideRoot) : []),
    /** Runs a script the way Task Scheduler does. */
    run: (script: "backup" | "restore", ...args: string[]) =>
      new Promise<{ code: number; out: string }>((done) => {
        execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", resolve(`scripts/backup/${script}.ps1`), "-Settings", settings, ...args],
          (e, stdout, stderr) => done({ code: e ? Number(e.code) : 0, out: stdout + stderr }),
        );
      }),
    startApp: async () => {
      const port = await freePort();
      const app = spawn(process.execPath, ["--import", "tsx", "src/server/main.ts"], {
        env: { ...process.env, PORT: String(port), DB_FILE: dbFile, SEED_SAMPLES: "false" },
        stdio: "ignore",
      });
      running.push(app);
      const url = `http://127.0.0.1:${port}`;
      await vi.waitFor(async () => expect((await fetch(`${url}/healthz`)).ok).toBe(true), { timeout: 30000, interval: 100 });
      return { app, url };
    },
  };
}

function customers(file: string): string[] {
  const db = new Database(file, { readonly: true });
  const rows = db.prepare("SELECT customer FROM fws ORDER BY id").all() as { customer: string }[];
  db.close();
  return rows.map((r) => r.customer);
}

/** The connection under an app database, to close it. */
const raw = (db: Db) => (db as Db & { $client: Database.Database }).$client;

/** A database at `file` whose FWs are all still in the -wal file, as after a power cut. */
function dbWithWal(file: string, names: string[]) {
  const live = `${file}-live.db`;
  const db = openDb(live);
  raw(db).pragma("wal_checkpoint(TRUNCATE)");
  for (const n of names) createFw(db, fw(n));
  copyFileSync(live, file);
  copyFileSync(`${live}-wal`, `${file}-wal`);
  raw(db).close();
  rmSync(live);
}

/** Overwrites the middle of a database file. */
function damage(file: string) {
  const bytes = readFileSync(file);
  bytes.fill(0xa5, 4096, bytes.length - 4096);
  writeFileSync(file, bytes);
}

async function freePort(): Promise<number> {
  return new Promise((done) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => done(port));
    });
  });
}

function stop(app: ChildProcess): Promise<void> {
  if (app.exitCode !== null || app.signalCode !== null) return Promise.resolve();
  return new Promise((done) => {
    app.once("exit", () => done());
    app.kill();
  });
}

// Side by side: starting PowerShell takes most of the time.
describe.skipIf(process.platform !== "win32").concurrent("backup and restore scripts", { timeout: 60000 }, () => {
  it("restores every FW and version saved before a backup taken while the app is writing", async ({ onTestFinished }) => {
    const { dbFile, backups, run, startApp } = sandbox(onTestFinished);
    const { app, url } = await startApp();
    const send = async (method: string, path: string, data?: FwData) => {
      const r = await fetch(`${url}/api${path}`, { method, body: data && JSON.stringify(data) });
      expect(r.ok).toBe(true);
      return (await r.json()) as FwDetail;
    };

    // every save the app has confirmed: "<fw id>/<version>" and what was saved
    const saved = new Map<string, string>();
    let n = 0;
    let writing = true;
    const save = async (id?: number) => {
      const data = fw(`Customer ${++n}`);
      const r = await (id ? send("PUT", `/fws/${id}`, data) : send("POST", "/fws", data));
      saved.set(`${r.id}/${r.currentVersion}`, JSON.stringify(data));
      return r.id;
    };
    const writer = async () => {
      while (writing) {
        const id = await save();
        for (let i = 0; i < 4 && writing; i++) await save(id);
      }
    };
    const writers = Promise.all([writer(), writer(), writer()]);
    await vi.waitFor(() => expect(saved.size).toBeGreaterThan(100), { timeout: 15000 });

    const before = new Map(saved);
    // recent saves are in the -wal file, which a plain copy of fw.db would miss
    expect(statSync(`${dbFile}-wal`).size).toBeGreaterThan(0);
    const b = await run("backup");
    const during = saved.size - before.size;
    writing = false;
    await writers;
    expect(b.out).toContain("OK:");
    expect(b.code).toBe(0);
    expect(during).toBeGreaterThan(0);

    // then someone deletes an FW for good
    const gone = Number([...before.keys()][0]!.split("/")[0]);
    await send("DELETE", `/fws/${gone}`);
    await stop(app);

    const r = await run("restore", "-Backup", backups()[0]!);
    expect(r.out).toContain("RESTORED:");
    expect(r.code).toBe(0);

    const db = new Database(dbFile, { readonly: true });
    const rows = db.prepare("SELECT fw_id, version, data FROM fw_versions ORDER BY fw_id, version").all() as { fw_id: number; version: number; data: string }[];
    const current = db.prepare("SELECT id, current_version FROM fws ORDER BY id").all() as { id: number; current_version: number }[];
    db.close();
    const restored = new Map(rows.map((v) => [`${v.fw_id}/${v.version}`, v.data]));
    expect([...before].filter(([k, data]) => restored.get(k) !== data)).toEqual([]);
    // nothing half saved: each FW has versions 1 to its current one, and no version is without its FW
    expect(rows.map((v) => `${v.fw_id}/${v.version}`)).toEqual(current.flatMap((f) => Array.from({ length: f.current_version }, (_, i) => `${f.id}/${i + 1}`)));

    // and the app runs on it, with the deleted FW back
    const again = await startApp();
    const back = (await (await fetch(`${again.url}/api/fws/${gone}`)).json()) as FwDetail;
    expect(back.versions.length).toBeGreaterThan(0);
  });

  it("keeps the newest copies and leaves other files in the folder alone", async ({ onTestFinished }) => {
    const { dbFile, folder, backups, run, writeSettings } = sandbox(onTestFinished);
    dbWithWal(dbFile, ["Singmar"]);
    writeSettings({ Keep: 2 });
    for (const f of ["fw-2026-01-01_120000.db", "fw-2026-01-02_120000.db", "fw-2026-01-03_120000.db", "fw-old.db", "notes.txt"]) writeFileSync(join(folder, f), "x");
    expect((await run("backup")).code).toBe(0);
    expect(backups()).toHaveLength(2);
    expect(backups()[0]).toBe("fw-2026-01-03_120000.db");
    expect(customers(join(folder, backups()[1]!))).toEqual(["Singmar"]);
    expect(readdirSync(folder)).toHaveLength(4); // the two copies, fw-old.db and notes.txt; no part-made files
  });

  it("fails on a damaged database, says so in the log, and deletes no good copy", async ({ onTestFinished }) => {
    const { dbFile, folder, logFile, run, writeSettings } = sandbox(onTestFinished);
    dbWithWal(dbFile, ["Singmar"]);
    rmSync(`${dbFile}-wal`);
    damage(dbFile);
    writeSettings({ Keep: 1 });
    for (const f of ["fw-2026-01-01_120000.db", "fw-2026-01-02_120000.db"]) writeFileSync(join(folder, f), "x");
    expect((await run("backup")).code).toBe(1);
    expect(readFileSync(logFile, "utf8")).toContain("FAILED:");
    expect(readdirSync(folder)).toHaveLength(2);
  });

  it("fails when the backup folder can't be reached or there is no database", async ({ onTestFinished }) => {
    const { root, dbFile, run, writeSettings } = sandbox(onTestFinished);
    const none = await run("backup");
    expect(none.code).toBe(1);
    expect(none.out).toContain("There is no database at");
    expect(existsSync(dbFile)).toBe(false);
    dbWithWal(dbFile, ["Singmar"]);
    writeSettings({ BackupFolder: join(root, "unplugged") });
    const away = await run("backup");
    expect(away.code).toBe(1);
    expect(away.out).toContain("can't be reached");
  });

  it("sets the current database aside with its latest saves, and can go back to it", async ({ onTestFinished }) => {
    const { dbFile, asideRoot, backups, asideDirs, run } = sandbox(onTestFinished);
    dbWithWal(dbFile, ["Old"]);
    expect((await run("backup")).code).toBe(0);
    rmSync(`${dbFile}-wal`);
    dbWithWal(dbFile, ["Old", "New"]);

    const list = await run("restore");
    expect(list.out).toContain(backups()[0]);
    expect(asideDirs()).toEqual([]);

    expect((await run("restore", "-Backup", backups()[0]!)).code).toBe(0);
    expect(customers(dbFile)).toEqual(["Old"]);
    const aside = join(asideRoot, asideDirs()[0]!, "fw.db");
    expect(existsSync(`${aside}-wal`)).toBe(true);

    expect((await run("restore", "-Backup", aside)).code).toBe(0);
    expect(customers(dbFile)).toEqual(["Old", "New"]);
  });

  it("changes nothing when the app is still running or the backup is damaged", async ({ onTestFinished }) => {
    const { root, dbFile, folder, asideDirs, run } = sandbox(onTestFinished);
    dbWithWal(join(folder, "good.db"), ["Old"]);
    copyFileSync(join(folder, "good.db"), join(folder, "bad.db"));
    damage(join(folder, "bad.db"));
    const db = openDb(dbFile);
    createFw(db, fw("Now"));
    const busy = await run("restore", "-Backup", "good.db");
    expect(busy.code).toBe(1);
    expect(busy.out).toContain("Stop the app");
    raw(db).close();

    expect((await run("restore", "-Backup", "bad.db")).code).toBe(1);
    expect(customers(dbFile)).toEqual(["Now"]);
    expect(asideDirs()).toEqual([]);
    expect(readdirSync(join(root, "data")).filter((f) => f.includes("restoring"))).toEqual([]);
  });

  it("restores when the database file is gone", async ({ onTestFinished }) => {
    const { dbFile, backups, run } = sandbox(onTestFinished);
    dbWithWal(dbFile, ["Old"]);
    expect((await run("backup")).code).toBe(0);
    rmSync(dbFile);
    rmSync(`${dbFile}-wal`);
    expect((await run("restore", "-Backup", backups()[0]!)).code).toBe(0);
    expect(customers(dbFile)).toEqual(["Old"]);
  });
});
