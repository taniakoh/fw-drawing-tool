/**
 * The sling domain: Guided answers (Spec), what is drawn (Graph) and what the workshop needs (materials).
 * Pure functions, no UI. Terms follow CONTEXT.md. Shapes carried over from the prototype (branch prototype/drawing).
 */

import { ropeSizeList } from "./parts.js";

type RopeSizeList = ReturnType<typeof ropeSizeList>;

export type Material = "wire" | "chain";
export type TermKind =
  | "none" | "thimble-eye" | "soft-eye" | "solid-thimble" | "closed-socket" | "open-socket"
  | "fused-tapered" | "seizing" | "plain" | "stopper";
export type FittingKind = "none" | "hammerlock" | "link" | "eye-hook" | "clevis-hook" | "grab-hook" | "shackle";
export type NodeKind = "masterlink" | "assembly";

/**
 * `notStock` names the fields typed in because they were not on the part lists (a Not-stock item). It is saved with
 * the sling when picked, so later changes to the part lists never change what a saved FW says.
 */
export type RopeSpec = { material: Material; size: number; construction: string; finish: string; grade: string; notStock?: RopeField[] };
export type RopeField = "size" | "construction" | "finish" | "grade";
/**
 * One end of a leg: the termination on the rope, and any fitting through it. `notStock`: the fitting size was typed in.
 * `eyeSize`: a soft eye's size in whole millimetres, when one was keyed in; without it the eye is the workshop's standard.
 */
export type End = { term: TermKind; fitting: FittingKind; fittingSize: string; fittingCode: string; notStock?: boolean; eyeSize?: number };

/** An eye size as typed: whole millimetres, or none for an empty box or anything that isn't a size. */
export function parseEyeSize(text: string): number | undefined {
  const mm = Math.round(Number(text.trim()));
  return text.trim() && mm > 0 ? mm : undefined;
}
/** Give an end an eye size, or take it away. Only a soft eye has one: a thimble eye's size comes from the thimble. */
export function withEyeSize(e: End, mm: number | undefined): End {
  const { eyeSize: _, ...rest } = e;
  const size = mm && mm > 0 ? Math.round(mm) : 0;
  return e.term === "soft-eye" && size ? { ...rest, eyeSize: size } : rest;
}
/** Change an end's termination. A soft eye's size goes with it when it becomes something else. */
export const withTerm = (e: End, term: TermKind): End => withEyeSize({ ...e, term }, e.eyeSize);

/** How far each termination reaches in from a leg's outer end, in drawing units; the rope stops where it starts. */
export const TERM_LEN: Record<TermKind, number> = {
  none: 0, plain: 0, "thimble-eye": 40, "soft-eye": 56, "solid-thimble": 40, "closed-socket": 38, "open-socket": 38,
  "fused-tapered": 22, seizing: 12, stopper: 14,
};
/** How far each fitting reaches beyond the termination, in drawing units. */
export const FIT_LEN: Record<FittingKind, number> = { none: 0, hammerlock: 22, link: 18, "eye-hook": 46, "clevis-hook": 46, "grab-hook": 40, shackle: 34 };
/** How much of a leg's drawn length an end's parts take up. */
export const endReach = (e: End) => TERM_LEN[e.term] + FIT_LEN[e.fitting];
/** A leg end is either attached to a node (masterlink) or free at a point. */
export type Anchor = { node: string; slot: number } | { x: number; y: number };
export type Leg = { id: string; a: Anchor; b: Anchor; endA: End; endB: End; rope: RopeSpec; length: number };
export type GNode = { id: string; kind: NodeKind; size: string; code: string; x: number; y: number; notStock?: boolean };
export type Graph = { nodes: GNode[]; legs: Leg[] };

/** The answers a Guided drawing collects. Per-leg arrays let legs differ. */
export type Spec = {
  legs: number;
  rope: RopeSpec;
  head: "none" | NodeKind;
  headSize: string;
  headCode: string;
  /** The masterlink size was typed in, not picked from the part list. */
  headNotStock?: boolean;
  top: End;
  bottoms: End[];
  lengths: number[];
  qty: string;
  unit: "lengths" | "sets";
  /** "Different per leg" was chosen for the bottom ends and add-ons. Otherwise every leg copies leg 1. */
  bottomsPerLeg?: boolean;
  /** "Length per leg" was chosen. Otherwise every leg copies leg 1's length. */
  lengthsPerLeg?: boolean;
};

/** `notStock`: the item was typed in because it is not on the part lists, so the workshop may have to order it. */
export type MaterialLine = { item: string; qty: string; note?: string; notStock?: boolean };

/**
 * A new finish can move the rope to another size list (S/S 304 rope has its own sizes): the size is worked out as
 * stock or not stock again by the new list.
 */
export function withFinish(r: RopeSpec, finish: string, notStock: boolean, lists: Record<RopeSizeList, string[]>): RopeSpec {
  const next = flagRope({ ...r, finish }, "finish", notStock);
  return flagRope(next, "size", !lists[ropeSizeList(finish)].includes(String(r.size)));
}

/** Mark a rope field as typed in (not stock) or picked from the part list. */
export function flagRope(r: RopeSpec, field: RopeField, notStock: boolean): RopeSpec {
  const rest = (r.notStock ?? []).filter((f) => f !== field);
  const next = notStock ? [...rest, field] : rest;
  const { notStock: _, ...plain } = r;
  return next.length ? { ...plain, notStock: next } : plain;
}

export const TERM_LABEL: Record<TermKind, string> = {
  none: "No termination", "thimble-eye": "Thimble eye", "soft-eye": "Soft eye", "solid-thimble": "Solid thimble",
  "closed-socket": "Closed spelter socket", "open-socket": "Open spelter socket", "fused-tapered": "Fused & tapered",
  seizing: "Seizing", plain: "Plain", stopper: "Stopper",
};
export const FITTING_LABEL: Record<FittingKind, string> = {
  none: "Nothing", hammerlock: "Hammerlock", link: "Link", "eye-hook": "Eye hook", "clevis-hook": "Clevis hook",
  "grab-hook": "Clevis grab hook", shackle: "Shackle",
};
export const NODE_LABEL: Record<NodeKind, string> = { masterlink: "Masterlink", assembly: "Masterlink assembly" };
/** Fittings offered at the bottom of a leg, by what the leg is made of. */
export const WIRE_ADDONS: FittingKind[] = ["none", "shackle", "eye-hook", "clevis-hook"];
export const CHAIN_BOTTOMS: FittingKind[] = ["clevis-hook", "grab-hook", "eye-hook", "shackle", "none"];
/** What joins a chain leg to the masterlink. */
export const CHAIN_TOPS: FittingKind[] = ["hammerlock", "link", "none"];
/** Wire rope terminations offered in Guided, in the order the paper form lists them. */
export const WIRE_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "plain", "stopper"];
/** Every eye takes one ferrule, drawn or not. */
const EYES: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble"];
/** How many ferrules one leg takes: one per eye on a wire rope leg (as materials() lists them). */
const ferrulesOn = (l: Leg) => (l.rope.material === "wire" ? [l.endA, l.endB].filter((e) => EYES.includes(e.term)).length : 0);

/** A leg's keyed-in eye sizes in words: "500mm soft eye both ends", "500mm soft eye top"; "" when it has none. */
function legEyes(l: Leg): string {
  const { endA: a, endB: b } = l;
  if (a.eyeSize && a.eyeSize === b.eyeSize) return `${termText(a)} both ends`;
  return [a.eyeSize ? `${termText(a)} top` : "", b.eyeSize ? `${termText(b)} bottom` : ""].filter(Boolean).join(", ");
}

/** Where a leg hangs from a node: an assembly splits its legs between its two intermediate links. */
export function attachPoint(node: GNode, slot: number, legCount: number) {
  if (node.kind === "assembly") {
    const left = legCount <= 2 ? slot === 0 : slot < legCount / 2;
    return { x: node.x + (left ? -17 : 17), y: node.y + 72 };
  }
  return { x: node.x, y: node.y + 36 };
}

/** The drawing position of a leg end. */
export function anchorPoint(g: Graph, a: Anchor) {
  if ("node" in a) {
    const node = g.nodes.find((n) => n.id === a.node);
    if (!node) return { x: 0, y: 0 };
    const count = g.legs.filter((l) => ("node" in l.a && l.a.node === node.id) || ("node" in l.b && l.b.node === node.id)).length;
    return attachPoint(node, a.slot, count);
  }
  return a;
}

/** Lay a Guided spec out as a drawing. Not to scale: lengths are labels, though longer legs hang a little lower. */
export function layout(s: Spec): Graph {
  const n = s.legs;
  const legs: Leg[] = [];
  const lengthOf = (i: number) => s.lengths[i] ?? 0;
  const bottomOf = (i: number) => s.bottoms[i] ?? s.bottoms[0]!;
  if (n === 1 && s.head === "none") {
    legs.push({ id: "l1", a: { x: 70, y: 150 }, b: { x: 530, y: 150 }, endA: s.top, endB: bottomOf(0), rope: s.rope, length: lengthOf(0) });
    return { nodes: [], legs };
  }
  const head: GNode = {
    id: "n1", kind: s.head === "none" ? "masterlink" : s.head, size: s.headSize, code: s.headCode, x: 300, y: 70, ...(s.headNotStock ? { notStock: true } : {}),
  };
  const spread = n >= 4 ? 130 : n === 3 ? 160 : 190;
  const known = s.lengths.slice(0, n).filter((m) => m > 0);
  const lo = Math.min(...known), hi = Math.max(...known);
  for (let i = 0; i < n; i++) {
    const len = lengthOf(i);
    const drop = hi > lo && len > 0 ? ((len - lo) / (hi - lo)) * 60 : 0;
    legs.push({
      id: `l${i + 1}`, a: { node: head.id, slot: i }, b: { x: 300 + (i - (n - 1) / 2) * spread, y: 360 + drop },
      endA: s.top, endB: bottomOf(i), rope: s.rope, length: len,
    });
  }
  return { nodes: [head], legs };
}

/** The grade every new chain leg gets: C&C only builds with alloy chain, so nobody picks one (CONTEXT.md, #46). */
export const ALLOY = "Alloy";
/** A chain's grade in running text: "alloy" for alloy chain, else the grade an older FW was saved with ("G80"). */
export const gradeText = (grade: string) => (grade === ALLOY ? "alloy" : grade);

/** In plain words for the materials list: "Wire rope, 16mm thick (6x36 IWRC galv)", "Chain, 16mm thick (alloy)". */
const ropeName = (r: RopeSpec) => {
  const kind = r.material === "chain" ? [gradeText(r.grade)] : [r.construction, r.finish];
  const extra = kind.filter(Boolean).join(" ");
  return `${r.material === "chain" ? "Chain" : "Wire rope"}, ${r.size}mm thick${extra ? ` (${extra})` : ""}`;
};
/** A part on the materials list: "Shackle 4.75T Bow Sp", "Masterlink assembly 38mm". */
const listItem = (label: string, size: string, code: string) => [label, size ? sized(size) : "(no size)", code].filter(Boolean).join(" ");
/** A part in the description line: "4.75T shackle Bow Sp", "38mm masterlink assembly". */
const partText = (label: string, size: string, code: string) => [size ? sized(size) : "", label.toLowerCase(), code].filter(Boolean).join(" ");
/** "16" → "16mm"; "4.75T" stays as typed. */
export const sized = (size: string) => (/^\d+(\.\d+)?$/.test(size.trim()) ? `${size.trim()}mm` : size.trim());
const metres = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} m`;

/** Materials for one sling, multiplied by its quantity. Ferrules and thimbles are added for every eye. */
export function materials(g: Graph, qtyText: string): MaterialLine[] {
  const qty = Math.max(1, parseInt(qtyText, 10) || 1);
  const lines: MaterialLine[] = [];
  const count = new Map<string, number>();
  const notStock = new Set<string>();
  const add = (k: string, flagged = false) => {
    count.set(k, (count.get(k) ?? 0) + 1);
    if (flagged) notStock.add(k);
  };

  const byRope = new Map<string, number[]>();
  const eyesByRope = new Map<string, { leg: number; text: string }[]>();
  g.legs.forEach((l, i) => {
    byRope.set(ropeName(l.rope), [...(byRope.get(ropeName(l.rope)) ?? []), l.length]);
    eyesByRope.set(ropeName(l.rope), [...(eyesByRope.get(ropeName(l.rope)) ?? []), { leg: i, text: legEyes(l) }]);
    if (l.rope.notStock?.length) notStock.add(ropeName(l.rope));
  });
  for (const [name, lens] of byRope) {
    const groups = new Map<number, number>();
    lens.forEach((m) => groups.set(m, (groups.get(m) ?? 0) + 1));
    const desc = [...groups].map(([m, c]) => `${c} ${c === 1 ? "leg" : "legs"} × ${metres(m)}`).join(" + ");
    const total = lens.reduce((a, b) => a + b, 0) * qty;
    // "× 2 sets" / "× 4 lengths", in the unit the quantity was written in
    const unit = qtyText.match(/\b(sets?|lengths?)\b/i)?.[1]?.toLowerCase().replace(/s$/, "");
    const times = qty > 1 ? `, × ${qty}${unit ? ` ${unit}s` : ""}` : "";
    // keyed-in eye sizes go with the rope, for whoever works out the cut length: once if every leg's match, else leg by leg
    const eyes = eyesByRope.get(name) ?? [];
    const same = eyes.every((e) => e.text === eyes[0]?.text);
    const eyeNote = (same ? [eyes[0]?.text ?? ""] : eyes.filter((e) => e.text).map((e) => `leg ${e.leg + 1} ${e.text}`)).filter(Boolean);
    lines.push({ item: name, qty: `${metres(total)} total`, note: [`${desc}${times}`, "measured end to end", ...eyeNote].join(", "), ...(notStock.has(name) ? { notStock: true } : {}) });
  }
  for (const n of g.nodes) add(listItem(NODE_LABEL[n.kind], n.size, n.code), !!n.notStock);
  for (const l of g.legs) {
    const d = l.rope.size;
    for (const e of [l.endA, l.endB]) {
      if (e.term === "thimble-eye") add(`Thimble ${d}mm (JIS)`);
      else if (e.term === "solid-thimble") add(`Solid thimble for ${d}mm rope`);
      else if (e.term === "closed-socket" || e.term === "open-socket") add(`${TERM_LABEL[e.term]} for ${d}mm rope`);
      else if (e.term === "stopper") add(`Stopper ${d}mm`);
      if (l.rope.material === "wire" && EYES.includes(e.term)) add(`Ferrule ${d}mm aluminium`);
      if (e.fitting !== "none") add(listItem(FITTING_LABEL[e.fitting], e.fittingSize, e.fittingCode), !!e.notStock);
    }
  }
  for (const [k, c] of count) lines.push({ item: k, qty: String(c * qty), ...(notStock.has(k) ? { notStock: true } : {}) });
  return lines;
}

/** A one-click change to the ends of some legs: which end ("a" top, "b" bottom) and what to set on it. */
export type Fix = { label: string; legs: string[]; which: "a" | "b"; set: Partial<End> };
/**
 * A rule note: Check (warn), Suggestion or Note (info). Notes never block saving or printing, and never print.
 * `about` says which part of the sling it concerns, so the screen can show it beside that Guided question.
 */
export type Advice = {
  level: "warn" | "suggest" | "info";
  text: string;
  about: "head" | "top" | "bottom" | "length" | "quantity" | "terminations";
  fix?: Fix;
};

/** "Leg 3", "Legs 1-4", "Legs 1, 3 and 4"; null on a 1-leg sling, where there is only "the leg". */
function whichLegs(idx: number[], total: number): string | null {
  if (total === 1) return null;
  if (idx.length === 1) return `Leg ${idx[0]! + 1}`;
  const run = idx.every((v, k) => k === 0 || v === idx[k - 1]! + 1);
  const n = idx.map((i) => i + 1);
  return `Legs ${run ? `${n[0]}-${n[n.length - 1]}` : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`}`;
}
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const forLegs = (who: string | null, t: string) => (who ? `${who}: ${t}` : capital(t));

/** The rule notes for one sling, from its drawing and quantity. Legs that share a problem share one note. */
export function advice(g: Graph, qtyText: string): Advice[] {
  const warn: Advice[] = [], suggest: Advice[] = [], info: Advice[] = [];
  const total = g.legs.length;
  // Leg indexes grouped by problem, in the order the problems are first found.
  type Make = (who: string | null, legIds: string[]) => Advice;
  const groups = new Map<string, { idx: number[]; make: Make }>();
  const onLeg = (key: string, i: number, make: Make) => {
    const grp = groups.get(key) ?? { idx: [], make };
    grp.idx.push(i);
    groups.set(key, grp);
  };

  for (const n of g.nodes) {
    if (!n.size.trim()) warn.push({ level: "warn", about: "head", text: `The ${NODE_LABEL[n.kind].toLowerCase()} has no size.` });
  }
  for (const which of ["a", "b"] as const) {
    g.legs.forEach((l, i) => {
      const e = which === "a" ? l.endA : l.endB;
      if (e.fitting === "none") return;
      const part = FITTING_LABEL[e.fitting].toLowerCase();
      const where = which === "a" ? "top" : "bottom";
      const size = e.fittingSize.trim();
      const d = l.rope.size;
      if (!size) {
        onLeg(`nosize:${which}:${e.fitting}`, i, (who) => ({ level: "warn", about: where, text: forLegs(who, `the ${part} has no size.`) }));
      } else if (l.rope.material === "chain" && e.fitting !== "shackle" && /^\d+(\.\d+)?$/.test(size) && Number(size) !== d) {
        // Shackles are rated in tonnes, so only chain fittings sized in mm are compared with the chain.
        onLeg(`size:${which}:${e.fitting}:${size}:${d}`, i, (who, legIds) => ({
          level: "warn", about: where, text: forLegs(who, `the ${part} is ${sized(size)} but the chain is ${d}mm.`),
          fix: { label: `Make it ${d}mm`, legs: legIds, which, set: { fittingSize: String(d) } },
        }));
      }
    });
  }
  g.legs.forEach((l, i) => {
    if (!l.length) onLeg("nolength", i, (who) => ({
      level: "warn", about: "length", text: who ? `${who} ${who.startsWith("Legs") ? "have" : "has"} no length.` : "The leg has no length.",
    }));
  });
  g.legs.forEach((l, i) => {
    const a = l.a;
    if (l.rope.material !== "chain" || !("node" in a) || l.endA.fitting !== "none") return;
    const node = g.nodes.find((n) => n.id === a.node);
    const d = l.rope.size;
    onLeg(`join:${a.node}:${d}`, i, (_who, legIds) => ({
      level: "suggest", about: "top",
      text: `Join the chain to the ${NODE_LABEL[node?.kind ?? "masterlink"].toLowerCase()} with a ${d}mm hammerlock.`,
      fix: { label: `Add ${d}mm hammerlock`, legs: legIds, which: "a", set: { fitting: "hammerlock", fittingSize: String(d) } },
    }));
  });
  for (const grp of groups.values()) {
    const a = grp.make(whichLegs(grp.idx, total), grp.idx.map((i) => g.legs[i]!.id));
    (a.level === "warn" ? warn : suggest).push(a);
  }
  if (!qtyText.trim()) warn.push({ level: "warn", about: "quantity", text: "Enter the quantity." });

  const qty = Math.max(1, parseInt(qtyText, 10) || 1);
  const eyes = qty * g.legs.reduce((c, l) => c + ferrulesOn(l), 0);
  if (eyes) info.push({ level: "info", about: "terminations", text: `${eyes} ferrule${eyes > 1 ? "s" : ""} added for the eyes (not drawn).` });
  return [...warn, ...suggest, ...info];
}

const withFix = (e: End, fix: Fix): End => ({ ...e, ...fix.set });

/** Apply a note's Fix to a drawing. */
export function fixGraph(g: Graph, fix: Fix): Graph {
  return {
    ...g,
    legs: g.legs.map((l) => (!fix.legs.includes(l.id) ? l : fix.which === "a" ? { ...l, endA: withFix(l.endA, fix) } : { ...l, endB: withFix(l.endB, fix) })),
  };
}

/** Apply a note's Fix to Guided answers. Legs laid out from a spec are "l1", "l2"…; the top end is shared by every leg. */
export function fixSpec(s: Spec, fix: Fix): Spec {
  if (fix.which === "a") return { ...s, top: withFix(s.top, fix) };
  const idx = new Set(fix.legs.map((id) => Number(id.slice(1)) - 1));
  return { ...s, bottoms: s.bottoms.map((b, i) => (idx.has(i) ? withFix(b, fix) : b)) };
}

/**
 * A sling's drawing as saved in the FW: how it was made, what is drawn, and whether it is finished.
 * A Guided drawing opened in Custom keeps its answers, so "Change answers" can redraw it (after asking).
 */
export type SlingDrawing =
  | { source: "guided"; spec: Spec; graph: Graph; finished: boolean }
  | { source: "custom"; spec: Spec | null; graph: Graph; finished: boolean };

export const end = (term: TermKind, fitting: FittingKind = "none", fittingSize = "", fittingCode = ""): End =>
  ({ term, fitting, fittingSize, fittingCode });
const softEye = (mm: number): End => ({ ...end("soft-eye"), eyeSize: mm });
const wire = (size: number, construction: string, finish = "galv"): RopeSpec => ({ material: "wire", size, construction, finish, grade: "" });
const chain = (size: number, grade = ALLOY): RopeSpec => ({ material: "chain", size, construction: "", finish: "", grade });
/** The chain a sling starts with when "Chain" is picked, before a size is chosen. */
export const CHAIN_START = chain(16);
const each = <T,>(n: number, x: T): T[] => Array.from({ length: n }, () => x);

/** The real sample FWs (docs/source/sample-worksheets.md) as Guided answers: test fixtures and "Try a sample". */
export const SAMPLE_SPECS = {
  singmar: { legs: 1, rope: wire(20, "6x24 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [4], qty: "2", unit: "lengths" },
  sms: { legs: 1, rope: wire(10, "6x37 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("plain")], lengths: [6], qty: "1", unit: "lengths" },
  holeeA: { legs: 4, rope: wire(24, "6x36 IWRC"), head: "masterlink", headSize: "45", headCode: "Gunnebo PO", top: end("thimble-eye"), bottoms: each(4, end("thimble-eye")), lengths: [6, 6, 8.5, 8.5], qty: "1", unit: "sets", lengthsPerLeg: true },
  holeeB: { legs: 1, rope: wire(26, "6x36 IWRC"), head: "none", headSize: "", headCode: "", top: softEye(500), bottoms: [softEye(500)], lengths: [6], qty: "4", unit: "lengths" },
  altechA: { legs: 4, rope: wire(16, "6x36 IWRC"), head: "assembly", headSize: "25", headCode: "", top: end("thimble-eye"), bottoms: each(4, end("thimble-eye", "shackle", "4.75T", "Bow Sp")), lengths: [2, 2, 2, 2], qty: "2", unit: "sets" },
  altechB: {
    legs: 4, rope: chain(16), head: "assembly", headSize: "38", headCode: "", top: end("none", "hammerlock", "16", "+ 3 link"),
    bottoms: [end("none", "grab-hook", "16", "(LHS)"), end("none", "grab-hook", "16", "(LHS)"), end("none", "clevis-hook", "16", "Bk"), end("none", "clevis-hook", "16", "Bk")],
    lengths: [6, 6, 6, 6], qty: "1", unit: "sets", bottomsPerLeg: true,
  },
} satisfies Record<string, Spec>;

/** A fresh Guided spec: one wire rope leg with thimble eyes, nothing else decided. */
export function newSpec(): Spec {
  return {
    legs: 1, rope: wire(20, "6x24 FC"), head: "none", headSize: "", headCode: "",
    top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [0], qty: "", unit: "lengths",
  };
}

/** "2 lengths", "1 length", "4 sets", "1 set". */
export const qtyText = (qty: string, unit: Spec["unit"]) => (qty.trim() ? `${qty.trim()} ${qty.trim() === "1" ? unit.replace(/s$/, "") : unit}` : "");

/** The usual head for a leg count: none for 1, a masterlink for 2, a masterlink assembly for 3 or 4. */
const usualHead = (n: number): Spec["head"] => (n === 1 ? "none" : n === 2 ? "masterlink" : "assembly");

/**
 * Answer "How many legs?": new legs copy leg 1. When the count changes, the head and unit follow the usual ones,
 * except a head the requestor chose themselves (a single masterlink on 4 legs stays when going to 3).
 */
export function withLegs(s: Spec, n: number): Spec {
  if (n === s.legs) return s;
  const fill = <T,>(arr: T[]) => Array.from({ length: n }, (_, i) => arr[i] ?? arr[0]!);
  const chosen = s.legs > 1 && n > 1 && s.head !== usualHead(s.legs);
  return {
    ...s, legs: n, head: chosen ? s.head : usualHead(n),
    bottoms: fill(s.bottoms), lengths: fill(s.lengths), unit: n > 1 ? "sets" : "lengths",
  };
}

/** Answer "Wire rope or chain?": wire starts with thimble eyes; chain with a hammerlock of the chain size at the top and clevis hooks below. */
export function withMaterial(s: Spec, m: Material): Spec {
  if (m === s.rope.material) return s;
  if (m === "wire") return { ...s, rope: newSpec().rope, top: end("thimble-eye"), bottoms: s.bottoms.map(() => end("thimble-eye")) };
  const d = String(CHAIN_START.size);
  return { ...s, rope: CHAIN_START, top: end("none", "hammerlock", d), bottoms: s.bottoms.map(() => end("none", "clevis-hook", d)) };
}

/**
 * Change the rope or chain size. On chain, fittings that were at the old chain size (or had none) follow it; given the
 * part lists, a fitting that follows is flagged not stock again by its new size.
 */
export function withRopeSize(s: Spec, size: number, lists?: FittingLists): Spec {
  if (s.rope.material !== "chain") return { ...s, rope: { ...s.rope, size } };
  const follow = (e: End): End => {
    if (e.fitting === "none" || (e.fittingSize !== "" && e.fittingSize !== String(s.rope.size))) return e;
    const moved = { ...e, fittingSize: String(size) };
    return lists ? reflagFitting(moved, lists) : moved;
  };
  return { ...s, rope: { ...s.rope, size }, top: follow(s.top), bottoms: s.bottoms.map(follow) };
}

const ropeShort = (r: RopeSpec) => (r.material === "chain" ? `${r.size}mm ${gradeText(r.grade)} chain`.replace(/\s+/g, " ") : `${r.size}mm (${r.construction}) ${r.finish}`.trim());
const fittingText = (e: End) => partText(FITTING_LABEL[e.fitting], e.fittingSize, e.fittingCode);
/** "thimble eye", "500mm soft eye". */
const termText = (e: End) => `${e.eyeSize ? `${e.eyeSize}mm ` : ""}${TERM_LABEL[e.term].toLowerCase()}`;
const sameTerm = (a: End, b: End) => a.term === b.term && a.eyeSize === b.eyeSize;
const sameEnd = (a: End, b: End) => sameTerm(a, b) && a.fitting === b.fitting && a.fittingSize === b.fittingSize && a.fittingCode === b.fittingCode;
/** A fitting size picked from its part list, or typed in (not stock). */
export function withFittingSize(e: End, size: string, notStock: boolean): End {
  const { notStock: _, ...rest } = e;
  return notStock ? { ...rest, fittingSize: size, notStock } : { ...rest, fittingSize: size };
}
/** Which part list a fitting's size comes from. Shackles are rated in tonnes; hooks and links go by the chain they fit. */
export const fittingList = (f: FittingKind): "hammerlockSizes" | "shackleRatings" | "hookSizes" =>
  f === "hammerlock" ? "hammerlockSizes" : f === "shackle" ? "shackleRatings" : "hookSizes";
/** The fitting part lists as pickers offer them (hidden entries left out). */
export type FittingLists = Record<ReturnType<typeof fittingList>, string[]>;
/**
 * A fitting whose size or kind changed without being picked (it followed the chain size, or another kind was chosen):
 * not stock again by whether its size is on the list for its kind.
 */
export function reflagFitting(e: End, lists: FittingLists): End {
  const size = e.fittingSize.trim().toLowerCase().replace(/mm$/, "");
  const onList = e.fitting === "none" || !size || lists[fittingList(e.fitting)].some((v) => v.toLowerCase() === size);
  return withFittingSize(e, e.fittingSize, !onList);
}
const mtr = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} mtr`;

/** The FW description line from the Guided answers, in the words requestors write on the paper form. */
export function description(s: Spec): string {
  const isWire = s.rope.material === "wire";
  const bottoms = s.bottoms.slice(0, s.legs);
  const out = [`${s.legs > 1 ? `${s.legs}-leg ` : ""}${ropeShort(s.rope)}`];
  if (s.head !== "none") out.push(partText(NODE_LABEL[s.head], s.headSize, s.headCode));
  const bothEnds = isWire && s.top.term !== "none" && bottoms.every((b) => sameTerm(b, s.top));
  if (isWire && s.top.term !== "none") out.push(`${termText(s.top)} ${bothEnds ? "both ends" : "top"}`);
  if (s.top.fitting !== "none") out.push(fittingText(s.top));
  // Bottom ends, grouped where neighbouring legs match: "legs 1-2 …, legs 3-4 …".
  const bottomText = (e: End) =>
    [isWire && !bothEnds && e.term !== "none" ? `${termText(e)} bottom` : "", e.fitting !== "none" ? fittingText(e) : ""].filter(Boolean).join(", ");
  const groups: { from: number; to: number; e: End }[] = [];
  bottoms.forEach((e, i) => {
    const last = groups[groups.length - 1];
    if (last && sameEnd(last.e, e)) last.to = i;
    else groups.push({ from: i, to: i, e });
  });
  for (const g of groups) {
    const t = bottomText(g.e);
    if (!t) continue;
    if (s.legs === 1) out.push(t);
    else if (groups.length === 1) out.push(`${t} on each leg`);
    else out.push(`${g.from === g.to ? `leg ${g.from + 1}` : `legs ${g.from + 1}-${g.to + 1}`} ${t}`);
  }
  const lens = s.lengths.slice(0, s.legs).filter((m) => m > 0);
  const counts = new Map<number, number>();
  lens.forEach((m) => counts.set(m, (counts.get(m) ?? 0) + 1));
  if (counts.size === 1) out.push(mtr(lens[0]!));
  else if (counts.size > 1) out.push([...counts].map(([m, c]) => `${c} × ${mtr(m)}`).join(" + "));
  return out.join(", ");
}

/** What the sling tag stamps for any drawing: from the Guided answers, or read off a drawing changed in Custom. */
export function drawingStamps(d: SlingDrawing, quantity: string): string[] {
  if (d.source === "guided") return tagStamps(d.spec, quantity);
  const legs = d.graph.legs;
  const first = legs[0];
  const out = first ? [`${first.rope.size}mm ${first.rope.material === "chain" ? first.rope.grade : first.rope.construction}`.trim(), `${legs.length} leg${legs.length > 1 ? "s" : ""}`] : [];
  const lens = [...new Set(legs.map((l) => l.length).filter(Boolean))];
  if (lens.length) out.push(lens.map((m) => `${m} m`).join(" / "));
  if (quantity.trim()) out.push(`Qty ${quantity.trim()}`);
  return out;
}

/** What the sling tag stamps: size and construction (or grade), legs, lengths, quantity. */
export function tagStamps(s: Spec, quantity: string): string[] {
  const out = [`${s.rope.size}mm ${s.rope.material === "chain" ? s.rope.grade : s.rope.construction}`.trim(), `${s.legs} leg${s.legs > 1 ? "s" : ""}`];
  const lens = [...new Set(s.lengths.filter(Boolean))];
  if (lens.length) out.push(lens.map((m) => `${m} m`).join(" / "));
  if (quantity.trim()) out.push(`Qty ${quantity.trim()}`);
  return out;
}
