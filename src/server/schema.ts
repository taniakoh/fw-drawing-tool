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
`;
