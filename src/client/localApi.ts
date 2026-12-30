/**
 * Frontend-only stand-in for the server API (`npm run build:demo`).
 * Same rules as src/server/repo.ts: every save is a new version, a revert
 * copies an old version forward, nothing is overwritten or deleted.
 * Data lives in this browser's localStorage, or in memory if that's blocked.
 */
import { copyOfFw, emptyFw, localDay, slingsInWords, type FwData, type FwDetail, type FwListRow, type FwSort, type FwSummary, type FwVersionInfo } from "../shared/fw";
import { SAMPLES } from "../shared/samples";
import { applyChange, seedEntries, SPREADSHEET_TOP_UP_KEY, TOP_UPS, type PartChange, type PartListsData } from "../shared/parts";

interface StoredFw {
  id: number;
  createdAt: string;
  versions: (FwVersionInfo & { data: FwData })[];
}
interface Store {
  nextId: number;
  fws: StoredFw[];
}

// v2: the samples come with drawings; a browser that stored v1 starts fresh so it sees them (v1 is left as it was).
// v3: a made-up 4-sling sample, to show the A4 print in quarters (v2 is left as it was).
const KEY = "fw-demo-v3";
let memory: Store | null = null;

function load(): Store {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return (memory = JSON.parse(raw) as Store);
  } catch {
    // localStorage blocked (sandboxed frame): fall through to a fresh store
  }
  memory = { nextId: 1, fws: [] };
  for (const s of SAMPLES) insert(memory, { ...emptyFw(s.date ?? ""), ...s }, "Sample");
  persist();
  return memory;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // in-memory only
  }
}

const now = () => new Date().toISOString();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function current(fw: StoredFw) {
  return fw.versions[fw.versions.length - 1]!;
}

function summary(fw: StoredFw): FwSummary {
  const v = current(fw);
  return { id: fw.id, doNo: v.data.doNo, customer: v.data.customer, currentVersion: v.version, updatedAt: v.savedAt };
}

function detail(fw: StoredFw): FwDetail {
  return {
    ...summary(fw),
    data: clone(current(fw).data),
    versions: [...fw.versions].reverse().map(({ version, savedAt, note, printedAt }) => ({ version, savedAt, note, ...(printedAt ? { printedAt } : {}) })),
  };
}

function insert(store: Store, data: FwData, note: string): StoredFw {
  const ts = now();
  const fw: StoredFw = { id: store.nextId++, createdAt: ts, versions: [{ version: 1, savedAt: ts, note, data: clone(data) }] };
  store.fws.push(fw);
  return fw;
}

function find(id: number): StoredFw {
  const fw = load().fws.find((f) => f.id === id);
  if (!fw) throw new Error("404 Not found");
  return fw;
}

function save(id: number, data: FwData, note: string, base: number): FwDetail {
  const fw = find(id);
  if (base !== current(fw).version) throw new Error(`409 Version ${current(fw).version} was saved since`);
  fw.versions.push({ version: current(fw).version + 1, savedAt: now(), note, data: clone(data) });
  persist();
  return detail(fw);
}

/** The part lists, kept apart from the FWs so a change to one store never resets the other. */
const PARTS_KEY = "fw-demo-parts-v1";
let parts: PartListsData | null = null;
/**
 * `topUps`: the keys of the one-time top-ups this browser's lists have had (as the server marks its database).
 * `toppedUp`: how the first one, from the December spreadsheet, was marked before there were more. Still written, so
 * going back to a build from then doesn't run it again.
 */
type StoredParts = PartListsData & { topUps?: string[]; toppedUp?: boolean };
function loadParts(): PartListsData {
  if (parts) return parts;
  try {
    const raw = localStorage.getItem(PARTS_KEY);
    if (raw) {
      const stored = JSON.parse(raw) as StoredParts;
      const had = stored.topUps ?? (stored.toppedUp ? [SPREADSHEET_TOP_UP_KEY] : []);
      const due = TOP_UPS.filter((t) => !had.includes(t.key));
      parts = due.reduce<PartListsData>((d, t) => t.apply(d, now()), { entries: stored.entries, log: stored.log });
      if (due.length) storeParts(parts);
      return parts;
    }
  } catch {
    // localStorage blocked: fall through to the seed
  }
  return (parts = { entries: seedEntries(), log: [] });
}
/** Lists are only stored once loaded, so they have had every top-up. */
function storeParts({ entries, log }: PartListsData) {
  try {
    localStorage.setItem(PARTS_KEY, JSON.stringify({ entries, log, toppedUp: true, topUps: TOP_UPS.map((t) => t.key) } satisfies StoredParts));
  } catch {
    // in-memory only
  }
}

const lastSaved = (a: FwListRow, b: FwListRow) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id;
/** The orders in `FwSort`, as the server's `orderOf` in src/server/repo.ts has them. */
function orderOf(sort: FwSort, today: string): (a: FwListRow, b: FwListRow) => number {
  const by = (key: (r: FwListRow) => string, dir: 1 | -1) => (a: FwListRow, b: FwListRow) => {
    const [x, y] = [key(a), key(b)];
    return Number(!x) - Number(!y) || (x < y ? -dir : x > y ? dir : lastSaved(a, b));
  };
  const customer = (r: FwListRow) => r.customer.trim().toLowerCase();
  const latest = by((r) => r.requiredBy, -1);
  switch (sort) {
    case "saved": return lastSaved;
    case "savedOldest": return (a, b) => -lastSaved(a, b);
    case "due": return (a, b) => {
      const [x, y] = [a.requiredBy >= today, b.requiredBy >= today];
      return x && y ? by((r) => r.requiredBy, 1)(a, b) : Number(y) - Number(x) || latest(a, b);
    };
    case "dueLatest": return latest;
    case "customer": return by(customer, 1);
    case "customerZa": return by(customer, -1);
  }
}

export const localApi = {
  parts: async (): Promise<PartListsData> => clone(loadParts()),
  changeParts: async (c: PartChange): Promise<PartListsData | { error: string }> => {
    const r = applyChange(loadParts(), c, now());
    if ("error" in r) return r;
    parts = r;
    storeParts(parts);
    return clone(r);
  },
  list: async (q: string, limit: number, sort: FwSort): Promise<FwListRow[]> => {
    const term = q.trim().toLowerCase();
    return load()
      .fws.map((f) => ({ ...summary(f), requiredBy: current(f).data.requiredBy, slings: slingsInWords(current(f).data.slings) }))
      .filter((s) => !term || s.doNo.toLowerCase().includes(term) || s.customer.toLowerCase().includes(term))
      .sort(orderOf(sort, localDay()))
      .slice(0, limit);
  },
  get: async (id: number): Promise<FwDetail> => detail(find(id)),
  create: async (data: FwData): Promise<FwDetail> => {
    const fw = insert(load(), data, "Created");
    persist();
    return detail(fw);
  },
  save: async (id: number, data: FwData, base: number): Promise<FwDetail> => save(id, data, "Saved", base),
  revert: async (id: number, v: number, base: number): Promise<FwDetail> => {
    const old = find(id).versions.find((x) => x.version === v);
    if (!old) throw new Error("404 Not found");
    return save(id, old.data, `Reverted to version ${v}`, base);
  },
  print: async (id: number, v: number): Promise<FwDetail> => {
    const fw = find(id);
    const ver = fw.versions.find((x) => x.version === v);
    if (!ver) throw new Error("404 Not found");
    ver.printedAt = now();
    persist();
    return detail(fw);
  },
  duplicate: async (id: number): Promise<FwDetail> => {
    const src = detail(find(id));
    const fw = insert(load(), copyOfFw(src.data, localDay()), `Duplicated from ${src.doNo || `FW ${id}`}`);
    persist();
    return detail(fw);
  },
  remove: async (id: number): Promise<{ deleted: true }> => {
    const store = load();
    const i = store.fws.findIndex((f) => f.id === id);
    if (i < 0) throw new Error("404 Not found");
    store.fws.splice(i, 1);
    persist();
    return { deleted: true };
  },
};
