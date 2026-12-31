/**
 * The sling domain: Guided answers (Spec), what is drawn (Graph) and what the workshop needs (materials).
 * Pure functions, no UI. Terms follow CONTEXT.md. Shapes carried over from the prototype (branch prototype/drawing).
 */

import { PART_LISTS, ropeSizeList, VARIANT_PARTS, variantTitle, type Shape, type Unit, type VisibleLists, type VisibleVariant } from "./parts.js";
import { linkText, suggestLink } from "./masterlinks.js";

type RopeSizeList = ReturnType<typeof ropeSizeList>;

export type Material = "wire" | "chain";
export type TermKind =
  | "none" | "thimble-eye" | "soft-eye" | "clipped-eye" | "solid-thimble" | "closed-socket" | "open-socket"
  | "fused-tapered" | "seizing" | "plain" | "stopper";
/**
 * What can be fitted to a leg end. A shackle or hook has a Variant (its type). "eye-hook", "clevis-hook" and "grab-hook"
 * are only on FWs saved before hooks had types (#54): they are drawn and described as they were, and no longer offered.
 */
export type FittingKind = "none" | "hammerlock" | "link" | "shackle" | "hook" | "eye-hook" | "clevis-hook" | "grab-hook";
export type NodeKind = "masterlink" | "assembly";

/**
 * `notStock` names the fields typed in because they were not on the part lists (a Not-stock item). It is saved with
 * the sling when picked, so later changes to the part lists never change what a saved FW says.
 */
export type RopeSpec = { material: Material; size: number; construction: string; finish: string; grade: string; notStock?: RopeField[] };
export type RopeField = "size" | "construction" | "finish" | "grade";
/**
 * A shackle or hook's Variant (shown as its type), saved with the end as it was picked, with its drawing and unit, so
 * later changes to the part lists never change a saved FW. `name` "": no type picked yet. `notStock`: typed in, not on
 * the list; it is drawn with the part's usual shape and its size is free text.
 */
export type FittingVariant = { name: string; shape?: Shape; unit?: Unit; notStock?: boolean };
/**
 * One end of a leg: the termination on the rope, and any fitting through it. `notStock`: the fitting size was typed in.
 * `eyeSize`: a soft eye's size in whole millimetres, when one was keyed in; without it the eye is the workshop's standard.
 * `variant`: a shackle or hook's type. A shackle saved before types (#54) has none, and is drawn and described as it was.
 * `clips`: a clipped eye's wire rope clips (#55).
 */
export type End = {
  term: TermKind; fitting: FittingKind; fittingSize: string; fittingCode: string; notStock?: boolean; eyeSize?: number; variant?: FittingVariant;
  clips?: Clips;
};
/**
 * The wire rope clips holding a clipped eye: how many, their type (a wire rope clip Variant, "" for none) and size in
 * mm. Set from the rope when the eye is picked and following it after, until changed by hand. `notStock`: the size is
 * not on the type's list; `typeNotStock`: the type was typed in; `countSet`: the count was typed in, so it no longer
 * follows the rope size (#61).
 */
export type Clips = { count: number; type: string; size: string; notStock?: boolean; typeNotStock?: boolean; countSet?: boolean };
/** Clips per eye when there is no rope to go by. */
export const CLIPS_PER_EYE = 3;
/**
 * Clips per eye and rope to turn back, by rope size: the higher count of Crosby G-450 (Table 1, catalogue p. 398) and
 * Green Pin (EN 13411-5 Type B), and the source of that count. Rows run to `upTo` mm; a size between rows takes the
 * next row up. Above 40mm only Crosby has figures. See docs/research/clips-and-masterlinks.md, section 1.2.
 */
const CLIP_TABLE: { upTo: number; clips: number; turnBack: number; source: string }[] = [
  { upTo: 4, clips: 2, turnBack: 83, source: "Crosby G-450" },
  { upTo: 5, clips: 2, turnBack: 95, source: "Crosby G-450" },
  { upTo: 7, clips: 2, turnBack: 120, source: "Crosby G-450" },
  { upTo: 8, clips: 3, turnBack: 133, source: "Green Pin" },
  { upTo: 10, clips: 3, turnBack: 165, source: "Green Pin" },
  { upTo: 11, clips: 3, turnBack: 178, source: "Green Pin" },
  { upTo: 12, clips: 3, turnBack: 292, source: "Green Pin" },
  { upTo: 13, clips: 3, turnBack: 292, source: "Crosby G-450" },
  { upTo: 16, clips: 3, turnBack: 305, source: "Crosby G-450" },
  { upTo: 20, clips: 4, turnBack: 460, source: "Crosby G-450" },
  { upTo: 22, clips: 4, turnBack: 480, source: "Crosby G-450" },
  { upTo: 26, clips: 5, turnBack: 660, source: "Crosby G-450" },
  { upTo: 30, clips: 6, turnBack: 860, source: "Crosby G-450" },
  { upTo: 36, clips: 7, turnBack: 1120, source: "Crosby G-450" },
  { upTo: 40, clips: 8, turnBack: 1370, source: "Crosby G-450" },
  { upTo: 42, clips: 8, turnBack: 1470, source: "Crosby G-450" },
  { upTo: 46, clips: 8, turnBack: 1550, source: "Crosby G-450" },
  { upTo: 52, clips: 8, turnBack: 1800, source: "Crosby G-450" },
  { upTo: 58, clips: 8, turnBack: 1850, source: "Crosby G-450" },
  { upTo: 65, clips: 9, turnBack: 2130, source: "Crosby G-450" },
  { upTo: 72, clips: 10, turnBack: 2540, source: "Crosby G-450" },
  { upTo: 78, clips: 10, turnBack: 2690, source: "Crosby G-450" },
  { upTo: 90, clips: 12, turnBack: 3780, source: "Crosby G-450" },
];
const clipRow = (mm: number) => (mm > 0 ? CLIP_TABLE.find((r) => mm <= r.upTo) : undefined);
/** The fewest clips per eye for a rope size (mm), from the clip table; undefined for no size or above 90mm. */
export const clipsPerEye = (mm: number): number | undefined => clipRow(mm)?.clips;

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
/**
 * Change an end's termination. A soft eye's size goes with it when it becomes something else, and so do a clipped eye's
 * clips. A new clipped eye takes the rope's clips (given the rope): its finish's type, its size, and the clip table's
 * count for its size.
 */
export function withTerm(e: End, term: TermKind, rope?: RopeSpec, lists?: FittingLists): End {
  const { clips, ...rest } = withEyeSize({ ...e, term }, e.eyeSize);
  if (term !== "clipped-eye") return rest;
  return { ...rest, clips: clips ?? clipsFor(rope, lists) };
}
/** The clip type that goes with a rope finish: S/S 304 for stainless rope, GALVD for any other (galv, ungalv, PVC Coated). */
export const clipTypeFor = (finish: string) => (ropeSizeList(finish) === "stainlessWireSizes" ? "S/S 304" : "GALVD");
/** A rope's or chain's size as a part takes it: none while none is picked (0), so it shows as missing, not as "0mm" (#95). */
const sizeText = (mm: number) => (mm ? String(mm) : "");
/** A new clipped eye's clips, from the rope: its finish's type and its size. */
function clipsFor(rope?: RopeSpec, lists?: FittingLists): Clips {
  const c: Clips = { count: (rope && clipsPerEye(rope.size)) || CLIPS_PER_EYE, type: rope ? clipTypeFor(rope.finish) : "", size: rope ? sizeText(rope.size) : "" };
  return lists ? reflagClips(c, lists) : c;
}
const findClipType = (lists: FittingLists, name: string) =>
  lists.variants.find((v) => v.part === "clip" && v.name.toLowerCase() === name.trim().toLowerCase());
/** Clips not stock again by whether their size is on their type's list. A typed-in type's size is free text. */
function reflagClips(c: Clips, lists: FittingLists): Clips {
  const { notStock: _, ...rest } = c;
  if (c.typeNotStock || !c.type.trim() || !c.size.trim()) return rest;
  return findClipType(lists, c.type)?.sizes.includes(c.size.trim()) ? rest : { ...rest, notStock: true };
}
const onClips = (e: End, f: (c: Clips) => Clips): End => (e.clips ? { ...e, clips: f(e.clips) } : e);
/** How many clips hold the eye, typed in: a whole number, at least 1. It no longer follows the rope size. */
export const withClipCount = (e: End, n: number): End =>
  onClips(e, (c) => ({ ...c, count: Math.max(1, Math.round(n) || 1), countSet: true }));
/** The clips' type: one on the list (its size checked against its sizes), one typed in (not stock), or none (""). */
export function withClipType(e: End, name: string, notStock: boolean, lists: FittingLists): End {
  return onClips(e, (c) => {
    const { typeNotStock: _, ...rest } = c;
    const v = notStock ? undefined : findClipType(lists, name);
    const type = v?.name ?? name.trim();
    return reflagClips(notStock && type ? { ...rest, type, typeNotStock: true } : { ...rest, type }, lists);
  });
}
/** The clips' size in mm, picked from their type's list or typed in (not stock). */
export const withClipSize = (e: End, size: string, notStock: boolean): End =>
  onClips(e, (c) => { const { notStock: _, ...rest } = c; return notStock ? { ...rest, size, notStock } : { ...rest, size }; });
/**
 * A clipped eye's clips after the rope changed: the size follows the rope's while it was the old rope's (or none), and
 * a GALVD or S/S 304 type follows the finish while it was the old finish's. Drop forged and typed-in types stay. A count
 * not typed in follows the clip table for the new rope size.
 */
export function clipsFollow(e: End, from: RopeSpec, to: RopeSpec, lists?: FittingLists): End {
  if (!e.clips) return e;
  const c = e.clips;
  const size = !c.size.trim() || c.size.trim() === String(from.size) ? sizeText(to.size) : c.size;
  const type = !c.typeNotStock && (!c.type.trim() || c.type === clipTypeFor(from.finish)) ? clipTypeFor(to.finish) : c.type;
  const count = c.countSet || to.size === from.size ? c.count : clipsPerEye(to.size) ?? c.count;
  if (size === c.size && type === c.type && count === c.count) return e;
  const next = { ...c, size, type, count };
  return { ...e, clips: lists ? reflagClips(next, lists) : next };
}
/** Guided: give the sling another rope; clipped eyes' clips follow it. */
export function withRope(s: Spec, rope: RopeSpec, lists?: FittingLists): Spec {
  const follow = (e: End) => clipsFollow(e, s.rope, rope, lists);
  return { ...s, rope, top: follow(s.top), bottoms: s.bottoms.map(follow) };
}

/** How far each termination reaches in from a leg's outer end, in drawing units; the rope stops where it starts. */
export const TERM_LEN: Record<TermKind, number> = {
  none: 0, plain: 0, "thimble-eye": 40, "soft-eye": 56, "clipped-eye": 62, "solid-thimble": 40, "closed-socket": 38, "open-socket": 38,
  "fused-tapered": 22, seizing: 12, stopper: 14,
};
/** How far each fitting reaches beyond the termination, in drawing units. */
export const FIT_LEN: Record<FittingKind, number> = { none: 0, hammerlock: 22, link: 18, hook: 46, "eye-hook": 46, "clevis-hook": 46, "grab-hook": 40, shackle: 34 };
/** How much of a leg's drawn length an end's parts take up. */
export const endReach = (e: End) => TERM_LEN[e.term] + FIT_LEN[e.fitting];
/** A leg end is either attached to a node (masterlink) or free at a point. */
export type Anchor = { node: string; slot: number } | { x: number; y: number };
/** `clutch`: a shortening clutch on a chain leg, just below the top fitting (#56). */
export type Leg = { id: string; a: Anchor; b: Anchor; endA: End; endB: End; rope: RopeSpec; length: number; clutch?: Clutch };
/** A shortening clutch's size in mm, from the Shortening clutch sizes list; `notStock`: typed in, not on the list. */
export type Clutch = { size: string; notStock?: boolean };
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
  /** With `bottomsPerLeg`: the questions put back to "Same for every leg" while another still differs per leg. */
  sameEnds?: EndQuestion[];
  /** "Length per leg" was chosen. Otherwise every leg copies leg 1's length. */
  lengthsPerLeg?: boolean;
  /**
   * Chain only: each leg's shortening clutch, or null for none (#56). "Different per leg" on the bottom ends asks it per leg too.
   * Absent on FWs saved before clutches, and on wire rope.
   */
  clutches?: (Clutch | null)[];
};

/** `notStock`: the item was typed in because it is not on the part lists, so the workshop may have to order it. */
export type MaterialLine = { item: string; qty: string; note?: string; notStock?: boolean };
/**
 * A line of the Materials list with its parts kept apart, for the linked Excel sheet (#97): `name` without its size,
 * and the amount as a number. `noType` and `noLength`: something not picked or typed yet; no size is an empty `size`.
 */
export type MaterialItem = MaterialLine & { name: string; size: string; amount: number; unit: "m" | "pcs"; noType?: boolean; noLength?: boolean };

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
  none: "No termination", "thimble-eye": "Thimble eye", "soft-eye": "Soft eye", "clipped-eye": "Clipped eye", "solid-thimble": "Solid thimble",
  "closed-socket": "Closed spelter socket", "open-socket": "Open spelter socket", "fused-tapered": "Fused & tapered",
  seizing: "Seizing", plain: "Plain", stopper: "Stopper",
};
export const FITTING_LABEL: Record<FittingKind, string> = {
  none: "Nothing", hammerlock: "Hammerlock", link: "Link", hook: "Hook", "eye-hook": "Eye hook", "clevis-hook": "Clevis hook",
  "grab-hook": "Clevis grab hook", shackle: "Shackle",
};
export const NODE_LABEL: Record<NodeKind, string> = { masterlink: "Masterlink", assembly: "Masterlink assembly" };
/** Fittings offered at the bottom of a leg, by what the leg is made of. */
export const WIRE_ADDONS: FittingKind[] = ["none", "shackle", "hook"];
export const CHAIN_BOTTOMS: FittingKind[] = ["hook", "shackle", "none"];
/** The fittings to offer for an end: an old FW's eye, clevis or grab hook stays offered on the end that has it. */
export const offered = (options: FittingKind[], current: FittingKind) => (options.includes(current) ? options : [...options, current]);
/** What joins a chain leg to the masterlink. */
export const CHAIN_TOPS: FittingKind[] = ["hammerlock", "link", "none"];
/** Wire rope terminations offered in Guided, in the order the paper form lists them. */
export const WIRE_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "clipped-eye", "solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "plain", "stopper"];
/** Every pressed eye takes one ferrule, drawn or not. A clipped eye is held with clips instead. */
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

/** The drawing area's coordinates: the frame Guided lays slings out in, and Custom draws in. */
export const CANVAS = { width: 600, height: 510 };
/** How far inside the drawing area's edge a leg end stays, so the rope end and fitting on it stay inside too. */
export const END_MARGIN = 48;

/** How far from a point, along a direction, a leg end can go and stay inside the drawing area. */
export function reachToEdge(p: { x: number; y: number }, ux: number, uy: number): number {
  const m = END_MARGIN;
  const along = (v: number, u: number, size: number) => (u > 1e-9 ? (size - m - v) / u : u < -1e-9 ? (m - v) / u : Infinity);
  return Math.max(0, Math.min(along(p.x, ux, CANVAS.width), along(p.y, uy, CANVAS.height)));
}

/** How far down a chain leg a shortening clutch takes (#56). */
export const CLUTCH_LEN = 26;

// Legs to scale within a sling (#70). Each sling has its own scale: its longest leg fills the space and the others
// are drawn in proportion. Parts keep their fixed size, so a leg too short for them is drawn longer than to scale, with
// some rope or chain showing between them (#100); its written length is what counts.
// A leg is scaled along its own line from its fixed end (the one on a masterlink). One hanging from a masterlink is
// scaled by how far it hangs, so legs of one length end level, as on the paper FW.

/** How far below its masterlink a leg of the sling's longest length hangs: Guided's legs end at y 360 under one at y 70. */
const HANG = 290;
/** How long a leg not hanging from a masterlink is drawn at the sling's longest length: Guided's 1-leg sling. */
const FREE_SPAN = 460;
/** The least rope or chain drawn between a leg's end parts, however short the leg is (#100). */
export const SHORT_ROPE = 40;
/** The gap left between a leg's end parts where there is no room even for that. */
const PARTS_GAP = 10;

/** A leg on a masterlink hangs from it when it points down at least this steeply (the sine of its angle); flatter, it lies sideways. */
export const HANGS = 0.2;
/** Where a leg of the sling's longest length ends, hung from this masterlink: as far down as the drawing area lets it. */
export const hangLevel = (node: GNode) => Math.min(node.y + HANG, CANVAS.height - END_MARGIN);
/**
 * As far down as a hanging leg made longer than the rest is drawn before the sling has to be redrawn smaller: into the
 * empty paper under the sling, short of the edge so its fitting's label still fits under it.
 */
const LOWEST = CANVAS.height - 80;
/** The shortest a leg can be, its parts all but touching. One drawn to scale keeps SHORT_ROPE instead (`legReach`). */
export const leastLength = (l: Leg) => endReach(l.endA) + endReach(l.endB) + (l.clutch ? CLUTCH_LEN : 0) + PARTS_GAP;

/**
 * How a leg is drawn to scale: its fixed end, the way along its line to the end that moves (`which`), how long it is
 * drawn now, how long at the sling's longest length (`full`) and the least it is drawn (`least`, with SHORT_ROPE showing
 * if there is room). A hanging leg has room for that straight down, so short legs are level, and stay so when swung.
 * `room` is how many times the sling's longest length it can grow to on the drawing while the other legs stay as they
 * are, and `most` how long it is drawn then.
 * `hang` is how far below its fixed end a leg on a masterlink ends at the sling's longest length; null for any other leg.
 * Null for a leg hung between two masterlinks, or one with no length drawn. A free leg moves the end `held`.
 */
export type LegReach = { hang: number | null; which: "a" | "b"; fixed: { x: number; y: number }; ux: number; uy: number; drawn: number; full: number; least: number; room: number; most: number };
export function legReach(g: Graph, l: Leg, held: "a" | "b" = "b"): LegReach | null {
  const nodeA = "node" in l.a ? l.a.node : null, nodeB = "node" in l.b ? l.b.node : null;
  if (nodeA && nodeB) return null;
  const which = nodeA ? "b" : nodeB ? "a" : held;
  const fixed = anchorPoint(g, which === "a" ? l.b : l.a), free = anchorPoint(g, which === "a" ? l.a : l.b);
  const drawn = Math.hypot(free.x - fixed.x, free.y - fixed.y);
  if (drawn < 1) return null;
  const ux = (free.x - fixed.x) / drawn, uy = (free.y - fixed.y) / drawn;
  const node = g.nodes.find((n) => n.id === (nodeA ?? nodeB));
  const span = node && uy > HANGS ? (node.y + HANG - fixed.y) / uy : FREE_SPAN;
  const depth = node && uy > HANGS ? hangLevel(node) - fixed.y : 0;
  const parts = leastLength(l), short = parts - PARTS_GAP + SHORT_ROPE;
  const hang = depth > parts / 2 ? depth : null, full = Math.max(parts, Math.min(span, reachToEdge(fixed, ux, uy)));
  const room = hang ? Math.max(1, (LOWEST - fixed.y) / hang) : 1;
  const most = Math.max(full, Math.min(span * room, reachToEdge(fixed, ux, uy)));
  return { hang, which, fixed, ux, uy, drawn, full, room, most, least: hang ? Math.max(parts, Math.min(hang, short) / uy) : Math.min(full, short) };
}

/** The scale a drawing is at, read off its longest leg with a length: the share of a leg's full reach per metre. */
export function scaleOf(g: Graph): number | null {
  let best: { length: number; s: number } | null = null;
  for (const l of g.legs) {
    const r = l.length > 0 ? legReach(g, l) : null;
    // a hanging leg is read by how far down it ends, so swinging it out to the side doesn't change the scale
    if (r && (!best || l.length > best.length)) best = { length: l.length, s: (r.hang ? (r.drawn * r.uy) / r.hang : r.drawn / r.full) / l.length };
  }
  return best?.s ?? null;
}

/** How long a leg is drawn, as legs are compared: how far down a hanging one ends, or along its line. */
const extent = (r: LegReach) => (r.hang ? r.drawn * r.uy : r.drawn);
/** The least a leg is drawn, and how long at scale `s`, as `extent` has it. */
const leastExtent = (r: LegReach) => (r.hang ? r.least * r.uy : r.least);
const scaledExtent = (r: LegReach, length: number, s: number) => (r.hang ? r.hang * Math.min(r.room, length * s) : Math.min(r.full, r.full * length * s));
/** The most a leg is drawn. */
const mostExtent = (r: LegReach) => (r.hang ? r.hang * r.room : r.full);
/** Whether a leg is drawn at its least, with only SHORT_ROPE showing. One saved before that, drawn shorter still, isn't. */
export function drawnShort(g: Graph, l: Leg): boolean {
  const r = l.length > 0 ? legReach(g, l) : null;
  return !!r && Math.abs(extent(r) - leastExtent(r)) <= 1;
}

/** A leg redrawn `to` long: its free end moved along its own line, its fixed end staying put. */
function legTo(l: Leg, r: LegReach, to: number): Leg {
  let x: number, y: number;
  if (r.hang) {
    // ends as far down as its length says, so legs of one length are level; at the side of the drawing area it goes straight down
    const now = r.fixed.x + r.ux * r.drawn, right = CANVAS.width - END_MARGIN;
    x = Math.min(Math.max(right, now, r.fixed.x), Math.max(Math.min(END_MARGIN, now, r.fixed.x), r.fixed.x + (r.ux / r.uy) * to));
    y = r.fixed.y + to;
  } else {
    x = r.fixed.x + r.ux * to;
    y = r.fixed.y + r.uy * to;
  }
  const at = { x: Math.round(x), y: Math.round(y) };
  return r.which === "a" ? { ...l, a: at } : { ...l, b: at };
}

/**
 * Legs redrawn at scale `s`: those `changed`, or every leg with a length. A leg too short for its parts is drawn longer
 * than to scale, so to keep a shorter leg from being drawn longer than a longer one (#100), a leg is at least as long
 * as any shorter one has to be, and no longer than a longer one that stays put. Where its parts need more than that,
 * the longer one is lengthened to match. Compared are legs hanging from one masterlink, or those that hang from none.
 */
export function drawToScale(g: Graph, s: number, held: "a" | "b" = "b", changed?: Leg[]): Graph {
  const legs = g.legs.flatMap((l) => {
    const r = l.length > 0 ? legReach(g, l, held) : null;
    return r ? [{ l, r, on: r.hang ? hungOn(l) : "", moves: !changed || changed.includes(l), to: extent(r) }] : [];
  });
  for (const x of legs) if (x.moves) {
    const beside = legs.filter((o) => o.on === x.on);
    const least = Math.max(leastExtent(x.r), ...beside.filter((o) => o.l.length <= x.l.length).map((o) => leastExtent(o.r)));
    const most = Math.min(Infinity, ...beside.filter((o) => !o.moves && o.l.length > x.l.length).map((o) => o.to));
    x.to = Math.min(mostExtent(x.r), Math.max(least, Math.min(most, scaledExtent(x.r, x.l.length, s))));
  }
  for (const o of legs) if (!o.moves) {
    const to = Math.max(o.to, ...legs.filter((x) => x.moves && x.on === o.on && x.l.length < o.l.length).map((x) => x.to));
    // a unit is rounding
    if (to > o.to + 1) { o.moves = true; o.to = Math.min(mostExtent(o.r), to); }
  }
  const drawn = new Map(legs.filter((x) => x.moves).map((x) => [x.l, legTo(x.l, x.r, x.to)]));
  return { ...g, legs: g.legs.map((l) => drawn.get(l) ?? l) };
}

/** The masterlinks a leg hangs from. */
const hungOn = (l: Leg) => [l.a, l.b].map((a) => ("node" in a ? a.node : "")).join("|");

/**
 * The sling redrawn to scale after lengths changed, or a leg was hung on a masterlink (`before` is how it was). Only
 * those legs are redrawn, at the scale the sling was at: no other leg moves (#100). There are three exceptions. A leg
 * that would run off the drawing, having used the room under the sling, rescales the whole sling to fit; when every leg changed, so there is no other leg to
 * keep still, a sling whose longest would fill less than half its space fills it again; and a longer leg is lengthened
 * where a short one's parts need more than it has (`drawToScale`). A free leg moves its end `held`.
 */
export function toScale(before: Graph, after: Graph, held: "a" | "b" = "b"): Graph {
  const legs = after.legs.filter((l) => l.length > 0 && legReach(after, l));
  if (!legs.length) return after;
  const changed = legs.filter((l) => {
    const was = before.legs.find((x) => x.id === l.id);
    return !was || was.length !== l.length || hungOn(was) !== hungOn(l);
  });
  if (!changed.length) return after;
  const longest = Math.max(...legs.map((l) => l.length));
  const s = scaleOf(before);
  // with other legs to keep still, a leg grows into the room under the sling first
  const some = changed.length < legs.length, room = (l: Leg) => (some ? legReach(after, l, held)!.room : 1);
  const fits = s && changed.every((l) => s * l.length <= room(l) + 0.001) && (some || s * longest >= 0.5);
  if (!fits) return drawToScale(after, (s ? room(legs.find((l) => l.length === longest)!) : 1) / longest, held);
  return drawToScale(after, s, held, changed);
}

/** Lay a Guided spec out as a drawing, its legs to scale within the sling (#70). */
export function layout(s: Spec): Graph {
  const n = s.legs;
  const legs: Leg[] = [];
  const lengthOf = (i: number) => s.lengths[i] ?? 0;
  const bottomOf = (i: number) => s.bottoms[i] ?? s.bottoms[0]!;
  // a shortening clutch is only ever on chain
  const clutchOf = (i: number) => {
    const c = s.rope.material === "chain" ? s.clutches?.[i] : null;
    return c ? { clutch: c } : {};
  };
  // laid out at full length, then drawn to the sling's scale: the longest leg stays where it is
  const scaled = (g: Graph) => { const longest = Math.max(0, ...g.legs.map((l) => l.length)); return longest ? drawToScale(g, 1 / longest) : g; };
  if (n === 1 && s.head === "none") {
    legs.push({ id: "l1", a: { x: 70, y: 150 }, b: { x: 530, y: 150 }, endA: s.top, endB: bottomOf(0), rope: s.rope, length: lengthOf(0), ...clutchOf(0) });
    return scaled({ nodes: [], legs });
  }
  const head: GNode = {
    id: "n1", kind: s.head === "none" ? "masterlink" : s.head, size: s.headSize, code: s.headCode, x: 300, y: 70, ...(s.headNotStock ? { notStock: true } : {}),
  };
  const spread = n >= 4 ? 130 : n === 3 ? 160 : 190;
  for (let i = 0; i < n; i++) {
    legs.push({
      id: `l${i + 1}`, a: { node: head.id, slot: i }, b: { x: 300 + (i - (n - 1) / 2) * spread, y: 70 + HANG },
      endA: s.top, endB: bottomOf(i), rope: s.rope, length: lengthOf(i), ...clutchOf(i),
    });
  }
  return scaled({ nodes: [head], legs });
}

/**
 * A Guided sling laid out again after an answer. Its legs stay as they were drawn unless a length, the number of legs,
 * the masterlink or how much room a leg's parts take has changed, so an old FW keeps its drawing (#100, ADR 0003).
 */
export function layoutAgain(was: Graph | undefined, s: Spec): Graph {
  const g = layout(s);
  const drawnFrom = (x: Graph) => JSON.stringify([x.nodes.map((n) => n.kind), x.legs.map((l) => [l.id, l.length, leastLength(l), hungOn(l)])]);
  if (!was || drawnFrom(was) !== drawnFrom(g)) return g;
  return {
    nodes: g.nodes.map((n, i) => ({ ...n, x: was.nodes[i]!.x, y: was.nodes[i]!.y })),
    legs: g.legs.map((l, i) => ({ ...l, a: was.legs[i]!.a, b: was.legs[i]!.b })),
  };
}

/** The grade every new chain leg gets: C&C only builds with alloy chain, so nobody picks one (CONTEXT.md, #46). */
export const ALLOY = "Alloy";
/** A chain's grade in running text: "alloy" for alloy chain, else the grade an older FW was saved with ("G80"). */
export const gradeText = (grade: string) => (grade === ALLOY ? "alloy" : grade);

/** Whether a size was picked: it is 0 until then. */
const hasSize = (r: RopeSpec) => r.size > 0;
/** "Wire rope" or "Chain", then `size`, then what it is made of. */
const ropeText = (r: RopeSpec, size: string) => {
  const extra = (r.material === "chain" ? [gradeText(r.grade)] : [r.construction, r.finish]).filter(Boolean).join(" ");
  return `${r.material === "chain" ? "Chain" : "Wire rope"}${size}${extra ? ` (${extra})` : ""}`;
};
/** In plain words for the materials list: "Wire rope, 16mm thick (6x36 IWRC galv)", "Chain, 16mm thick (alloy)". */
const ropeName = (r: RopeSpec) => ropeText(r, `, ${hasSize(r) ? `${r.size}mm thick` : "no size"}`);
/** A rope or chain without its size: "Wire rope (6x36 IWRC galv)", "Chain (alloy)". */
const ropeKind = (r: RopeSpec) => ropeText(r, "");
/** A part on the materials list: "Shackle 4.75T Bow Sp", "Masterlink assembly 38mm". */
const listItem = (label: string, size: string, code: string) => [label, size ? sized(size) : "(no size)", code].filter(Boolean).join(" ");
/** A part in the description line: "4.75T shackle Bow Sp", "38mm masterlink assembly". */
const partText = (label: string, size: string, code: string) => [size ? sized(size) : "", label.toLowerCase(), code].filter(Boolean).join(" ");
/** "16" → "16mm"; "4.75T" stays as typed. */
export const sized = (size: string) => (/^\d+(\.\d+)?$/.test(size.trim()) ? `${size.trim()}mm` : size.trim());
/** A length as entered, never rounded (10.75 stays 10.75), without floating-point noise in totals (0.1 + 0.2 is 0.3). */
const exact = (m: number) => Number(m.toPrecision(12));
const metres = (m: number) => `${exact(m)} m`;

/** How many slings a quantity asks for: 2 for "2 sets", null when it doesn't say (the materials then count one). */
export const slingCount = (qtyText: string): number | null => {
  const n = parseInt(qtyText, 10);
  return n > 0 ? n : null;
};

/** Materials for one sling, multiplied by its quantity, as the screen shows them. */
export const materials = (g: Graph, qtyText: string): MaterialLine[] =>
  materialItems(g, qtyText).map(({ item, qty, note, notStock }) => ({ item, qty, ...(note ? { note } : {}), ...(notStock ? { notStock } : {}) }));

/** Materials for one sling, multiplied by its quantity. Ferrules and thimbles are added for every eye. */
export function materialItems(g: Graph, qtyText: string): MaterialItem[] {
  const qty = slingCount(qtyText) ?? 1;
  const lines: MaterialItem[] = [];
  /** The parts, counted by how the screen names them. */
  const count = new Map<string, { n: number; name: string; size: string; noType?: boolean }>();
  const notStock = new Set<string>();
  const add = (k: string, part: { name: string; size: string; noType?: boolean }, flagged = false, n = 1) => {
    count.set(k, { ...part, n: (count.get(k)?.n ?? 0) + n });
    if (flagged) notStock.add(k);
  };
  /** A part with its own size, and a code or type written after it. */
  const addPart = (label: string, size: string, code: string, flagged: boolean, n = 1, noType = false) =>
    add(listItem(label, size, code), { name: [label, code].filter(Boolean).join(" "), size: size ? sized(size) : "", ...(noType ? { noType } : {}) }, flagged, n);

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
    // what the length measures (CONTEXT.md "Finished length"); a rope name is all wire rope or all chain
    const rope = g.legs.find((l) => ropeName(l.rope) === name)!.rope;
    const measured = rope.material === "chain" ? "chain only, without fittings" : "measured end to end";
    lines.push({
      item: name, qty: `${metres(total)} total`, note: [`${desc}${times}`, measured, ...eyeNote].join(", "), ...(notStock.has(name) ? { notStock: true } : {}),
      name: ropeKind(rope), size: hasSize(rope) ? `${rope.size}mm` : "", amount: exact(total), unit: "m", ...(lens.some((m) => !(m > 0)) ? { noLength: true } : {}),
    });
  }
  for (const n of g.nodes) addPart(NODE_LABEL[n.kind], n.size, n.code, !!n.notStock);
  for (const l of g.legs) {
    // a part that goes by the rope's size: "Stopper 16mm", or "Stopper (no size)" until the rope has one
    const d = l.rope.size;
    const bySize = (sizedName: string, name: string, { listed = name, size = `${d}mm` } = {}) =>
      add(hasSize(l.rope) ? sizedName : `${name} (no size)`, { name: listed, size: hasSize(l.rope) ? size : "" });
    // sockets have numbers of their own, so a bare "16mm" could be read as the socket's
    const forRope = { size: `for ${d}mm rope` };
    for (const e of [l.endA, l.endB]) {
      // the clutch sits below the top fitting, so it is listed between the leg's two ends
      if (e === l.endB && l.clutch && l.rope.material === "chain") addPart(CLUTCH_LABEL, l.clutch.size, "", !!l.clutch.notStock);
      if (e.term === "thimble-eye" || e.term === "clipped-eye") bySize(`Thimble ${d}mm (JIS)`, "Thimble", { listed: "Thimble (JIS)" });
      else if (e.term === "solid-thimble") bySize(`Solid thimble for ${d}mm rope`, "Solid thimble", forRope);
      else if (e.term === "closed-socket" || e.term === "open-socket") bySize(`${TERM_LABEL[e.term]} for ${d}mm rope`, TERM_LABEL[e.term], forRope);
      else if (e.term === "stopper") bySize(`Stopper ${d}mm`, "Stopper");
      if (l.rope.material === "wire" && EYES.includes(e.term)) bySize(`Ferrule ${d}mm aluminium`, "Ferrule aluminium");
      if (e.term === "clipped-eye" && e.clips) {
        const c = e.clips;
        addPart(variantTitle("clip", c.type.trim() || "?"), c.size, "", !!c.notStock || !!c.typeNotStock, c.count, !c.type.trim());
      }
      if (e.fitting !== "none") addPart(fittingName(e), e.fittingSize, e.fittingCode, !!e.notStock || !!e.variant?.notStock, 1, !!e.variant && !e.variant.name.trim());
    }
  }
  for (const [k, { n, ...part }] of count) lines.push({ item: k, qty: String(n * qty), ...(notStock.has(k) ? { notStock: true } : {}), ...part, amount: n * qty, unit: "pcs" });
  return lines;
}

/**
 * A one-click change to some legs: to an end ("a" top, "b" bottom) and what to set on it (and a clipped eye's clip
 * count, which then follows the rope size again), or to their shortening clutches.
 */
export type Fix =
  | { label: string; legs: string[]; which: "a" | "b"; set: Partial<End>; clipCount?: number }
  | { label: string; legs: string[]; which: "clutch"; set: Partial<Clutch> };
/**
 * A rule note: Check (warn), Suggestion or Note (info). Notes never block saving or printing, and never print.
 * `about` says which part of the sling it concerns, so the screen can show it beside that Guided question: "top" and
 * "size" is the rope or chain's own, "bottom" are the fittings at each end, "topEnd" and "bottomEnd" the wire rope ends themselves (a clipped eye's clips).
 */
export type Advice = {
  level: "warn" | "suggest" | "info";
  text: string;
  about: "size" | "head" | "top" | "bottom" | "topEnd" | "bottomEnd" | "clutch" | "length" | "quantity" | "terminations";
  fix?: Fix;
  /** A detail left blank, as opposed to one that looks wrong: the FW prints without it. */
  missing?: true;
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

/** The details left blank on a drawing: sizes, types, lengths and the quantity. The FW prints without them. */
export const missingDetails = (g: Graph, qtyText: string): Advice[] => advice(g, qtyText).filter((a) => a.missing);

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

  // first, as the parts sized to the rope or chain take its size once it is picked
  for (const m of ["wire", "chain"] as const) {
    const idx = g.legs.flatMap((l, i) => (l.rope.material === m && !hasSize(l.rope) ? [i] : []));
    if (idx.length) warn.push({ level: "warn", about: "size", text: forLegs(whichLegs(idx, total), `the ${m === "chain" ? "chain" : "wire rope"} has no size.`), missing: true });
  }
  for (const n of g.nodes) {
    if (!n.size.trim()) warn.push({ level: "warn", about: "head", text: `The ${NODE_LABEL[n.kind].toLowerCase()} has no size.`, missing: true });
    // the usual link from maker tables, while the size is blank (#63); legs of different ropes get none
    // a single masterlink on 3 or 4 legs gets no size and no comment: C&C do that on purpose (Ho Lee, #7)
    const on = g.legs.filter((l) => "node" in l.a && l.a.node === n.id);
    const rope = on[0]?.rope;
    if (!n.size.trim() && rope && on.every((l) => l.rope.material === rope.material && l.rope.size === rope.size && l.rope.construction === rope.construction)) {
      const link = suggestLink(n.kind, on.length, rope);
      if (link) suggest.push({ level: "suggest", about: "head", text: linkText(link) });
    }
  }
  // A clipped eye isn't a standard lifting sling termination (EN 13414-1, EN 13411-5, LEEA; see
  // docs/research/clips-and-masterlinks.md, section 1.0): one Check per sling, beside the first end that has one.
  const clippedTop = g.legs.some((l) => l.rope.material === "wire" && l.endA.term === "clipped-eye");
  g.legs.forEach((l, i) => {
    if (l.rope.material !== "wire" || (l.endA.term !== "clipped-eye" && l.endB.term !== "clipped-eye")) return;
    onLeg("clipped-eye", i, (who) => ({
      level: "warn", about: clippedTop ? "topEnd" : "bottomEnd",
      text: `${who ? `${who} ${who.startsWith("Legs") ? "have" : "has"} a clipped eye` : "Clipped eye"}: not a standard lifting sling termination (EN 13414-1 covers ferrule-secured and spliced eyes only). Use only with the technical manager's OK for this job.`,
    }));
  });
  for (const which of ["a", "b"] as const) {
    g.legs.forEach((l, i) => {
      const e = which === "a" ? l.endA : l.endB;
      if (e.term === "clipped-eye" && e.clips) {
        const at = which === "a" ? "topEnd" : "bottomEnd";
        for (const [field, missing] of [["type", !e.clips.type.trim()], ["size", !e.clips.size.trim()]] as const) {
          if (missing) onLeg(`noclip${field}:${which}`, i, (who) => ({ level: "warn", about: at, text: forLegs(who, `the clipped eye's clips have no ${field}.`), missing: true }));
        }
        const row = l.rope.material === "wire" ? clipRow(l.rope.size) : undefined;
        if (row && e.clips.count < row.clips) {
          const d = l.rope.size;
          onLeg(`fewclips:${which}:${d}`, i, (who, legIds) => ({
            level: "warn", about: at, text: forLegs(who, `a ${d}mm clipped eye needs at least ${row.clips} clips (${row.source}).`),
            fix: { label: `Make it ${row.clips} clips`, legs: legIds, which, set: {}, clipCount: row.clips },
          }));
        }
      }
      if (e.fitting === "none") return;
      const part = FITTING_LABEL[e.fitting].toLowerCase();
      const where = which === "a" ? "top" : "bottom";
      const size = e.fittingSize.trim();
      const d = l.rope.size;
      // a shackle or hook with no type yet: picked beside the question; nothing to fix in one click
      if (e.variant && !e.variant.name.trim()) {
        onLeg(`notype:${which}:${e.fitting}`, i, (who) => ({ level: "warn", about: where, text: forLegs(who, `the ${part} has no type.`), missing: true }));
      }
      if (!size) {
        onLeg(`nosize:${which}:${e.fitting}`, i, (who) => ({ level: "warn", about: where, text: forLegs(who, `the ${part} has no size.`), missing: true }));
      } else if (l.rope.material === "chain" && hasSize(l.rope) && sizedInMm(e) && /^\d+(\.\d+)?$/.test(size) && Number(size) !== d) {
        // Only chain fittings sized in mm are compared with the chain: shackles and hoist hooks are rated in tonnes.
        onLeg(`size:${which}:${e.fitting}:${size}:${d}`, i, (who, legIds) => ({
          level: "warn", about: where, text: forLegs(who, `the ${part} is ${sized(size)} but the chain is ${d}mm.`),
          fix: { label: `Make it ${d}mm`, legs: legIds, which, set: { fittingSize: String(d) } },
        }));
      }
    });
  }
  g.legs.forEach((l, i) => {
    const c = l.clutch;
    if (!c || l.rope.material !== "chain") return;
    const size = c.size.trim();
    const d = l.rope.size;
    if (!size) onLeg("clutch:nosize", i, (who) => ({ level: "warn", about: "clutch", text: forLegs(who, "the shortening clutch has no size."), missing: true }));
    else if (hasSize(l.rope) && /^\d+(\.\d+)?$/.test(size) && Number(size) !== d) {
      onLeg(`clutch:size:${size}:${d}`, i, (who, legIds) => ({
        level: "warn", about: "clutch", text: forLegs(who, `the shortening clutch is ${sized(size)} but the chain is ${d}mm.`),
        fix: { label: `Make it ${d}mm`, legs: legIds, which: "clutch", set: { size: String(d) } },
      }));
    }
  });
  g.legs.forEach((l, i) => {
    if (!l.length) onLeg("nolength", i, (who) => ({
      level: "warn", about: "length", text: who ? `${who} ${who.startsWith("Legs") ? "have" : "has"} no length.` : "The leg has no length.", missing: true,
    }));
  });
  g.legs.forEach((l, i) => {
    const a = l.a;
    if (l.rope.material !== "chain" || !("node" in a) || l.endA.fitting !== "none") return;
    const node = g.nodes.find((n) => n.id === a.node);
    const d = hasSize(l.rope) ? String(l.rope.size) : "";
    const lock = `${d && `${d}mm `}hammerlock`;
    onLeg(`join:${a.node}:${d}`, i, (_who, legIds) => ({
      level: "suggest", about: "top",
      text: `Join the chain to the ${NODE_LABEL[node?.kind ?? "masterlink"].toLowerCase()} with a ${lock}.`,
      fix: { label: `Add ${lock}`, legs: legIds, which: "a", set: { fitting: "hammerlock", fittingSize: d } },
    }));
  });
  for (const grp of groups.values()) {
    const a = grp.make(whichLegs(grp.idx, total), grp.idx.map((i) => g.legs[i]!.id));
    (a.level === "warn" ? warn : suggest).push(a);
  }
  if (!qtyText.trim()) warn.push({ level: "warn", about: "quantity", text: "Enter the quantity.", missing: true });

  const qty = Math.max(1, parseInt(qtyText, 10) || 1);
  const eyes = qty * g.legs.reduce((c, l) => c + ferrulesOn(l), 0);
  if (eyes) info.push({ level: "info", about: "terminations", text: `${eyes} ferrule${eyes > 1 ? "s" : ""} added for the eyes (not drawn).` });
  // How much rope a clipped eye turns back, per rope size and clip count; more clips than the table turn back more,
  // in proportion (Crosby).
  const turnBacks = new Set<string>();
  for (const l of g.legs) {
    const row = l.rope.material === "wire" ? clipRow(l.rope.size) : undefined;
    for (const e of [l.endA, l.endB]) {
      if (!row || e.term !== "clipped-eye" || !e.clips) continue;
      const n = Math.max(e.clips.count, row.clips);
      const mm = n === row.clips ? row.turnBack : Math.round((row.turnBack * n) / row.clips / 10) * 10;
      turnBacks.add(`${l.rope.size}mm clipped eye: turn back about ${mm}mm of rope for ${n} clips (${row.source}).`);
    }
  }
  for (const text of turnBacks) info.push({ level: "info", about: "terminations", text });
  return [...warn, ...suggest, ...info];
}

/** An end after a Fix: what it sets, and a clip count that follows the rope again. */
function withFix(e: End, set: Partial<End>, clipCount?: number): End {
  const next = { ...e, ...set };
  if (clipCount === undefined || !next.clips) return next;
  const { countSet: _, ...clips } = next.clips;
  return { ...next, clips: { ...clips, count: clipCount } };
}
const withClutchFix = (c: Clutch | null | undefined, set: Partial<Clutch>): Clutch | null | undefined => (c ? { ...c, ...set } : c);

/** Apply a note's Fix to a drawing. */
export function fixGraph(g: Graph, fix: Fix): Graph {
  return {
    ...g,
    legs: g.legs.map((l) => {
      if (!fix.legs.includes(l.id)) return l;
      if (fix.which === "clutch") return l.clutch ? { ...l, clutch: { ...l.clutch, ...fix.set } } : l;
      return fix.which === "a" ? { ...l, endA: withFix(l.endA, fix.set, fix.clipCount) } : { ...l, endB: withFix(l.endB, fix.set, fix.clipCount) };
    }),
  };
}

/** Apply a note's Fix to Guided answers. Legs laid out from a spec are "l1", "l2"…; the top end is shared by every leg. */
export function fixSpec(s: Spec, fix: Fix): Spec {
  const idx = new Set(fix.legs.map((id) => Number(id.slice(1)) - 1));
  if (fix.which === "clutch") return { ...s, clutches: s.clutches?.map((c, i) => (idx.has(i) ? withClutchFix(c, fix.set) ?? null : c)) };
  if (fix.which === "a") return { ...s, top: withFix(s.top, fix.set, fix.clipCount) };
  return { ...s, bottoms: s.bottoms.map((b, i) => (idx.has(i) ? withFix(b, fix.set, fix.clipCount) : b)) };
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

/** A fresh Guided spec: one wire rope leg with thimble eyes, nothing else decided. The size is 0 until it is picked
 *  (drawn as "?"), so no size shows as if someone chose it; construction and finish start as the usual ones. */
export function newSpec(): Spec {
  return {
    legs: 1, rope: wire(0, "6x24 FC"), head: "none", headSize: "", headCode: "",
    top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [0], qty: "", unit: "lengths",
  };
}

/** "2 lengths", "1 length", "4 sets", "1 set". */
export const qtyText = (qty: string, unit: Spec["unit"]) => (qty.trim() ? `${qty.trim()} ${qty.trim() === "1" ? unit.replace(/s$/, "") : unit}` : "");
/** "sets" or "lengths" as a word in a quantity someone typed ("2sets" too, but not "settled"). */
const UNIT_WORD = /(?<![a-z])(set|length)s?(?![a-z])/i;
/** A quantity counted in another unit: "5 sets" in lengths is "5 lengths". Anything else typed with it stays, and so does text with no number ("as needed"). */
export const quantityIn = (quantity: string, unit: Spec["unit"]): string =>
  /^\s*\d+\s*$/.test(quantity) ? qtyText(quantity, unit)
    : quantity.replace(UNIT_WORD, /^\s*1(?![.\d])/.test(quantity) ? unit.replace(/s$/, "") : unit);
/**
 * Guided answers with the sling's quantity as it is written now. The text is the real one: Custom changes it alone, so the
 * copy in the answers can be out of date, also on FWs saved before (#133).
 */
export function withQuantity(s: Spec, quantity: string): Spec {
  if (quantity === qtyText(s.qty, s.unit)) return s;
  const n = parseInt(quantity, 10);
  const word = UNIT_WORD.exec(quantity)?.[1]?.toLowerCase();
  return { ...s, qty: Number.isNaN(n) ? "" : String(n), unit: word === "set" ? "sets" : word === "length" ? "lengths" : s.unit };
}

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
    ...(s.clutches ? { clutches: fill(s.clutches) } : {}),
  };
}

/** The questions about a leg's bottom that can differ per leg: its rope end, its fitting, its shortening clutch. */
export type EndQuestion = "term" | "fitting" | "clutch";
/** Whether a question is asked leg by leg. */
export const isPerLeg = (s: Spec, q: EndQuestion) => s.legs > 1 && !!s.bottomsPerLeg && !s.sameEnds?.includes(q);
/**
 * Answer "Same for every leg" or "Different per leg" on one question. Different turns on for the others too, so a sling
 * whose legs differ is asked for leg by leg. Same gives every leg leg 1's answer to this question only: what the legs
 * have for the others is kept, and those are still asked per leg while they differ.
 */
export function withPerLeg(s: Spec, q: EndQuestion, on: boolean): Spec {
  const { sameEnds, ...rest } = s;
  const others = (sameEnds ?? []).filter((x) => x !== q);
  if (on) return { ...rest, bottomsPerLeg: true, ...(s.bottomsPerLeg && others.length ? { sameEnds: others } : {}) };
  const termOf = ({ term, eyeSize, clips }: End) => ({ term, ...(eyeSize ? { eyeSize } : {}), ...(clips ? { clips } : {}) });
  const fittingOf = ({ term: _t, eyeSize: _e, clips: _c, ...fitting }: End) => fitting;
  const first = s.bottoms[0]!;
  const next: Spec = {
    ...rest,
    bottoms: q === "clutch" ? s.bottoms : s.bottoms.map((b) => (q === "term" ? { ...fittingOf(b), ...termOf(first) } : { ...fittingOf(first), ...termOf(b) })),
    ...(q === "clutch" && s.clutches ? { clutches: s.clutches.map(() => s.clutches![0] ?? null) } : {}),
  };
  const match = (xs: unknown[]) => xs.every((x) => JSON.stringify(x) === JSON.stringify(xs[0]));
  const allSame = match(next.bottoms.map(termOf)) && match(next.bottoms.map(fittingOf)) && match(next.clutches ?? []);
  return allSame ? { ...next, bottomsPerLeg: false } : { ...next, sameEnds: [...others, q] };
}

/** Answer "Wire rope or chain?": wire starts with thimble eyes; chain with a hammerlock of the chain size at the top and clevis hooks below. */
export function withMaterial(s: Spec, m: Material): Spec {
  if (m === s.rope.material) return s;
  const { clutches: _, sameEnds: _same, ...rest } = s;
  s = rest;
  // a shortening clutch is chain only, and chain starts without one
  if (m === "wire") return { ...s, rope: newSpec().rope, top: end("thimble-eye"), bottoms: s.bottoms.map(() => end("thimble-eye")) };
  // no chain size yet, so the fittings have none either: they take the chain's size when it is picked
  const d = "";
  // a hook below, its type not picked: nothing is preselected (#54)
  return { ...s, rope: { ...CHAIN_START, size: 0 }, top: end("none", "hammerlock", d), bottoms: s.bottoms.map(() => ({ ...end("none", "hook", d), variant: { name: "" } })) };
}

/**
 * Change the rope or chain size. On wire rope, clipped eyes' clips follow it. On chain, fittings that were at the old chain size (or had none) follow it; given the
 * part lists, a fitting that follows is flagged not stock again by its new size.
 */
export function withRopeSize(s: Spec, size: number, lists?: FittingLists): Spec {
  if (s.rope.material !== "chain") return withRope(s, { ...s.rope, size }, lists);
  const follow = (e: End): End => {
    // a fitting rated in tonnes doesn't go by the chain's size
    if (e.fitting === "none" || e.fitting === "shackle" || e.variant?.unit === "T" || (e.fittingSize !== "" && e.fittingSize !== String(s.rope.size))) return e;
    const moved = { ...e, fittingSize: sizeText(size) };
    return lists ? reflagFitting(moved, lists) : moved;
  };
  const clutches = s.clutches?.map((c) => (c ? clutchFollow(c, s.rope.size, size, lists) : c));
  return { ...s, rope: { ...s.rope, size }, top: follow(s.top), bottoms: s.bottoms.map(follow), ...(clutches ? { clutches } : {}) };
}

/** A missing size is a "?", as on the drawing. */
const ropeShort = (r: RopeSpec) => (r.material === "chain" ? `${r.size || "?"}mm ${gradeText(r.grade)} chain`.replace(/\s+/g, " ") : `${r.size || "?"}mm (${r.construction}) ${r.finish}`.trim());
/**
 * A fitting in the description line. One with a type reads part, type, size, Type code: "shackle Bow SP 4.75T Gunnebo",
 * "safety eye Bk hook 13mm". Others (and an old FW's) read as before: "16mm hammerlock + 3 link", "4.75T shackle Bow Sp".
 */
const fittingText = (e: End) => {
  if (!e.variant) return partText(FITTING_LABEL[e.fitting], e.fittingSize, e.fittingCode);
  const t = [fittingName(e), e.fittingSize ? sized(e.fittingSize) : "", e.fittingCode].filter(Boolean).join(" ");
  return t.charAt(0).toLowerCase() + t.slice(1);
};
/** "thimble eye", "500mm soft eye". */
const termText = (e: End) => `${e.eyeSize ? `${e.eyeSize}mm ` : ""}${TERM_LABEL[e.term].toLowerCase()}`;
const sameTerm = (a: End, b: End) => a.term === b.term && a.eyeSize === b.eyeSize;
const sameEnd = (a: End, b: End) => sameTerm(a, b) && a.fitting === b.fitting && a.fittingSize === b.fittingSize && a.fittingCode === b.fittingCode
  && !!a.variant === !!b.variant && a.variant?.name === b.variant?.name;
/** A fitting size picked from its part list, or typed in (not stock). */
export function withFittingSize(e: End, size: string, notStock: boolean): End {
  const { notStock: _, ...rest } = e;
  return notStock ? { ...rest, fittingSize: size, notStock } : { ...rest, fittingSize: size };
}
/**
 * Which part list a fitting's size comes from when it has no type: a hammerlock's own list, and for an old FW's
 * shackle or hook every size their types come in. Shackles are rated in tonnes; hooks and links go by the chain they fit.
 */
export const fittingList = (f: FittingKind): "hammerlockSizes" | "shackleRatings" | "hookSizes" =>
  f === "hammerlock" ? "hammerlockSizes" : f === "shackle" ? "shackleRatings" : "hookSizes";
/** The fitting part lists as pickers offer them (hidden entries left out), with the shackle and hook types. */
export type FittingLists = Pick<VisibleLists, ReturnType<typeof fittingList> | "variants" | "clutchSizes">;

/** The part type whose Variants a fitting is picked from: shackles and hooks. An old FW's eye hook has none. */
export const variantPartOf = (f: FittingKind): "shackle" | "hook" | null => (f === "shackle" || f === "hook" ? f : null);
/** The drawing a part takes when its type doesn't say: an old FW's eye, clevis or grab hook keeps its own. */
const USUAL_SHAPE: Partial<Record<FittingKind, Shape>> = { shackle: "bow", hook: "eye", "eye-hook": "eye", "clevis-hook": "clevis", "grab-hook": "grab" };
/** How a shackle or hook is drawn: its type's shape, else its part's usual one. Undefined for a hammerlock or link. */
export const fittingShape = (e: Pick<End, "fitting" | "variant">): Shape | undefined => e.variant?.shape ?? USUAL_SHAPE[e.fitting];
/** Whether an end's fitting is drawn as a hook, whose bowl hangs to one side. */
export const isHook = (e: Pick<End, "fitting" | "variant">) => (VARIANT_PARTS.hook.shapes as (Shape | undefined)[]).includes(fittingShape(e));
/** A fitting's name: "Shackle Bow SP", "Safety eye Bk hook", "Shackle ?" before a type is picked; "Hammerlock", or an old FW's "Eye hook". */
export function fittingName(e: Pick<End, "fitting" | "variant">): string {
  const part = variantPartOf(e.fitting);
  return part && e.variant ? variantTitle(part, e.variant.name.trim() || "?") : FITTING_LABEL[e.fitting];
}
/**
 * Whether a fitting's size is in mm, so it can be compared with the chain: a type sized in mm, or (on an old FW, or a
 * hammerlock or link) anything but a shackle. A typed-in or missing type says nothing, so it isn't compared.
 */
const sizedInMm = (e: End) => (e.variant ? e.variant.unit === "mm" : e.fitting !== "shackle");
const findVariant = (lists: FittingLists, part: "shackle" | "hook", name: string): VisibleVariant | undefined =>
  lists.variants.find((v) => v.part === part && v.name.toLowerCase() === name.trim().toLowerCase());

/**
 * The sizes a fitting's size picker offers, and their unit: its type's own sizes; before a type is picked, every size
 * that part's types come in; a hammerlock's or an old FW's fitting, its list. Null when the size is free text (a
 * typed-in type). A type no longer on the lists offers nothing, so any size is not stock.
 */
export function fittingSizes(e: Pick<End, "fitting" | "variant">, lists: FittingLists): { sizes: string[]; unit?: Unit } | null {
  const part = variantPartOf(e.fitting);
  if (!part || !e.variant) return { sizes: lists[fittingList(e.fitting)], unit: PART_LISTS[fittingList(e.fitting)].unit };
  if (e.variant.notStock) return null;
  if (!e.variant.name.trim()) {
    const all = lists.variants.filter((v) => v.part === part);
    // hooks come in mm and tonnes: a plain number reads as mm ("16mm"), and "2T" stays as it is
    const unit = all.every((v) => v.unit === all[0]?.unit) ? all[0]?.unit : "mm";
    return { sizes: [...new Set(all.flatMap((v) => v.sizes))], unit };
  }
  const v = findVariant(lists, part, e.variant.name);
  return { sizes: v?.sizes ?? [], unit: v?.unit ?? e.variant.unit };
}
/**
 * A fitting whose size, kind or type changed without the size being picked (it followed the chain size, or another
 * kind or type was chosen): not stock again by whether its size is on the list it now picks from. A typed-in type's
 * size is free text, so never flagged on its own: the type is.
 */
export function reflagFitting(e: End, lists: FittingLists): End {
  const size = e.fittingSize.trim().toLowerCase().replace(/mm$/, "");
  const opts = e.fitting === "none" ? null : fittingSizes(e, lists);
  const onList = !opts || !size || opts.sizes.some((v) => v.toLowerCase() === size);
  return withFittingSize(e, e.fittingSize, !onList);
}
/** Whether a size can be one in this unit: "16" or "16mm" in mm, "4.75T" in tonnes. An empty size fits any. */
const fitsUnit = (size: string, unit: Unit) => !size.trim() || (unit === "T" ? /t$/i.test(size.trim()) : /^\d+(\.\d+)?(mm)?$/i.test(size.trim()));

/**
 * Another kind of fitting on an end. A shackle or hook starts with no type (nothing is preselected) and no size, but
 * a hook on chain starts at the chain's size; other kinds keep the size, or take the chain's when they had none.
 * Without the part lists nothing is flagged again (Custom's drop, where the size is picked after).
 */
export function withFitting(e: End, f: FittingKind, chainSize?: number, lists?: FittingLists): End {
  if (f === e.fitting) return e;
  const { variant: _, ...rest } = e;
  const typed = variantPartOf(f) !== null;
  const chain = chainSize ? String(chainSize) : "";
  const size = f === "none" ? e.fittingSize : typed ? (f === "hook" ? chain : "") : e.fittingSize || chain;
  const next: End = { ...rest, fitting: f, fittingSize: size, ...(typed ? { variant: { name: "" } } : {}) };
  return lists ? reflagFitting(next, lists) : next;
}

/**
 * Pick a shackle or hook's type: one on the list (it brings its drawing and unit), one typed in (not stock), or none
 * (""). The size is checked against the new type's sizes, and cleared if it is in the other unit ("16" on a tonnes type).
 */
export function withVariant(e: End, name: string, notStock: boolean, lists: FittingLists): End {
  const part = variantPartOf(e.fitting);
  if (!part) return e;
  const v = notStock ? undefined : findVariant(lists, part, name);
  const variant: FittingVariant = v ? { name: v.name, shape: v.shape, unit: v.unit }
    : name.trim() ? { name: name.trim(), shape: USUAL_SHAPE[part], notStock: true } : { name: "" };
  const size = v && !fitsUnit(e.fittingSize, v.unit) ? "" : e.fittingSize;
  return reflagFitting({ ...e, variant, fittingSize: size }, lists);
}
export const CLUTCH_LABEL = "Shortening clutch";
/** A shortening clutch at a size, flagged not stock when that size isn't on the list (or always, given no lists). */
function clutchAt(size: string, lists?: Pick<FittingLists, "clutchSizes">): Clutch {
  return !lists || !size || lists.clutchSizes.includes(size) ? { size } : { size, notStock: true };
}
/** A clutch after the chain size changed: it follows while it was the old chain's size (or had none). */
export function clutchFollow(c: Clutch, from: number, to: number, lists?: Pick<FittingLists, "clutchSizes">): Clutch {
  return !c.size.trim() || c.size.trim() === String(from) ? clutchAt(sizeText(to), lists) : c;
}
/** Which legs: one leg's index, or "all". */
type Which = number | "all";
const onClutches = (s: Spec, which: Which, f: (c: Clutch | null, i: number) => Clutch | null): Spec => {
  const now = s.clutches ?? s.bottoms.map(() => null);
  return { ...s, clutches: Array.from({ length: s.legs }, (_, i) => (which === "all" || which === i ? f(now[i] ?? null, i) : now[i] ?? null)) };
};
/** Put a shortening clutch on a chain leg (or all of them), at the chain's size; or take it off. Wire rope takes none. */
export function withClutch(s: Spec, which: Which, on: boolean, lists?: Pick<FittingLists, "clutchSizes">): Spec {
  if (s.rope.material !== "chain") return s;
  return onClutches(s, which, (c) => (!on ? null : c ?? clutchAt(sizeText(s.rope.size), lists)));
}
/** A clutch's size, picked from the list or typed in (not stock). Legs without one stay without. */
export function withClutchSize(s: Spec, which: Which, size: string, notStock: boolean): Spec {
  return onClutches(s, which, (c) => (c ? (notStock ? { size, notStock } : { size }) : c));
}
/** A leg's clutch, for Custom: put on at the chain's size, or resized. */
export const clutchOnLeg = (l: Leg, lists?: Pick<FittingLists, "clutchSizes">): Leg =>
  l.rope.material !== "chain" || l.clutch ? l : { ...l, clutch: clutchAt(sizeText(l.rope.size), lists) };

/** The clutches in the description: "13mm shortening clutch on each leg", or by leg ("leg 1 13mm shortening clutch"). */
function clutchTexts(s: Spec): string[] {
  const cs = (s.clutches ?? []).slice(0, s.legs);
  const text = (c: Clutch) => partText(CLUTCH_LABEL, c.size, "");
  if (!cs.some(Boolean)) return [];
  if (s.legs === 1) return [text(cs[0]!)];
  if (cs.length === s.legs && cs.every((c) => c && text(c) === text(cs[0]!))) return [`${text(cs[0]!)} on each leg`];
  // neighbouring legs with the same clutch share one phrase
  const groups: { from: number; to: number; t: string }[] = [];
  cs.forEach((c, i) => {
    if (!c) return;
    const last = groups[groups.length - 1];
    if (last && last.to === i - 1 && last.t === text(c)) last.to = i;
    else groups.push({ from: i, to: i, t: text(c) });
  });
  return groups.map((g) => `${g.from === g.to ? `leg ${g.from + 1}` : `legs ${g.from + 1}-${g.to + 1}`} ${g.t}`);
}
const mtr = (m: number) => `${exact(m)} mtr`;
/** How the description wrote a length until Dec 2026, rounded to 10 cm. Only for knowing a line saved back then. */
const roundedMtr = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} mtr`;

/**
 * A Guided sling's lengths after Custom changed its drawing's (dragging or typing a length): Guided leg i is drawn as
 * leg `l{i+1}`. Null when no length changed, or when the drawing no longer has the sling's legs (one added or removed).
 */
export function lengthsFromGraph(s: Spec, g: Graph): Spec | null {
  const drawn = Array.from({ length: s.legs }, (_, i) => g.legs.find((l) => l.id === `l${i + 1}`)?.length);
  if (g.legs.length !== s.legs || drawn.some((m) => m === undefined)) return null;
  const lens = drawn as number[];
  if (lens.every((m, i) => m === (s.lengthsPerLeg ? s.lengths[i] : s.lengths[0]))) return null;
  const perLeg = lens.some((m) => m !== lens[0]);
  return { ...s, lengths: [...lens, ...s.lengths.slice(s.legs)], lengthsPerLeg: perLeg || undefined };
}

/**
 * The printed line once Custom changed a Guided sling's lengths (`from` to `to`). Text Guided wrote is written again.
 * A typed line is kept as typed, except that its one mention of the old length ("6 mtr") becomes the new one, when
 * every leg had one length and still has; a line that says it twice, or not at all, is left for the requestor.
 */
export function lineAfterLengths(text: string, from: Spec, to: Spec): string {
  if (isGuidedLine(text, from)) return description(to);
  const one = (x: Spec) => {
    const lens = x.lengths.slice(0, x.lengthsPerLeg ? x.legs : 1);
    return lens.length && lens.every((m) => m === lens[0]) && lens[0]! > 0 ? lens[0]! : null;
  };
  const was = one(from), now = one(to);
  if (was === null || now === null) return text;
  const old = text.includes(mtr(was)) ? mtr(was) : roundedMtr(was);
  const at = text.indexOf(old);
  // just once, and as a whole number: "16 mtr" isn't "6 mtr"
  if (at < 0 || text.indexOf(old, at + 1) >= 0 || /[\d.]/.test(text[at - 1] ?? "")) return text;
  return text.slice(0, at) + mtr(now) + text.slice(at + old.length);
}

/**
 * Whether a sling's line is still the one Guided wrote from these answers: as written now, with lengths rounded as
 * before, with a missing size as "0mm" as before, or with "Alloy chain" as before 8 Dec 2026. Capitals and spaces
 * around it don't make it the requestor's own.
 */
export const isGuidedLine = (text: string, s: Spec): boolean => {
  const plain = (t: string) => t.trim().toLowerCase();
  return [description(s), describe(s, roundedMtr)].some((line) =>
    plain(line) === plain(text) || (!s.rope.size && plain(line.replace("?mm", "0mm")) === plain(text)));
};

/** The kind of sling a drawing shows, as it heads the drawing on the printed FW: "2-legged chain sling". Custom can mix the two. */
export const slingKind = (g: Graph) => {
  const has = (m: RopeSpec["material"]) => g.legs.some((l) => l.rope.material === m);
  return `${g.legs.length}-legged ${has("wire") && has("chain") ? "wire rope and chain" : has("chain") ? "chain" : "wire rope"} sling`;
};

/** The FW description line from the Guided answers, in the words requestors write on the paper form. */
export const description = (s: Spec): string => describe(s, mtr);

function describe(s: Spec, lengthText: (m: number) => string): string {
  const isWire = s.rope.material === "wire";
  const bottoms = s.bottoms.slice(0, s.legs);
  const out = [`${s.legs > 1 ? `${s.legs}-leg ` : ""}${ropeShort(s.rope)}`];
  if (s.head !== "none") out.push(partText(NODE_LABEL[s.head], s.headSize, s.headCode));
  const bothEnds = isWire && s.top.term !== "none" && bottoms.every((b) => sameTerm(b, s.top));
  if (isWire && s.top.term !== "none") out.push(`${termText(s.top)} ${bothEnds ? "both ends" : "top"}`);
  if (s.top.fitting !== "none") out.push(fittingText(s.top));
  if (!isWire) out.push(...clutchTexts(s));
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
  if (counts.size === 1) out.push(lengthText(lens[0]!));
  else if (counts.size > 1) out.push([...counts].map(([m, c]) => `${c} × ${lengthText(m)}`).join(" + "));
  return out.join(", ");
}

/** "16mm Alloy", "20mm 6x24 FC"; before a size is picked, just the grade or construction. */
const ropeStamp = (r: RopeSpec) => `${r.size ? `${r.size}mm ` : ""}${r.material === "chain" ? r.grade : r.construction}`.trim();

/** What the sling tag stamps for any drawing: from the Guided answers, or read off a drawing changed in Custom. */
export function drawingStamps(d: SlingDrawing, quantity: string): string[] {
  if (d.source === "guided") return tagStamps(d.spec, quantity);
  const legs = d.graph.legs;
  const first = legs[0];
  const out = first ? [ropeStamp(first.rope), `${legs.length} leg${legs.length > 1 ? "s" : ""}`] : [];
  const lens = [...new Set(legs.map((l) => l.length).filter(Boolean))];
  if (lens.length) out.push(lens.map((m) => `${m} m`).join(" / "));
  if (quantity.trim()) out.push(`Qty ${quantity.trim()}`);
  return out;
}

/** What the sling tag stamps: size and construction (or grade), legs, lengths, quantity. */
export function tagStamps(s: Spec, quantity: string): string[] {
  const out = [ropeStamp(s.rope), `${s.legs} leg${s.legs > 1 ? "s" : ""}`];
  const lens = [...new Set(s.lengths.filter(Boolean))];
  if (lens.length) out.push(lens.map((m) => `${m} m`).join(" / "));
  if (quantity.trim()) out.push(`Qty ${quantity.trim()}`);
  return out;
}
