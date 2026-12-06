import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, desc, eq, like, or } from "drizzle-orm";
import { CREATE_SQL, fwPrints, fws, fwVersions, partEntries, partLog } from "./schema.js";
import type { FwData, FwDetail, FwSummary } from "../shared/fw.js";
import { checkChange, seedEntries, type PartChange, type PartEntry, type PartListKey, type PartListsData } from "../shared/parts.js";

export type Db = BetterSQLite3Database;

export function openDb(file: string): Db {
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(CREATE_SQL);
  const db = drizzle(sqlite);
  seedPartLists(db);
  return db;
}

/** The first run fills the part lists from C&C's spreadsheet. After that they are only changed on the Part lists page. */
function seedPartLists(db: Db) {
  if (db.select({ id: partEntries.id }).from(partEntries).limit(1).get()) return;
  db.insert(partEntries).values(seedEntries().map(({ list, value }) => ({ list, value, hidden: false }))).run();
}

const now = () => new Date().toISOString();

function summary(row: typeof fws.$inferSelect): FwSummary {
  return {
    id: row.id,
    doNo: row.doNo,
    customer: row.customer,
    currentVersion: row.currentVersion,
    updatedAt: row.updatedAt,
  };
}

export function listFws(db: Db, q = ""): FwSummary[] {
  const term = `%${q.trim()}%`;
  const where = q.trim() ? or(like(fws.doNo, term), like(fws.customer, term)) : undefined;
  return db.select().from(fws).where(where).orderBy(desc(fws.updatedAt)).all().map(summary);
}

export function getFw(db: Db, id: number): FwDetail | null {
  const row = db.select().from(fws).where(eq(fws.id, id)).get();
  if (!row) return null;
  const versions = db
    .select()
    .from(fwVersions)
    .where(eq(fwVersions.fwId, id))
    .orderBy(desc(fwVersions.version))
    .all();
  const current = versions.find((v) => v.version === row.currentVersion);
  if (!current) throw new Error(`FW ${id} is missing version ${row.currentVersion}`);
  // the latest print of each version
  const printed = new Map<number, string>();
  for (const p of db.select().from(fwPrints).where(eq(fwPrints.fwId, id)).orderBy(fwPrints.id).all()) printed.set(p.version, p.printedAt);
  return {
    ...summary(row),
    data: JSON.parse(current.data) as FwData,
    versions: versions.map((v) => ({
      version: v.version, savedAt: v.savedAt, note: v.note,
      ...(printed.has(v.version) ? { printedAt: printed.get(v.version)! } : {}),
    })),
  };
}

export function createFw(db: Db, data: FwData, note = "Created"): FwDetail {
  const ts = now();
  const id = db.transaction((tx) => {
    const row = tx
      .insert(fws)
      .values({ doNo: data.doNo, customer: data.customer, currentVersion: 1, createdAt: ts, updatedAt: ts })
      .returning()
      .get();
    tx.insert(fwVersions).values({ fwId: row.id, version: 1, data: JSON.stringify(data), savedAt: ts, note }).run();
    return row.id;
  });
  return getFw(db, id)!;
}

/** Saves `data` as a new version. Never overwrites an earlier one. */
export function saveFw(db: Db, id: number, data: FwData, note = "Saved"): FwDetail | null {
  const ts = now();
  const ok = db.transaction((tx) => {
    const row = tx.select().from(fws).where(eq(fws.id, id)).get();
    if (!row) return false;
    const version = row.currentVersion + 1;
    tx.insert(fwVersions).values({ fwId: id, version, data: JSON.stringify(data), savedAt: ts, note }).run();
    tx.update(fws)
      .set({ doNo: data.doNo, customer: data.customer, currentVersion: version, updatedAt: ts })
      .where(eq(fws.id, id))
      .run();
    return true;
  });
  return ok ? getFw(db, id) : null;
}

/** Copies version `version` forward as a new current version. */
export function revertFw(db: Db, id: number, version: number): FwDetail | null {
  const old = db
    .select()
    .from(fwVersions)
    .where(and(eq(fwVersions.fwId, id), eq(fwVersions.version, version)))
    .get();
  if (!old) return null;
  return saveFw(db, id, JSON.parse(old.data) as FwData, `Reverted to version ${version}`);
}

/** Records that `version` was printed now. Adds a row; the FW and its versions are unchanged and stay editable. */
export function recordPrint(db: Db, id: number, version: number): FwDetail | null {
  const v = db
    .select({ id: fwVersions.id })
    .from(fwVersions)
    .where(and(eq(fwVersions.fwId, id), eq(fwVersions.version, version)))
    .get();
  if (!v) return null;
  db.insert(fwPrints).values({ fwId: id, version, printedAt: now() }).run();
  return getFw(db, id);
}

export function duplicateFw(db: Db, id: number): FwDetail | null {
  const src = getFw(db, id);
  if (!src) return null;
  return createFw(db, src.data, `Duplicated from ${src.doNo || `FW ${id}`}`);
}

export function listParts(db: Db): PartListsData {
  return {
    entries: db.select().from(partEntries).orderBy(partEntries.id).all() as PartEntry[],
    log: db.select().from(partLog).orderBy(partLog.id).all().map((r) => ({ ...r, list: r.list as PartListKey })),
  };
}

/** Add, rename or hide a part list entry, and log it with today's date. Nothing is deleted, and no FW changes. */
export function changeParts(db: Db, c: PartChange): PartListsData | { error: string } {
  const r = checkChange(listParts(db).entries, c);
  if (!r.ok) return { error: r.error };
  db.transaction((tx) => {
    if (c.kind === "add") tx.insert(partEntries).values({ list: r.list, value: r.value, hidden: false }).run();
    else if (c.kind === "rename") tx.update(partEntries).set({ value: r.value }).where(eq(partEntries.id, c.id)).run();
    else tx.update(partEntries).set({ hidden: c.hidden }).where(eq(partEntries.id, c.id)).run();
    tx.insert(partLog).values({ at: now(), list: r.list, text: r.text }).run();
  });
  return listParts(db);
}
