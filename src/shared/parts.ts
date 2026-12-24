/**
 * Part lists: the sizes, codes and Variants staff pick from (CONTEXT.md). Part types are fixed; their entries can be
 * added, renamed or hidden, and every change is logged with its date. FWs store the values picked, so a change here
 * never changes a saved FW. Pure code shared by the server, the browser-only demo and the screens.
 *
 * Shackles, hooks and wire rope clips come in Variants (Bow SP, Safety eye Bk hook, GALVD clip…). A Variant is an entry
 * on its part's types list, with a drawn shape and a unit, and its sizes are entries on `variantSizes` whose `parent`
 * is the Variant's id, so renaming a Variant keeps its sizes.
 */

export type PartListKey =
  | "wireSizes" | "stainlessWireSizes" | "constructions" | "finishes" | "chainSizes" | "chainGrades"
  | "masterlinkSizes" | "assemblySizes" | "hammerlockSizes" | "hookSizes" | "shackleRatings"
  | "shackleTypes" | "hookTypes" | "clipTypes" | "variantSizes" | "clutchSizes";

/** Sizes in millimetres are kept as plain numbers ("16", shown "16mm"); sizes in tonnes keep their T ("4.75T", "1-1/2T"). */
export type Unit = "mm" | "T";

/** The part types the Part lists page groups its lists under. */
export const PART_GROUPS = ["Wire rope", "Chain", "Masterlink", "Hammerlock", "Shackle", "Hook", "Wire rope clip", "Shortening clutch"] as const;
export type PartGroup = (typeof PART_GROUPS)[number];

export type VariantPart = "shackle" | "hook" | "clip";
/** The drawings a Variant can use. A new Variant picks one of its part type's shapes. */
export type Shape = "bow" | "dee" | "eye" | "clevis" | "swivel" | "grab" | "clip";
export const SHAPE_LABEL: Record<Shape, string> = { bow: "Bow", dee: "Dee", eye: "Eye", clevis: "Clevis", swivel: "Swivel", grab: "Grab", clip: "Clip" };
/** Each part type with Variants: its types list, the shapes its Variants can take, and its unit when every Variant shares one. */
export const VARIANT_PARTS: Record<VariantPart, { label: string; list: PartListKey; shapes: Shape[]; unit?: Unit }> = {
  shackle: { label: "Shackle", list: "shackleTypes", shapes: ["bow", "dee"], unit: "T" },
  hook: { label: "Hook", list: "hookTypes", shapes: ["eye", "clevis", "swivel", "grab"] },
  clip: { label: "Wire rope clip", list: "clipTypes", shapes: ["clip"], unit: "mm" },
};
export const VARIANT_PART_KEYS = Object.keys(VARIANT_PARTS) as VariantPart[];

/**
 * Each list's name on screen, the part type it sits under, and its unit.
 * `unused`: nothing picks from it now, so the Part lists page leaves it out. Its entries stay stored, to bring it back.
 * `variantsOf`: the list holds that part type's Variants. `variantSizes` holds every Variant's sizes (by `parent`).
 */
export const PART_LISTS: Record<PartListKey, { label: string; group: PartGroup; unit?: Unit; unused?: true; variantsOf?: VariantPart }> = {
  wireSizes: { label: "Wire rope sizes (galv)", group: "Wire rope", unit: "mm" },
  stainlessWireSizes: { label: "Wire rope sizes (S/S 304)", group: "Wire rope", unit: "mm" },
  constructions: { label: "Wire rope constructions", group: "Wire rope" },
  finishes: { label: "Wire rope finishes", group: "Wire rope" },
  chainSizes: { label: "Chain sizes", group: "Chain", unit: "mm" },
  // Chain is always alloy chain: nobody picks a grade (CONTEXT.md, #46).
  chainGrades: { label: "Chain grades", group: "Chain", unused: true },
  masterlinkSizes: { label: "Masterlink sizes", group: "Masterlink" },
  assemblySizes: { label: "Masterlink assembly sizes", group: "Masterlink" },
  hammerlockSizes: { label: "Hammerlock sizes", group: "Hammerlock", unit: "mm" },
  // Replaced by each hook and shackle Variant's own sizes (#53).
  hookSizes: { label: "Hook and link sizes", group: "Hook", unit: "mm", unused: true },
  shackleRatings: { label: "Shackle ratings", group: "Shackle", unused: true },
  shackleTypes: { label: "Shackle types", group: "Shackle", variantsOf: "shackle" },
  hookTypes: { label: "Hook types", group: "Hook", variantsOf: "hook" },
  clipTypes: { label: "Wire rope clip types", group: "Wire rope clip", variantsOf: "clip" },
  variantSizes: { label: "Sizes", group: "Shackle" },
  clutchSizes: { label: "Shortening clutch sizes", group: "Shortening clutch", unit: "mm" },
};
export const PART_LIST_KEYS = Object.keys(PART_LISTS) as PartListKey[];

/**
 * The lists in C&C's spreadsheet (docs/source/requirements-spreadsheet.md, December 2026 copy). Wire rope sizes keep 10
 * and 26mm from the first copy. What C&C ask for later goes in a list of its own, like `FEEDBACK_LISTS`.
 */
const SPREADSHEET_LISTS: Record<PartListKey, string[]> = {
  wireSizes: ["6", "8", "9", "10", "12", "14", "16", "18", "19", "20", "22", "24", "26", "28", "32", "36", "38", "40"],
  stainlessWireSizes: ["3", "4", "5", "6", "7", "8", "9", "12", "14", "16", "18", "20", "22", "24"],
  constructions: ["6x24 FC", "6x36 IWRC", "6x37 FC", "6x19 FC"],
  finishes: ["galv", "ungalv", "S/S 304"],
  chainSizes: ["6", "7", "8", "10", "13", "16", "18", "20", "22", "26", "32"],
  chainGrades: ["G80", "G100", "Alloy"],
  masterlinkSizes: ['7/16"', '1/2" (13mm)', "16B7", "20B7", "22B7", "25B7", "28B7", "32B7", "38B7"],
  assemblySizes: ["16B", "19mm", "22mm", "25B", "28mm", "32B", "38mm"],
  hammerlockSizes: ["8", "10", "13", "16", "20"],
  hookSizes: [],
  shackleRatings: [],
  shackleTypes: [],
  hookTypes: [],
  clipTypes: [],
  variantSizes: [],
  clutchSizes: ["8", "10", "13", "16", "19"],
};

/** What C&C asked for after trying staging (#99). */
const FEEDBACK_LISTS = {
  constructions: [
    "4x39 FC", "6x7 FC", "6x12 FC", "6x19 IWRC", "6x29 IWRC", "6x31 IWRC", "7x7 IWRC", "7x19 IWRC", "8x26 IWRC", "19x7 IWRC",
    "35x7 IWRC Left Hand", "35x7 IWRC Right Hand",
  ],
  finishes: ["PVC Coated"],
};

/** What a new database's lists start with. Staff can change any of them on the Part lists page. */
const PART_SEED: Record<PartListKey, string[]> = {
  ...SPREADSHEET_LISTS,
  constructions: [...SPREADSHEET_LISTS.constructions, ...FEEDBACK_LISTS.constructions],
  finishes: [...SPREADSHEET_LISTS.finishes, ...FEEDBACK_LISTS.finishes],
};

const SHACKLE_T = ["0.5T", "1T", "1.5T", "2T", "3.25T", "4.75T", "6.5T", "8.5T", "9.5T", "12T", "13.5T", "17T", "25T", "35T"];
/** Each part type's Variants as first set up. Clevis grab hooks aren't in the spreadsheet: they start with the chain sizes. */
export const VARIANT_SEED: Record<VariantPart, { name: string; shape: Shape; unit: Unit; sizes: string[] }[]> = {
  shackle: [
    { name: "Bow SP", shape: "bow", unit: "T", sizes: SHACKLE_T },
    { name: "Bow B/N", shape: "bow", unit: "T", sizes: SHACKLE_T },
    { name: "Dee SP", shape: "dee", unit: "T", sizes: SHACKLE_T },
    { name: "Dee B/N", shape: "dee", unit: "T", sizes: SHACKLE_T },
  ],
  hook: [
    { name: "Eye hoist hook", shape: "eye", unit: "T", sizes: ["3/4T", "1T", "1-1/2T", "2T", "3T", "5T"] },
    { name: "Safety eye Bk hook", shape: "eye", unit: "mm", sizes: ["8", "10", "13", "16", "19"] },
    { name: "Safety clevis Bk hook", shape: "clevis", unit: "mm", sizes: ["8", "10", "13", "16", "19"] },
    { name: "Swivel hoist hook", shape: "swivel", unit: "T", sizes: ["1T", "1-1/2T", "2T", "3T", "5T"] },
    { name: "Eye sling hook", shape: "eye", unit: "mm", sizes: ["6", "8", "10", "13", "16"] },
    { name: "Clevis sling hook", shape: "clevis", unit: "mm", sizes: ["6", "8", "10"] },
    { name: "Clevis grab hook", shape: "grab", unit: "mm", sizes: ["6", "7", "8", "10", "13", "16", "18", "20", "22", "26", "32"] },
  ],
  clip: [
    { name: "GALVD", shape: "clip", unit: "mm", sizes: ["3", "5", "6", "8", "10", "12", "16", "20", "22", "24"] },
    { name: "Drop forged", shape: "clip", unit: "mm", sizes: ["8", "10", "12", "15", "20", "22", "25", "28", "32", "40", "45", "50"] },
    { name: "S/S 304", shape: "clip", unit: "mm", sizes: ["2", "3", "4", "5", "6", "8", "10", "12", "14", "16", "19", "22", "25"] },
  ],
};

/** `parent`: on `variantSizes`, the Variant the size belongs to. `shape` and `unit`: on a Variant. */
export type PartEntry = { id: number; list: PartListKey; value: string; hidden: boolean; parent?: number; shape?: Shape; unit?: Unit };
export type PartLogEntry = { id: number; at: string; list: PartListKey; text: string };
export type PartListsData = { entries: PartEntry[]; log: PartLogEntry[] };

export type PartChange =
  | { kind: "add"; list: PartListKey; value: string; parent?: number; shape?: Shape; unit?: Unit }
  | { kind: "rename"; id: number; value: string }
  | { kind: "hide"; id: number; hidden: boolean };

const isShape = (x: unknown): x is Shape => typeof x === "string" && Object.hasOwn(SHAPE_LABEL, x);
const isUnit = (x: unknown): x is Unit => x === "mm" || x === "T";

/** A change as sent to the server, checked for shape before anything else looks at it. */
export function isPartChange(x: unknown): x is PartChange {
  if (!x || typeof x !== "object") return false;
  const c = x as Record<string, unknown>;
  if (c.kind === "add") {
    return typeof c.list === "string" && Object.hasOwn(PART_LISTS, c.list) && typeof c.value === "string"
      && (c.parent === undefined || Number.isInteger(c.parent)) && (c.shape === undefined || isShape(c.shape)) && (c.unit === undefined || isUnit(c.unit));
  }
  if (c.kind === "rename") return Number.isInteger(c.id) && typeof c.value === "string";
  if (c.kind === "hide") return Number.isInteger(c.id) && typeof c.hidden === "boolean";
  return false;
}

/** A Variant as pickers offer it: not hidden, with its sizes that aren't hidden. */
export type VisibleVariant = { id: number; part: VariantPart; name: string; shape: Shape; unit: Unit; sizes: string[] };
/** The lists as pickers offer them: entries not hidden, in the order they were added (constructions by strands and wires), and the Variants with their sizes. */
export type VisibleLists = Record<PartListKey, string[]> & { variants: VisibleVariant[] };

/** "1-1/2T" → 1.5, "3/4T" → 0.75, "16" → 16: for putting sizes in order. */
function amount(v: string): number {
  const m = /^(?:(\d+)-)?(\d+)\/(\d+)/.exec(v);
  return m ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : parseFloat(v);
}
const union = (lists: string[][]) => [...new Set(lists.flat())].sort((a, b) => amount(a) - amount(b));

/** Constructions by strands, then wires, then name: "6x7 FC", "6x19 FC", "6x19 IWRC", "19x7 IWRC". One not written that way goes last. */
function byConstruction(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => /^(\d+)\s*x\s*(\d+)/i.exec(v));
  if (!x || !y) return Number(!x) - Number(!y);
  return Number(x[1]) - Number(y[1]) || Number(x[2]) - Number(y[2]) || a.localeCompare(b);
}
/** A list's entries in the order they are shown: constructions by strands and wires, anything else as added. */
export const inOrder = (list: PartListKey, entries: PartEntry[]): PartEntry[] =>
  list === "constructions" ? [...entries].sort((a, b) => byConstruction(a.value, b.value)) : entries;

export function visibleLists(entries: PartEntry[]): VisibleLists {
  const out = Object.fromEntries(PART_LIST_KEYS.map((k) => [k, [] as string[]])) as Record<PartListKey, string[]>;
  for (const e of entries) if (!e.hidden && e.list !== "variantSizes") out[e.list].push(e.value);
  out.constructions.sort(byConstruction);
  const variants: VisibleVariant[] = [];
  for (const e of entries) {
    const part = PART_LISTS[e.list].variantsOf;
    if (!part || e.hidden) continue;
    const sizes = entries.filter((s) => s.list === "variantSizes" && s.parent === e.id && !s.hidden).map((s) => s.value);
    variants.push({ id: e.id, part, name: e.value, shape: e.shape ?? VARIANT_PARTS[part].shapes[0]!, unit: unitOfVariant(e), sizes });
  }
  // A shackle or hook with no type (saved before types, #54, or not picked yet) picks from every size its Variants come in.
  // Hook and link sizes are the hooks sized in mm; links go by the chain they fit.
  const of = (part: VariantPart, unit?: Unit) => variants.filter((v) => v.part === part && (!unit || v.unit === unit)).map((v) => v.sizes);
  if (variants.some((v) => v.part === "shackle")) out.shackleRatings = union(of("shackle"));
  if (variants.some((v) => v.part === "hook")) out.hookSizes = union(of("hook", "mm"));
  return { ...out, variants };
}

/** Which wire rope sizes a finish offers: stainless (S/S 304) rope has its own; any other finish (galv, ungalv, PVC Coated) the GALVD list. */
export const ropeSizeList = (finish: string): "wireSizes" | "stainlessWireSizes" =>
  /stainless|\bs\s*\/\s*s\b/i.test(finish) ? "stainlessWireSizes" : "wireSizes";

const unitOfVariant = (e: PartEntry): Unit => e.unit ?? VARIANT_PARTS[PART_LISTS[e.list].variantsOf!]?.unit ?? "mm";
/** The unit of a list's entries; a Variant's sizes take the Variant's unit. */
export function unitOf(entries: PartEntry[], list: PartListKey, parent?: number): Unit | undefined {
  if (list !== "variantSizes") return PART_LISTS[list].unit;
  const v = entries.find((e) => e.id === parent);
  return v ? unitOfVariant(v) : undefined;
}
/** How a Variant is named in words: "Shackle Bow SP", "Wire rope clip GALVD", but "Eye hoist hook" (it says hook already). */
export function variantTitle(part: VariantPart, name: string): string {
  const label = VARIANT_PARTS[part].label;
  return name.toLowerCase().includes(label.toLowerCase().split(" ").pop()!) ? name : `${label} ${name}`;
}
/** A list's name in the log and on the page: a Variant's sizes are "Shackle Bow SP sizes". */
export function listName(entries: PartEntry[], list: PartListKey, parent?: number): string {
  if (list !== "variantSizes") return PART_LISTS[list].label;
  const v = entries.find((e) => e.id === parent);
  const part = v && PART_LISTS[v.list].variantsOf;
  return part ? `${variantTitle(part, v.value)} sizes` : "Sizes";
}

const NUMBER = /^\d+(\.\d+)?$/;
const TONNES = /^(\d+(?:\.\d+)?|\d+\/\d+|\d+-\d+\/\d+)T$/;
/**
 * One way of writing each size: "30mm", "030" or "30.0" → "30" in mm; "0.5 TON", "0.5t" or "0.5" → "0.5T" in tonnes.
 * Other lists keep the text as typed.
 */
export function normaliseIn(unit: Unit | undefined, value: string): string {
  const v = value.trim().replace(/\s+/g, " ");
  if (unit === "mm") {
    const m = /^(\d+(?:\.\d+)?)\s*(?:mm)?$/i.exec(v);
    return m ? String(Number(m[1])) : v;
  }
  if (unit === "T") {
    const m = /^(\d+(?:\.\d+)?|\d+\/\d+|\d+-\d+\/\d+)\s*(?:t|tons?|tonnes?)?$/i.exec(v);
    return m ? `${NUMBER.test(m[1]!) ? String(Number(m[1])) : m[1]}T` : v;
  }
  return v;
}
/** How a size reads on screen: "16mm" in mm, otherwise as stored. */
export const showIn = (unit: Unit | undefined, value: string) => (unit === "mm" && NUMBER.test(value) ? `${value}mm` : value);
export const normalise = (list: PartListKey, value: string) => normaliseIn(PART_LISTS[list].unit, value);
export const shown = (list: PartListKey, value: string) => showIn(PART_LISTS[list].unit, value);

/**
 * Checks a change against the lists and says what the log will record. Refuses an empty value, a size in the wrong
 * unit, a value the list already has (hidden ones included: show that one again instead), and a Variant with no shape.
 */
export function checkChange(entries: PartEntry[], c: PartChange):
  | { ok: true; list: PartListKey; value: string; text: string; parent?: number; shape?: Shape; unit?: Unit }
  | { ok: false; error: string } {
  const target = c.kind === "add" ? null : entries.find((e) => e.id === c.id);
  if (c.kind !== "add" && !target) return { ok: false, error: "That entry is no longer on the list." };
  const list = c.kind === "add" ? c.list : target!.list;
  const parent = list !== "variantSizes" ? undefined : c.kind === "add" ? c.parent : target!.parent;
  if (list === "variantSizes" && !entries.some((e) => e.id === parent && PART_LISTS[e.list].variantsOf)) return { ok: false, error: "That type is no longer on the list." };
  const unit = unitOf(entries, list, parent);
  const name = listName(entries, list, parent);
  if (c.kind === "hide") {
    const v = showIn(unit, target!.value);
    return { ok: true, list, value: target!.value, text: c.hidden ? `Hid "${v}" on ${name}` : `Showed "${v}" again on ${name}` };
  }
  const value = normaliseIn(unit, c.value);
  if (!value) return { ok: false, error: "Type a value first." };
  if (unit === "mm" && !NUMBER.test(value)) return { ok: false, error: "Sizes on this list are numbers in mm, e.g. 30." };
  if (unit === "T" && !TONNES.test(value)) return { ok: false, error: "Sizes on this list are in tonnes, e.g. 4.75T or 1-1/2T." };
  const twin = entries.find((e) => e.list === list && e.parent === parent && e.id !== target?.id && e.value.toLowerCase() === value.toLowerCase());
  if (twin) return { ok: false, error: `"${showIn(unit, twin.value)}" is already on this list${twin.hidden ? " (hidden): show it again instead" : ""}.` };
  if (c.kind === "add") {
    const part = PART_LISTS[list].variantsOf;
    if (part) {
      const info = VARIANT_PARTS[part];
      if (!c.shape || !info.shapes.includes(c.shape)) return { ok: false, error: "Pick the drawing it uses." };
      const u = info.unit ?? c.unit;
      if (!u) return { ok: false, error: "Pick whether it's sized in mm or tonnes." };
      return { ok: true, list, value, shape: c.shape, unit: u, text: `Added "${value}" to ${name} (${SHAPE_LABEL[c.shape].toLowerCase()}, sized in ${u === "T" ? "tonnes" : "mm"})` };
    }
    return { ok: true, list, value, ...(parent !== undefined ? { parent } : {}), text: `Added "${showIn(unit, value)}" to ${name}` };
  }
  if (value === target!.value) return { ok: false, error: "That is the name it has now." };
  return { ok: true, list, value, text: `Renamed "${showIn(unit, target!.value)}" to "${showIn(unit, value)}" on ${name}` };
}

/** The seed as entries, numbered from 1: the first run's lists. Each Variant comes just before its sizes. */
export function seedEntries(): PartEntry[] {
  let id = 1;
  const out: PartEntry[] = PART_LIST_KEYS.flatMap((list) => PART_SEED[list].map((value) => ({ id: id++, list, value, hidden: false })));
  for (const part of VARIANT_PART_KEYS) {
    for (const v of VARIANT_SEED[part]) {
      const parent = id++;
      out.push({ id: parent, list: VARIANT_PARTS[part].list, value: v.name, hidden: false, shape: v.shape, unit: v.unit });
      for (const s of v.sizes) out.push({ id: id++, list: "variantSizes", value: s, hidden: false, parent });
    }
  }
  return out;
}

const nextId = (xs: { id: number }[]) => xs.reduce((m, x) => Math.max(m, x.id), 0) + 1;

/** Apply a change to the lists in memory (the browser-only demo; the server does the same in SQL). */
export function applyChange(data: PartListsData, c: PartChange, at: string): PartListsData | { error: string } {
  const r = checkChange(data.entries, c);
  if (!r.ok) return { error: r.error };
  const entries = c.kind === "add"
    ? [...data.entries, {
      id: nextId(data.entries), list: r.list, value: r.value, hidden: false,
      ...(r.parent !== undefined ? { parent: r.parent } : {}), ...(r.shape ? { shape: r.shape } : {}), ...(r.unit ? { unit: r.unit } : {}),
    }]
    : data.entries.map((e) => (e.id !== c.id ? e : c.kind === "hide" ? { ...e, hidden: c.hidden } : { ...e, value: r.value }));
  return { entries, log: [...data.log, { id: nextId(data.log), at, list: r.list, text: r.text }] };
}

/** Where the spreadsheet top-up's additions came from, as the log says. */
const SPREADSHEET_SOURCE = "C&C spreadsheet V01 (Dec 2026)";
/** Marks a database the spreadsheet top-up has run on. Never change a top-up's key: it would run again. */
export const SPREADSHEET_TOP_UP_KEY = "parts-top-up-2026-12";
const FEEDBACK_SOURCE = "C&C feedback (20 Dec 2026)";
const FEEDBACK_TOP_UP_KEY = "parts-top-up-2026-12-feedback";

type LogLine = { list: PartListKey; text: string };
/** One spelling for matching: "35 x 7 IWRC" and "35x7 iwrc" are the same entry. */
const spelling = (value: string) => value.toLowerCase().replace(/\s+/g, "");
const hasEntry = (entries: PartEntry[], list: PartListKey, value: string, parent?: number) =>
  entries.some((e) => e.list === list && e.parent === parent && spelling(e.value) === spelling(value));
/** Adds to `entries` the values a list is missing (one it has hidden isn't missing); says what it added, or null. */
function addMissing(entries: PartEntry[], list: PartListKey, values: string[], source: string, parent?: number): LogLine | null {
  const fresh = values.filter((v) => !hasEntry(entries, list, v, parent));
  for (const value of fresh) entries.push({ id: nextId(entries), list, value, hidden: false, ...(parent !== undefined ? { parent } : {}) });
  const unit = unitOf(entries, list, parent);
  return fresh.length ? { list, text: `Added ${fresh.map((v) => `"${showIn(unit, v)}"`).join(", ")} to ${listName(entries, list, parent)} from ${source}` } : null;
}
function withLog(data: PartListsData, entries: PartEntry[], lines: LogLine[], at: string): PartListsData {
  const first = nextId(data.log);
  return { entries, log: [...data.log, ...lines.map((l, i) => ({ id: first + i, at, ...l }))] };
}

/**
 * Brings lists set up from the first spreadsheet up to the December copy: adds every list, Variant and size it is
 * missing, and renames the "stainless" finish to "S/S 304". Never hides, shows or removes anything, and leaves
 * anything staff renamed alone. New entries are numbered after the last one. Lists that have everything are untouched,
 * so a fresh database gets no log lines.
 */
export function topUpSpreadsheet(data: PartListsData, at: string): PartListsData {
  const entries = [...data.entries];
  const lines: LogLine[] = [];

  const ss = entries.findIndex((e) => e.list === "finishes" && e.value.toLowerCase() === "stainless");
  if (ss >= 0 && !hasEntry(entries, "finishes", "S/S 304")) {
    entries[ss] = { ...entries[ss]!, value: "S/S 304" };
    lines.push({ list: "finishes", text: `Renamed "stainless" to "S/S 304" on ${PART_LISTS.finishes.label} from ${SPREADSHEET_SOURCE}` });
  }
  for (const list of PART_LIST_KEYS) {
    const line = PART_LISTS[list].unused ? null : addMissing(entries, list, SPREADSHEET_LISTS[list], SPREADSHEET_SOURCE);
    if (line) lines.push(line);
  }
  for (const part of VARIANT_PART_KEYS) {
    const typesList = VARIANT_PARTS[part].list;
    const fresh: string[] = [];
    const sizeLines: LogLine[] = [];
    for (const v of VARIANT_SEED[part]) {
      let variant = entries.find((e) => e.list === typesList && e.value.toLowerCase() === v.name.toLowerCase());
      if (!variant) {
        variant = { id: nextId(entries), list: typesList, value: v.name, hidden: false, shape: v.shape, unit: v.unit };
        entries.push(variant);
        fresh.push(v.name);
      }
      const line = addMissing(entries, "variantSizes", v.sizes, SPREADSHEET_SOURCE, variant.id);
      if (line) sizeLines.push(line);
    }
    // The Variants first, then their sizes.
    if (fresh.length) lines.push({ list: typesList, text: `Added ${fresh.map((n) => `"${n}"`).join(", ")} to ${PART_LISTS[typesList].label} from ${SPREADSHEET_SOURCE}` });
    lines.push(...sizeLines);
  }
  return withLog(data, entries, lines, at);
}

/**
 * Adds the feedback's entries that the lists are missing, and nothing else: seed entries staff have renamed since the
 * spreadsheet top-up aren't put back.
 */
function topUpFeedback(data: PartListsData, at: string): PartListsData {
  const entries = [...data.entries];
  const lines = (["constructions", "finishes"] as const).map((list) => addMissing(entries, list, FEEDBACK_LISTS[list], FEEDBACK_SOURCE));
  return withLog(data, entries, lines.filter((l) => l !== null), at);
}

/**
 * The one-time top-ups, oldest first. Each runs once per database (or demo browser), marked by its key, so it never
 * puts back what staff rename or hide later. To add entries later: give them a list like
 * `FEEDBACK_LISTS`, spread it into `PART_SEED` for new databases, and add a top-up here for the ones already set up.
 */
export const TOP_UPS: { key: string; apply: (data: PartListsData, at: string) => PartListsData }[] = [
  { key: SPREADSHEET_TOP_UP_KEY, apply: topUpSpreadsheet },
  { key: FEEDBACK_TOP_UP_KEY, apply: topUpFeedback },
];

/** The seed lists, for screens shown before the stored lists arrive; last, so everything it uses is defined (and for tests). */
export const SEED_LISTS: VisibleLists = visibleLists(seedEntries());
