import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, desc, eq, like, or } from "drizzle-orm";
import { CREATE_SQL, fws, fwVersions } from "./schema.js";
import type { FwData, FwDetail, FwSummary } from "../shared/fw.js";

export type Db = BetterSQLite3Database;

export function openDb(file: string): Db {
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(CREATE_SQL);
  return drizzle(sqlite);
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
  return {
    ...summary(row),
    data: JSON.parse(current.data) as FwData,
    versions: versions.map((v) => ({ version: v.version, savedAt: v.savedAt, note: v.note })),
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

export function duplicateFw(db: Db, id: number): FwDetail | null {
  const src = getFw(db, id);
  if (!src) return null;
  return createFw(db, src.data, `Duplicated from ${src.doNo || `FW ${id}`}`);
}
