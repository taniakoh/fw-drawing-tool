/**
 * Part lists: the sizes and codes staff pick from (CONTEXT.md). Part types are fixed; their entries can be added,
 * renamed or hidden, and every change is logged with its date. FWs store the values picked, so a change here never
 * changes a saved FW. Pure code shared by the server, the browser-only demo and the screens.
 */

export type PartListKey =
  | "wireSizes" | "constructions" | "finishes" | "chainSizes" | "chainGrades"
  | "masterlinkSizes" | "hammerlockSizes" | "hookSizes" | "shackleRatings";

/** Each list's name on screen, and "mm" for lists of sizes in millimetres (kept as plain numbers: "16", shown "16mm").
 *  `unused`: nothing picks from it now, so the Part lists page leaves it out. Its entries stay stored, to bring it back. */
export const PART_LISTS: Record<PartListKey, { label: string; unit?: "mm"; unused?: true }> = {
  wireSizes: { label: "Wire rope sizes", unit: "mm" },
  constructions: { label: "Wire rope constructions" },
  finishes: { label: "Wire rope finishes" },
  chainSizes: { label: "Chain sizes", unit: "mm" },
  // Chain is always alloy chain: nobody picks a grade (CONTEXT.md, #46).
  chainGrades: { label: "Chain grades", unused: true },
  masterlinkSizes: { label: "Masterlink sizes" },
  hammerlockSizes: { label: "Hammerlock sizes", unit: "mm" },
  hookSizes: { label: "Hook and link sizes", unit: "mm" },
  shackleRatings: { label: "Shackle ratings" },
};
export const PART_LIST_KEYS = Object.keys(PART_LISTS) as PartListKey[];

/**
 * What the lists start with on first run, from C&C's requirements spreadsheet (docs/source/requirements-spreadsheet.md).
 * The spreadsheet lists no hook or shackle sizes: hooks and links start with the chain sizes they fit, and shackles
 * with the usual working load limits. Staff can change any of them on the Part lists page.
 */
export const PART_SEED: Record<PartListKey, string[]> = {
  wireSizes: ["6", "8", "9", "10", "12", "14", "16", "18", "19", "20", "22", "24", "26", "28", "32", "36", "38", "40"],
  constructions: ["6x24 FC", "6x36 IWRC", "6x37 FC", "6x19 FC"],
  finishes: ["galv", "ungalv", "stainless"],
  chainSizes: ["6", "7", "8", "10", "13", "16", "18", "20", "22", "26", "32"],
  chainGrades: ["G80", "G100", "Alloy"],
  masterlinkSizes: ["16B7", "20B7", "22B7", "25B7", "28B7", "32B7", "38B7"],
  hammerlockSizes: ["8", "10", "13", "16", "20"],
  hookSizes: ["6", "7", "8", "10", "13", "16", "18", "20", "22", "26", "32"],
  shackleRatings: ["0.5T", "0.75T", "1T", "1.5T", "2T", "3.25T", "4.75T", "6.5T", "8.5T", "9.5T", "12T", "13.5T", "17T", "25T", "35T", "55T"],
};

export type PartEntry = { id: number; list: PartListKey; value: string; hidden: boolean };
export type PartLogEntry = { id: number; at: string; list: PartListKey; text: string };
export type PartListsData = { entries: PartEntry[]; log: PartLogEntry[] };

export type PartChange =
  | { kind: "add"; list: PartListKey; value: string }
  | { kind: "rename"; id: number; value: string }
  | { kind: "hide"; id: number; hidden: boolean };

/** A change as sent to the server, checked for shape before anything else looks at it. */
export function isPartChange(x: unknown): x is PartChange {
  if (!x || typeof x !== "object") return false;
  const c = x as Record<string, unknown>;
  if (c.kind === "add") return typeof c.list === "string" && Object.hasOwn(PART_LISTS, c.list) && typeof c.value === "string";
  if (c.kind === "rename") return Number.isInteger(c.id) && typeof c.value === "string";
  if (c.kind === "hide") return Number.isInteger(c.id) && typeof c.hidden === "boolean";
  return false;
}

/** The lists as pickers offer them: entries not hidden, in the order they were added. */
export type VisibleLists = Record<PartListKey, string[]>;
export function visibleLists(entries: PartEntry[]): VisibleLists {
  const out = Object.fromEntries(PART_LIST_KEYS.map((k) => [k, [] as string[]])) as VisibleLists;
  for (const e of entries) if (!e.hidden) out[e.list].push(e.value);
  return out;
}
/** The seed lists, for screens shown before the stored lists arrive (and for tests). */
export const SEED_LISTS: VisibleLists = { ...PART_SEED };

const NUMBER = /^\d+(\.\d+)?$/;
/** "30mm", "030" or "30.0" → "30" on a millimetre list, so every size is stored the same way. Other lists keep the text as typed. */
export function normalise(list: PartListKey, value: string): string {
  const v = value.trim().replace(/\s+/g, " ");
  if (!PART_LISTS[list].unit) return v;
  const m = /^(\d+(?:\.\d+)?)\s*(?:mm)?$/i.exec(v);
  return m ? String(Number(m[1])) : v;
}
/** How an entry reads on screen: "16mm" on a millimetre list, otherwise as stored. */
export const shown = (list: PartListKey, value: string) => (PART_LISTS[list].unit && NUMBER.test(value) ? `${value}mm` : value);

/**
 * Checks a change against the lists and says what the log will record. Refuses an empty value, a millimetre size
 * that isn't a number, and a value the list already has (hidden ones included: show that one again instead).
 */
export function checkChange(entries: PartEntry[], c: PartChange):
  | { ok: true; list: PartListKey; value: string; text: string }
  | { ok: false; error: string } {
  const target = c.kind === "add" ? null : entries.find((e) => e.id === c.id);
  if (c.kind !== "add" && !target) return { ok: false, error: "That entry is no longer on the list." };
  const list = c.kind === "add" ? c.list : target!.list;
  const name = PART_LISTS[list].label;
  if (c.kind === "hide") {
    const v = shown(list, target!.value);
    return { ok: true, list, value: target!.value, text: c.hidden ? `Hid "${v}" on ${name}` : `Showed "${v}" again on ${name}` };
  }
  const value = normalise(list, c.value);
  if (!value) return { ok: false, error: "Type a value first." };
  if (PART_LISTS[list].unit && !NUMBER.test(value)) return { ok: false, error: `Sizes on this list are numbers in mm, e.g. 30.` };
  const twin = entries.find((e) => e.list === list && e.id !== target?.id && e.value.toLowerCase() === value.toLowerCase());
  if (twin) return { ok: false, error: `"${shown(list, twin.value)}" is already on this list${twin.hidden ? " (hidden): show it again instead" : ""}.` };
  if (c.kind === "add") return { ok: true, list, value, text: `Added "${shown(list, value)}" to ${name}` };
  if (value === target!.value) return { ok: false, error: "That is the name it has now." };
  return { ok: true, list, value, text: `Renamed "${shown(list, target!.value)}" to "${shown(list, value)}" on ${name}` };
}

/** The seed as entries, numbered from 1: the first run's lists. */
export function seedEntries(): PartEntry[] {
  let id = 1;
  return PART_LIST_KEYS.flatMap((list) => PART_SEED[list].map((value) => ({ id: id++, list, value, hidden: false })));
}

/** Apply a change to the lists in memory (the browser-only demo; the server does the same in SQL). */
export function applyChange(data: PartListsData, c: PartChange, at: string): PartListsData | { error: string } {
  const r = checkChange(data.entries, c);
  if (!r.ok) return { error: r.error };
  const nextId = (xs: { id: number }[]) => xs.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  const entries = c.kind === "add"
    ? [...data.entries, { id: nextId(data.entries), list: r.list, value: r.value, hidden: false }]
    : data.entries.map((e) => (e.id !== c.id ? e : c.kind === "hide" ? { ...e, hidden: c.hidden } : { ...e, value: r.value }));
  return { entries, log: [...data.log, { id: nextId(data.log), at, list: r.list, text: r.text }] };
}
