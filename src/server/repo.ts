import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { and, asc, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { ADDED_COLUMNS, CREATE_SQL, fwPrints, fws, fwVersions, meta, partEntries, partLog } from "./schema.js";
import { copyOfFw, localDay, slingsInWords, type FwData, type FwDetail, type FwListRow, type FwSort, type FwSummary } from "../shared/fw.js";
import { checkChange, seedEntries, TOP_UPS, type PartChange, type PartEntry, type PartListKey, type PartListsData, type Shape, type Unit } from "../shared/parts.js";

export type Db = BetterSQLite3Database;

export function openDb(file: string): Db {
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(CREATE_SQL);
  for (const c of ADDED_COLUMNS) {
    const cols = sqlite.prepare(`PRAGMA table_info(${c.table})`).all() as { name: string }[];
    if (!cols.some((x) => x.name === c.column)) sqlite.exec(c.sql);
  }
  const db = drizzle(sqlite);
  seedPartLists(db);
  topUpPartLists(db);
  return db;
}

const entryRow = (e: PartEntry) => ({ id: e.id, list: e.list, value: e.value, hidden: e.hidden, parent: e.parent ?? null, shape: e.shape ?? null, unit: e.unit ?? null });

/** The first run fills the part lists. After that only staff, on the Part lists page, and one-time top-ups change them. */
function seedPartLists(db: Db) {
  if (db.select({ id: partEntries.id }).from(partEntries).limit(1).get()) return;
  db.insert(partEntries).values(seedEntries().map(entryRow)).run();
}

/**
 * Once each per database: the top-ups that bring lists already set up to what C&C sent since (see `TOP_UPS`). A marker
 * keeps each from running again, so an entry staff rename or hide later is never put back.
 */
function topUpPartLists(db: Db) {
  for (const t of TOP_UPS) if (!db.select().from(meta).where(eq(meta.key, t.key)).get()) runTopUp(db, t);
}

function runTopUp(db: Db, { key, apply }: (typeof TOP_UPS)[number]) {
  const before = listParts(db);
  const after = apply(before, now());
  const known = new Map(before.entries.map((e) => [e.id, e]));
  db.transaction((tx) => {
    for (const e of after.entries) {
      const was = known.get(e.id);
      if (!was) tx.insert(partEntries).values(entryRow(e)).run();
      else if (was.value !== e.value) tx.update(partEntries).set({ value: e.value }).where(eq(partEntries.id, e.id)).run();
    }
    for (const l of after.log.slice(before.log.length)) tx.insert(partLog).values({ at: l.at, list: l.list, text: l.text }).run();
    tx.insert(meta).values({ key, value: now() }).run();
  });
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

const REQUIRED_BY = sql<string>`coalesce(json_extract(${fwVersions.data}, '$.requiredBy'), '')`;

/** The orders in `FwSort`, as SQL. The demo's are in src/client/localApi.ts. */
function orderOf(sort: FwSort, today: string): SQL[] {
  const customer = sql`trim(${fws.customer}) COLLATE NOCASE`;
  switch (sort) {
    case "saved": return [];
    case "savedOldest": return [asc(fws.updatedAt), asc(fws.id)];
    case "due": return [sql`${REQUIRED_BY} = ''`, sql`${REQUIRED_BY} < ${today}`, sql`CASE WHEN ${REQUIRED_BY} >= ${today} THEN ${REQUIRED_BY} END`, desc(REQUIRED_BY)];
    case "dueLatest": return [desc(REQUIRED_BY)];
    case "customer": return [sql`trim(${fws.customer}) = ''`, asc(customer)];
    case "customerZa": return [desc(customer)];
  }
}

/** The FWs that match, last saved first unless `sort` says otherwise; at most `limit` of them when one is given. */
export function listFws(db: Db, q = "", limit?: number, sort: FwSort = "saved", today = localDay()): FwListRow[] {
  const term = `%${q.trim()}%`;
  const where = q.trim() ? or(like(fws.doNo, term), like(fws.customer, term)) : undefined;
  const rows = db
    .select({ fw: fws, data: fwVersions.data })
    .from(fws)
    .leftJoin(fwVersions, and(eq(fwVersions.fwId, fws.id), eq(fwVersions.version, fws.currentVersion)))
    .where(where)
    // the id settles FWs saved in the same moment, so a longer list never reorders the rows already shown
    .orderBy(...orderOf(sort, today), desc(fws.updatedAt), desc(fws.id))
    .limit(limit ?? -1)
    .all();
  return rows.map((r) => {
    const data = r.data ? (JSON.parse(r.data) as FwData) : null;
    return { ...summary(r.fw), requiredBy: data?.requiredBy ?? "", slings: slingsInWords(data?.slings ?? []) };
  });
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

/** The FW has a newer version than the one the change was made from, so nothing was saved. */
export class OutOfDate extends Error {}

/**
 * Saves `data` as a new version. Never overwrites an earlier one. `base` is the version the change was made from: if
 * someone saved since, it throws OutOfDate, so their changes are never replaced without anyone being told.
 */
export function saveFw(db: Db, id: number, data: FwData, note = "Saved", base?: number): FwDetail | null {
  const ts = now();
  const ok = db.transaction((tx) => {
    const row = tx.select().from(fws).where(eq(fws.id, id)).get();
    if (!row) return false;
    if (base !== undefined && base !== row.currentVersion) throw new OutOfDate(`Version ${row.currentVersion} was saved since`);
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

/** Copies version `version` forward as a new current version. `base` as for saveFw. */
export function revertFw(db: Db, id: number, version: number, base?: number): FwDetail | null {
  const old = db
    .select()
    .from(fwVersions)
    .where(and(eq(fwVersions.fwId, id), eq(fwVersions.version, version)))
    .get();
  if (!old) return null;
  return saveFw(db, id, JSON.parse(old.data) as FwData, `Reverted to version ${version}`, base);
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

/** A new FW with the same slings, for a repeat order (see copyOfFw for what isn't carried over). */
export function duplicateFw(db: Db, id: number): FwDetail | null {
  const src = getFw(db, id);
  if (!src) return null;
  return createFw(db, copyOfFw(src.data, localDay()), `Duplicated from ${src.doNo || `FW ${id}`}`);
}

/**
 * Delete an FW for good: the FW, every saved version and its print records (ADR 0003). Asked for in the app
 * with an "are you sure" that says it can't be undone. Returns false when there was no such FW.
 */
export function deleteFw(db: Db, id: number): boolean {
  return db.transaction((tx) => {
    if (!tx.select({ id: fws.id }).from(fws).where(eq(fws.id, id)).get()) return false;
    tx.delete(fwPrints).where(eq(fwPrints.fwId, id)).run();
    tx.delete(fwVersions).where(eq(fwVersions.fwId, id)).run();
    tx.delete(fws).where(eq(fws.id, id)).run();
    return true;
  });
}

export function listParts(db: Db): PartListsData {
  return {
    entries: db.select().from(partEntries).orderBy(partEntries.id).all().map(({ parent, shape, unit, ...e }) => ({
      ...e, list: e.list as PartListKey,
      ...(parent !== null ? { parent } : {}), ...(shape ? { shape: shape as Shape } : {}), ...(unit ? { unit: unit as Unit } : {}),
    })),
    log: db.select().from(partLog).orderBy(partLog.id).all().map((r) => ({ ...r, list: r.list as PartListKey })),
  };
}

/** Add, rename or hide a part list entry, and log it with today's date. Nothing is deleted, and no FW changes. */
export function changeParts(db: Db, c: PartChange): PartListsData | { error: string } {
  const r = checkChange(listParts(db).entries, c);
  if (!r.ok) return { error: r.error };
  db.transaction((tx) => {
    if (c.kind === "add") tx.insert(partEntries).values({ list: r.list, value: r.value, hidden: false, parent: r.parent ?? null, shape: r.shape ?? null, unit: r.unit ?? null }).run();
    else if (c.kind === "rename") tx.update(partEntries).set({ value: r.value }).where(eq(partEntries.id, c.id)).run();
    else tx.update(partEntries).set({ hidden: c.hidden }).where(eq(partEntries.id, c.id)).run();
    tx.insert(partLog).values({ at: now(), list: r.list, text: r.text }).run();
  });
  return listParts(db);
}
