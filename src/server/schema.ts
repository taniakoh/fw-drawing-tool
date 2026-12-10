import { sqliteTable, integer, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

/** One row per FW. `currentVersion` points at its latest snapshot. */
export const fws = sqliteTable(
  "fws",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    doNo: text("do_no").notNull(),
    customer: text("customer").notNull(),
    currentVersion: integer("current_version").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("fws_do_no").on(t.doNo), index("fws_customer").on(t.customer)],
);

/** Every save adds a version; a revert copies an old snapshot forward as a new one. */
export const fwVersions = sqliteTable(
  "fw_versions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fwId: integer("fw_id").notNull().references(() => fws.id),
    version: integer("version").notNull(),
    data: text("data").notNull(),
    savedAt: text("saved_at").notNull(),
    note: text("note").notNull(),
  },
  (t) => [uniqueIndex("fw_versions_fw_version").on(t.fwId, t.version)],
);

/** Every time a version was printed. A version can print more than once; history shows the latest. */
export const fwPrints = sqliteTable(
  "fw_prints",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    fwId: integer("fw_id").notNull().references(() => fws.id),
    version: integer("version").notNull(),
    printedAt: text("printed_at").notNull(),
  },
  (t) => [index("fw_prints_fw").on(t.fwId)],
);

/**
 * Part list entries (wire rope sizes, masterlink sizes, shackle types…). Never deleted: hiding takes one out of the
 * pickers. A Variant (e.g. a shackle type) has a `shape` and `unit`; its sizes point at it with `parent`.
 */
export const partEntries = sqliteTable("part_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  list: text("list").notNull(),
  value: text("value").notNull(),
  hidden: integer("hidden", { mode: "boolean" }).notNull(),
  parent: integer("parent"),
  shape: text("shape"),
  unit: text("unit"),
});

/** One-off markers, e.g. that the part lists top-up has run. */
export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** Every change to the part lists, dated. */
export const partLog = sqliteTable("part_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  at: text("at").notNull(),
  list: text("list").notNull(),
  text: text("text").notNull(),
});

export const CREATE_SQL = `
CREATE TABLE IF NOT EXISTS fws (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  do_no TEXT NOT NULL,
  customer TEXT NOT NULL,
  current_version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fws_do_no ON fws(do_no);
CREATE INDEX IF NOT EXISTS fws_customer ON fws(customer);
CREATE TABLE IF NOT EXISTS fw_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fw_id INTEGER NOT NULL REFERENCES fws(id),
  version INTEGER NOT NULL,
  data TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  note TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS fw_versions_fw_version ON fw_versions(fw_id, version);
CREATE TABLE IF NOT EXISTS fw_prints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fw_id INTEGER NOT NULL REFERENCES fws(id),
  version INTEGER NOT NULL,
  printed_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS fw_prints_fw ON fw_prints(fw_id);
CREATE TABLE IF NOT EXISTS part_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list TEXT NOT NULL,
  value TEXT NOT NULL,
  hidden INTEGER NOT NULL,
  parent INTEGER,
  shape TEXT,
  unit TEXT
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS part_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  list TEXT NOT NULL,
  text TEXT NOT NULL
);
`;

/** Columns added after the first release: a database made before them gets them added (CREATE TABLE IF NOT EXISTS won't). */
export const ADDED_COLUMNS: { table: string; column: string; sql: string }[] = [
  { table: "part_entries", column: "parent", sql: "ALTER TABLE part_entries ADD COLUMN parent INTEGER" },
  { table: "part_entries", column: "shape", sql: "ALTER TABLE part_entries ADD COLUMN shape TEXT" },
  { table: "part_entries", column: "unit", sql: "ALTER TABLE part_entries ADD COLUMN unit TEXT" },
];
