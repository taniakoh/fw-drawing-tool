// Copies the SQLite database to a new file, with everything saved so far, even while the app is writing.
// backup.ps1 and restore.ps1 call it: node copy-db.mjs <from> <to>
// Prints one line of JSON: { ok: true, fws, versions } or { ok: false, error }.
//
// The app keeps recent saves in fw.db-wal beside fw.db (WAL mode), so copying fw.db alone can miss them.
// SQLite's own backup reads both. If it fails, a part-made <to> can be left behind; the scripts delete it.
import { existsSync } from "node:fs";

const [from, to] = process.argv.slice(2);
try {
  if (!from || !to) throw new Error("Usage: node copy-db.mjs <from> <to>");
  if (!existsSync(from)) throw new Error(`There is no database at ${from}`);
  if (existsSync(to)) throw new Error(`${to} already exists`);
  // Loaded here so a missing or mismatched install is reported like any other error.
  const { default: Database } = await import("better-sqlite3");

  const source = new Database(from, { readonly: true, fileMustExist: true });
  // All pages in one step: copied bit by bit, the backup starts over each time the app saves.
  await source.backup(to, { progress: () => 0x7fffffff });
  source.close();

  const copy = new Database(to, { fileMustExist: true });
  // One self-contained file, with no -wal beside it. The app turns WAL on again when it opens it.
  copy.pragma("journal_mode = DELETE");
  const problems = copy.pragma("integrity_check").map((r) => r.integrity_check);
  if (problems.join() !== "ok") throw new Error(`The integrity check failed: ${problems.slice(0, 3).join("; ")}`);
  const count = (table) => {
    if (!copy.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)) throw new Error(`${from} is not an FW database (it has no ${table} table)`);
    return copy.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
  };
  const result = { ok: true, fws: count("fws"), versions: count("fw_versions") };
  copy.close();
  console.log(JSON.stringify(result));
} catch (e) {
  console.log(JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }));
  process.exitCode = 1;
}
