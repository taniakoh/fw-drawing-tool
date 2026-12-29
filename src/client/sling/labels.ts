// The labels on a sling's drawing (#96): one for each part, with an arrow to it. The wire rope's or chain's label
// stands on its length dimension, which is its arrow. Which labels there are, and where each goes; SlingSvg.tsx draws them.
import { CLUTCH_LABEL, CLUTCH_LEN, drawnShort, FIT_LEN, fittingName, gradeText, sized, TERM_LABEL, TERM_LEN, type End, type FittingKind, type GNode, type Graph, type Leg, type TermKind } from "../../shared/sling";
import { CLIPS, DIM, dimTail, eyeBox, eyeDimensions, fittingDrawn, legGeometry, lengthDimensions, lengthLine, nodeBox, outward, RING, sameRope, type LengthDimension, type Pt } from "./geometry";

/** The space a part takes on the drawing: `long` along `u` and `wide` across it, about `c`. `round`: an oval that size. */
export type Area = { c: Pt; u: Pt; long: number; wide: number; round?: boolean };
export type PartLabel = {
  /** The same for the same part from one drawing to the next. */
  id: string;
  part: "node" | "top" | "clutch" | "rope" | "bottom";
  /** The masterlink it names, by id. */
  node?: string;
  lines: string[];
  /** The legs it stands for; none for a masterlink. */
  legs: string[];
  /** Where its arrows can point: each part it names, in the order of `legs`; for a rope, places along its dimension line. */
  parts: Area[];
  /** How many arrows it has: one, to whichever part is easiest to reach, or one to each part; none on a dimension or beside a leg. */
  arrows: number;
  /** A wire rope's or chain's length dimension, which the label stands on. */
  dim?: LengthDimension;
  /** Names the rope's own end (its termination or clips), not a fitting on it. */
  ropeEnd?: boolean;
  /** Only a length, without the rope's size and material. */
  lengthOnly?: boolean;
};

const short: Record<FittingKind, string> = { none: "", hammerlock: "hammerlock", link: "link", hook: "hook", "eye-hook": "eye hook", "clevis-hook": "clevis hook", "grab-hook": "grab hook", shackle: "shackle" };
/** A part's size, or "?" in its unit when none is picked (or an FW was saved with a 0), like a rope's: a gap the workshop can see (#95). */
const sizeOrGap = (size: string, unit = "mm") => (Number(size) === 0 ? `?${unit}` : sized(size));
/**
 * An end's fitting as labelled on the drawing, in two lines. A shackle or hook with a type (#54): the part and type,
 * then size and Type code ("Shackle Bow SP" / "4.75T Gunnebo"). Others, and an old FW's: size and part, then the code
 * ("16mm hammerlock" / "+ 3 link"), as before.
 */
function endLines(e: End): string[] {
  if (e.fitting === "none") return [];
  // shackles are sized in tonnes; a hook with no type, or one typed in, could be in either
  const size = sizeOrGap(e.fittingSize, e.fitting === "shackle" ? "T" : e.variant ? e.variant.unit ?? "" : "mm");
  if (e.variant) return [fittingName(e), [size, e.fittingCode].filter(Boolean).join(" ")];
  const text = `${size} ${short[e.fitting]} ${e.fittingCode}`.trim();
  const m = text.match(/^(.*?(?:hook|shackle|hammerlock|link))\s*(.*)$/);
  return (m ? [m[1]!, m[2]!] : [text]).filter(Boolean);
}

const nodeLines = (n: GNode) => [`${sizeOrGap(n.size)} ${n.kind === "assembly" ? "masterlink assembly" : "masterlink"}`, n.code].filter(Boolean);
/** "10mm × 2.4 mtr" and "alloy chain". A size or length not picked yet shows as "?". */
const ropeLines = (l: Leg) => [
  `${l.rope.size || "?"}mm × ${l.length || "?"} mtr`,
  l.rope.material === "chain" ? `${gradeText(l.rope.grade)} chain` : `${l.rope.construction} ${l.rope.finish}`,
];

/**
 * Where along a length's dimension line an arrow can point: far enough down that the legs have spread
 * apart, and short of the line's own arrowhead.
 */
const ROPE_AT = [0.6, 0.7, 0.8, 0.5, 0.4];

const along = (p: Pt, u: Pt, k: number): Pt => ({ x: p.x + u.x * k, y: p.y + u.y * k });

function fittingArea(g: Graph, l: Leg, which: "a" | "b"): Area {
  const { A, B, ux, uy } = legGeometry(g, l);
  const e = which === "a" ? l.endA : l.endB, long = FIT_LEN[e.fitting];
  // out along the leg, the way the fitting is drawn
  const u = which === "a" ? { x: -ux, y: -uy } : { x: ux, y: uy };
  const [lo, hi] = fittingDrawn(e).across;
  const c = along(along(which === "a" ? A : B, u, -long / 2), { x: -u.y, y: u.x }, (lo + hi) / 2);
  return { c, u, long, wide: hi - lo };
}

/** The part of a fitting its arrow points at, as an oval inside the drawing. */
function fittingAim(g: Graph, l: Leg, which: "a" | "b"): Area {
  const { A, B, ux, uy } = legGeometry(g, l), e = which === "a" ? l.endA : l.endB;
  const u = which === "a" ? { x: -ux, y: -uy } : { x: ux, y: uy };
  const { along: x, across: y } = fittingDrawn(e).aim;
  const start = along(which === "a" ? A : B, u, -FIT_LEN[e.fitting]);
  const c = along(along(start, u, (x[0] + x[1]) / 2), { x: -u.y, y: u.x }, (y[0] + y[1]) / 2);
  return { c, u, long: x[1] - x[0], wide: y[1] - y[0], round: true };
}

/** The rope ends named on the drawing, as their small shapes are easy to mistake. Thimble and soft eyes and plain ends go without, as on C&C's own FWs (#95). */
const NAMED: TermKind[] = ["solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "stopper"];
/** A rope end's own label and where the end is drawn: its name, or for a clipped eye its clips, which only the label counts in full (#95). */
function ropeEndLabel(g: Graph, l: Leg, which: "a" | "b"): { lines: string[]; area: Area } | null {
  const { A, B, ux, uy } = legGeometry(g, l), e = which === "a" ? l.endA : l.endB, c = e.clips;
  const u = which === "a" ? { x: ux, y: uy } : { x: -ux, y: -uy };
  if (NAMED.includes(e.term)) {
    const long = TERM_LEN[e.term];
    return { lines: TERM_LABEL[e.term].toLowerCase().split(/ (?=socket)/), area: { c: along(which === "a" ? A : B, u, FIT_LEN[e.fitting] + long / 2), u, long, wide: 12 } };
  }
  if (e.term !== "clipped-eye" || !c) return null;
  return {
    lines: [`${c.count} clip${c.count === 1 ? "" : "s"} per eye`, `${sizeOrGap(c.size)} ${c.type.trim() || "?"}`],
    area: { c: along(which === "a" ? A : B, u, FIT_LEN[e.fitting] + (CLIPS.first + CLIPS.last) / 2), u, long: CLIPS.first - CLIPS.last + 2 * CLIPS.room, wide: 16 },
  };
}

/** The labels a sling gets, top to bottom. `apart`, in Custom: each leg keeps its own length, as in lengthDimensions. */
export function partLabels(g: Graph, apart = false): PartLabel[] {
  const labels: PartLabel[] = g.nodes.map((n) => ({
    id: `node ${n.id}`, part: "node", node: n.id, lines: nodeLines(n), legs: [], arrows: 1,
    parts: [{ c: { x: n.x, y: n.y }, u: { x: 0, y: 1 }, long: RING[n.kind].h, wide: RING[n.kind].w }],
  }));
  /** One label for every leg whose part here reads the same. */
  const perPart = (part: PartLabel["part"], of: (l: Leg) => { lines: string[]; area: Area } | null, ropeEnd = false) => {
    const same = new Map<string, PartLabel>();
    for (const l of g.legs) {
      const p = of(l);
      if (!p?.lines.length) continue;
      const key = p.lines.join("\n"), has = same.get(key);
      if (has) { has.legs.push(l.id); has.parts.push(p.area); } else same.set(key, { id: `${part}${ropeEnd ? " end" : ""} ${l.id}`, part, ropeEnd, lines: p.lines, legs: [l.id], parts: [p.area], arrows: 1 });
    }
    // a part every leg has is plain from one arrow; one that only some legs have gets an arrow to each
    for (const p of same.values()) labels.push({ ...p, arrows: p.legs.length === g.legs.length ? 1 : p.parts.length });
  };
  const fitting = (l: Leg, which: "a" | "b") => ({ lines: endLines(which === "a" ? l.endA : l.endB), area: fittingAim(g, l, which) });
  perPart("top", (l) => fitting(l, "a"));
  perPart("top", (l) => ropeEndLabel(g, l, "a"), true);
  perPart("clutch", (l) => {
    if (!l.clutch) return null;
    const { bodyA, ux, uy } = legGeometry(g, l), u = { x: ux, y: uy };
    return { lines: [`${sizeOrGap(l.clutch.size)} ${CLUTCH_LABEL.toLowerCase()}`], area: { c: along(bodyA, u, CLUTCH_LEN / 2), u, long: CLUTCH_LEN, wide: 20 } };
  });
  perPart("bottom", (l) => ropeEndLabel(g, l, "b"), true);
  perPart("bottom", (l) => fitting(l, "b"));
  // When every leg has one rope, a sling with inner legs has its size and material once, on an outer leg, and only a length
  // on the others: short enough to go beside an inner leg. So has a Custom leg that matches an earlier one.
  const oneRope = g.legs.every((l) => sameRope(l, g.legs[0]!));
  const dims = lengthDimensions(g, apart), inner = dims.some((d) => d.kind === "inner"), full = dims.find((d) => d.kind === "outer");
  const eyes = eyeDimensions(g), cx = g.nodes[0]?.x ?? 300;
  const written = new Set<string>();
  for (const d of dims) {
    const l = g.legs.find((m) => m.id === d.legs[0])!;
    const lines = ropeLines(l), key = lines.join("\n");
    const lengthOnly = oneRope && d !== full && (inner || written.has(key));
    written.add(key);
    const { ux, uy } = legGeometry(g, l), { a, b } = lengthLine(d, eyes, cx);
    labels.push({
      id: `rope ${l.id}`, part: "rope", lines: lengthOnly ? [`${l.length || "?"} mtr`] : lines, legs: d.legs, dim: d, lengthOnly, arrows: 0,
      parts: ROPE_AT.map((k) => ({ c: between(a, b, k), u: { x: ux, y: uy }, long: 1, wide: 2 })),
    });
  }
  return labels;
}

export type Box = { l: number; r: number; t: number; b: number };
export type PlacedLabel = PartLabel & {
  /** Where the lettering lines up: its left, middle or right, halfway down. */
  at: Pt; anchor: "start" | "middle" | "end"; box: Box;
  /** Its arrows, each from the label to the edge of a part. A rope's label with no arrow gets one if it can't go by its leg. */
  leaders: { from: Pt; tip: Pt }[];
  /** The part it was placed by (an index into `parts`; -1 for a dimension's middle). */
  by: number;
};

/** How far apart a label's lines are, in letter sizes. */
export const LINE = 1.15;
/** An average letter's width in letter sizes, a little over what Poppins and Segoe UI need. */
const LETTER = 0.6;
/** Clear space kept between a label and anything else. */
const CLEAR = 5;

/**
 * Something a label must keep off: a line with room to each side. `line`: a dimension's, which an arrow may cross at a
 * pinch. `end`: a leg's top or bottom, with its eye and fitting, which an arrow to another part keeps clear of. `fitting`: the fitting itself, as wide as it is drawn.
 */
type Solid = { a: Pt; b: Pt; room: number; line?: boolean; leg?: string; end?: "a" | "b"; fitting?: boolean };
type Best = { cost: number; p: PlacedLabel };
const between = (a: Pt, b: Pt, k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** Whether the line from a to b comes into the box, or within `room` of its sides. */
function through(a: Pt, b: Pt, box: Box, room = 1) {
  // asked many thousands of times while a leg is dragged, so it makes no arrays
  let from = 0, to = 1;
  for (let i = 0; i < 2; i++) {
    const p = i ? a.y : a.x, d = (i ? b.y : b.x) - p, lo = (i ? box.t : box.l) - room, hi = (i ? box.b : box.r) + room;
    if (!d) { if (p <= lo || p >= hi) return false; continue; }
    from = Math.max(from, ((d > 0 ? lo : hi) - p) / d); to = Math.min(to, ((d > 0 ? hi : lo) - p) / d);
    if (from >= to) return false;
  }
  return true;
}
const areaSolid = (p: Area): Solid => ({ a: along(p.c, p.u, -p.long / 2), b: along(p.c, p.u, p.long / 2), room: p.wide / 2 });
const touch = (a: Box, b: Box) => a.l < b.r + CLEAR && a.r > b.l - CLEAR && a.t < b.b + CLEAR && a.b > b.t - CLEAR;
const turn = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);

const toLine = (p: Pt, a: Pt, b: Pt) => {
  const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
};
/** How close two lines come. */
const gap = (a: Pt, b: Pt, c: Pt, d: Pt) => (cross(a, b, c, d) ? 0 : Math.min(toLine(a, c, d), toLine(b, c, d), toLine(c, a, b), toLine(d, a, b)));
const middle = (b: Box): Pt => ({ x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 });

const boxOf = (at: Pt, anchor: PlacedLabel["anchor"], w: number, h: number): Box => {
  const l = anchor === "start" ? at.x : anchor === "end" ? at.x - w : at.x - w / 2;
  return { l, r: l + w, t: at.y - h / 2, b: at.y + h / 2 };
};
/** Where an arrow from `from` to the middle of a part meets the part's edge, just short of it. */
function edge(p: Area, from: Pt): Pt {
  const d = Math.hypot(from.x - p.c.x, from.y - p.c.y) || 1, v = { x: (from.x - p.c.x) / d, y: (from.y - p.c.y) / d };
  const x = Math.abs(v.x * p.u.x + v.y * p.u.y) / (p.long / 2), y = Math.abs(v.x * p.u.y - v.y * p.u.x) / (p.wide / 2);
  const k = 1 / (p.round ? Math.hypot(x, y) : Math.max(x, y));
  return along(p.c, v, Math.min(k + 2, d));
}
/** Where an arrow leaves a label: the middle of the nearest side that doesn't take it through the label. */
function leave(b: Box, to: Pt): Pt {
  const x = (b.l + b.r) / 2, y = (b.t + b.b) / 2;
  const far = (p: Pt) => Math.hypot(p.x - to.x, p.y - to.y);
  const sides = [{ x: b.l - 4, y }, { x: b.r + 4, y }, { x, y: b.t - 3 }, { x, y: b.b + 3 }].sort((p, q) => far(p) - far(q));
  return sides.find((p) => !through(p, to, b)) ?? sides[0]!;
}

/** The room to each side of a leg's wire rope or chain. */
const legRoom = (l: Leg) => (l.rope.material === "chain" ? 9 : 6);

/** The ways out from a part a label is tried in, and how far. */
const WAYS = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 12), y: Math.sin((i * Math.PI) / 12) }));
const NEAR = 24, FAR = 260, STEP = 12;
/** What a unit away from where a label last was costs, so labels keep their places from one edit in Custom to the next. */
const MOVE = 2;

const boxSize = (lines: string[], size: number) => ({ w: Math.max(...lines.map((t) => t.length)) * size * LETTER, h: lines.length * size * LINE });
/** A label's arrows from `box`: one to each part it names, or one to part number `by`. */
const arrowsFrom = (label: PartLabel, box: Box, by: number) => (label.arrows > 1 ? label.parts : [label.parts[by]!]).map((q) => { const f = leave(box, q.c); return { from: f, tip: edge(q, f) }; });
/** Which leg a label is a length or rope label of. */
const ropeLeg = (g: Graph, label: PartLabel) => g.legs.find((l) => l.id === label.legs[0]);

/**
 * The labels while a part is held in Custom: none is placed anew, so none hops about. `rest`: as they were when it was
 * taken hold of. A label goes along with the part (or dimension line) it stands by, the rest stay put, and the arrows
 * still reach their parts. A length being changed shows its new number. They are placed properly again on letting go.
 */
export function followLabels(rest: PlacedLabel[], g: Graph, size: number): PlacedLabel[] {
  const now = new Map(partLabels(g, true).map((l) => [l.id, l]));
  return rest.flatMap((r) => {
    const n = now.get(r.id);
    if (!n) return [];
    const place = (p: PartLabel) => (r.by >= 0 && p.parts[r.by] ? p.parts[r.by]!.c : p.dim ? between(p.dim.from, p.dim.to, 0.5) : p.parts[0]!.c);
    const by = (a: Pt, b: Pt) => ({ x: b.x - a.x, y: b.y - a.y });
    let d = by(place(r), place(n));
    // one that names several parts goes along only when they all move together, with their masterlink
    if (r.arrows > 1 && n.parts.some((p, i) => { const e = by(r.parts[i]!.c, p.c); return Math.hypot(e.x - d.x, e.y - d.y) > 0.5; })) d = { x: 0, y: 0 };
    const leg = r.dim && ropeLeg(g, r);
    // the same wording as before, whichever leg would now have the rope's size on it
    const full = leg ? ropeLines(leg) : n.lines;
    const lines = leg && r.lengthOnly ? [`${leg.length || "?"} mtr`] : leg && r.lines.length === 1 ? [full.join(" ")] : full;
    const at = { x: r.at.x + d.x, y: r.at.y + d.y }, { w, h } = boxSize(lines, size), box = boxOf(at, r.anchor, w, h);
    const p = { ...r, parts: n.parts, dim: n.dim, lines, at, box };
    return [{ ...p, leaders: r.leaders.length ? arrowsFrom(p, box, r.by) : [] }];
  });
}

/**
 * Places a sling's labels. A rope's stands outside its dimension line; the others go close to their part, clear of
 * the parts, the dimensions and each other, with the shortest arrow that crosses least. `size` is the lettering's,
 * in drawing units. `within`: a frame to stay inside where there is room. `was`: the labels as last placed, to stay near.
 */
export function placeLabels(g: Graph, { size, apart = false, within, was }: { size: number; apart?: boolean; within?: Box; was?: PlacedLabel[] }): PlacedLabel[] {
  const labels = partLabels(g, apart);
  const cx = g.nodes[0]?.x ?? 300;
  const solids: Solid[] = g.nodes.map((n) => { const { t, b } = nodeBox(n); return { a: { x: n.x, y: t + 14 }, b: { x: n.x, y: b - 16 }, room: 22 }; });
  for (const l of g.legs) {
    const { A, B, bodyA, bodyB } = legGeometry(g, l);
    // the rope or chain is thin; its ends, with their eyes and fittings, are not
    solids.push({ a: A, b: B, room: legRoom(l), leg: l.id }, { a: A, b: bodyA, room: 14, leg: l.id, end: "a" }, { a: bodyB, b: B, room: 14, leg: l.id, end: "b" });
    for (const w of ["a", "b"] as const) if ((w === "a" ? l.endA : l.endB).fitting !== "none") solids.push({ ...areaSolid(fittingArea(g, l, w)), leg: l.id, end: w, fitting: true });
  }
  const rings: Box[] = g.nodes.map(nodeBox);
  const taken: Box[] = [];
  const eyes = eyeDimensions(g);
  for (const e of eyes) taken.push(eyeBox(e, outward(e.from, e.to, cx)));

  const sizeOf = (lines: string[]) => boxSize(lines, size);
  const free = (b: Box) => !taken.some((t) => touch(b, t)) && !solids.some((s) => through(s.a, s.b, b, s.room));
  const inside = (b: Box) => !within || (b.l >= within.l && b.r <= within.r && b.t >= within.t && b.b <= within.b);
  const out = new Map<PartLabel, PlacedLabel>();
  /** What it costs to put a label away from where it last was, relative to the part it stood by. */
  const moved = (label: PartLabel) => {
    const old = was?.find((p) => p.id === label.id);
    if (!old) return () => 0;
    const base = (p: PartLabel) => (old.by >= 0 && p.parts[old.by] ? p.parts[old.by]!.c : p.dim ? between(p.dim.from, p.dim.to, 0.5) : p.parts[0]!.c);
    const a = middle(old.box), o = base(old), n = base(label), x = a.x + n.x - o.x, y = a.y + n.y - o.y;
    return (b: Box) => MOVE * Math.hypot((b.l + b.r) / 2 - x, (b.t + b.b) / 2 - y);
  };
  /** How far a rope end's label sticks out past a level leg: under the leg instead, the drawing isn't shrunk to fit it in print (#95). */
  const sticksOut = (label: PartLabel, b: Box) => {
    const l = label.ropeEnd ? legLines.get(label.legs[0]!)! : null;
    if (!l || Math.abs(l.uy) > 0.2) return 0;
    return Math.max(0, Math.min(l.A.x, l.B.x) - b.l) + Math.max(0, b.r - Math.max(l.A.x, l.B.x));
  };
  const shortLegs = new Set(g.legs.filter((l) => drawnShort(g, l)).map((l) => l.id));
  const legLines = new Map(g.legs.map((l) => [l.id, legGeometry(g, l)]));
  const legCrosses = (l: Leg, a: Pt, b: Pt) => { const { A, B } = legLines.get(l.id)!; return cross(a, b, A, B); };
  const throughLabel = (leaders: PlacedLabel["leaders"]) => leaders.some((m) => taken.some((t) => through(m.from, m.tip, t)));
  const put = (p: PlacedLabel, of: PartLabel) => { out.set(of, p); taken.push(p.box); };

  // the dimension lines first, then their labels, as every other label has to keep off them
  const dims = labels.filter((l) => l.dim).map((label) => {
    const d = label.dim!, { n, a, b } = lengthLine(d, eyes, cx);
    const tail = dimTail(d), dl = Math.hypot(b.x - a.x, b.y - a.y) || 1, du = { x: (b.x - a.x) / dl, y: (b.y - a.y) / dl };
    solids.push({ a: along(a, du, -tail), b: along(b, du, tail), room: tail ? 4 : 3, line: true });
    for (const [p, q] of [[d.from, a], [d.to, b]] as const) solids.push({ a: p, b: along(q, n, DIM.PAST), room: 2, line: true });
    return { label, n, a, b };
  });
  for (const { label, n, a, b } of dims.filter(({ label }) => label.dim!.kind === "outer")) {
    // over a level line it reads on one line; beside a slanted one it stands off by as much as the slant needs
    const level = Math.abs(n.y) > 0.8;
    const lines = level ? [label.lines.join(" ")] : label.lines, { w, h } = sizeOf(lines);
    const anchor = level ? "middle" : n.x < 0 ? "end" : "start";
    const spot = (k: number, more: number) => {
      const m = between(a, b, k);
      const at = level ? { x: m.x, y: m.y + Math.sign(n.y) * (h / 2 + 8 + more) } : { x: m.x + Math.sign(n.x) * (14 + (Math.abs(n.y / n.x) * h) / 2 + more), y: m.y };
      return { at, box: boxOf(at, anchor, w, h) };
    };
    const far = moved(label);
    let best: Best | null = null;
    for (const more of [0, 14, 40, 80, 140]) for (const [i, k] of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].entries()) {
      const { at, box } = spot(k, more), cost = more * 10 + i * 5 + far(box);
      // off the frame is no place for it: it goes on the leg's other side, or gets an arrow
      if (inside(box) && (!best || cost < best.cost) && free(box)) best = { cost, p: { ...label, lines, at, box, anchor, leaders: [], by: -1 } };
    }
    if (best) put((best as Best).p, label);
  }

  // then a length with no arrow of its own, beside its leg; one with no room there is tried with the rest, on an arrow
  for (const label of labels) {
    if (label.arrows || !label.dim || out.has(label)) continue;
    const { w, h } = sizeOf(label.lines), far = moved(label);
    let best: Best | null = null;
    const mine = lengthLine(label.dim, eyes, cx), close = label.dim.kind === "inner";
    // beside an inner leg's measuring line, past it; or, where an outer leg's label has no room past its line, by the leg
    const sides = close ? [mine.n] : [mine.n, { x: -mine.n.x, y: -mine.n.y }];
    const room = close ? mine.off + 3 : legRoom(g.legs.find((l) => l.id === label.legs[0])!);
    for (const { at, anchor, cost, on, inner, out: v } of besideLeg(label.dim, sides, room, w, h)) {
      const box = boxOf(at, anchor, w, h);
      // how near it comes to a leg or that leg's measuring line
      const gapTo = (id: string) => {
        const { A, B } = legLines.get(id)!, line = dims.find((d) => d.label.legs[0] === id);
        return Math.min(...[box.l, box.r].flatMap((x) => [box.t, box.b].map((y) => Math.min(toLine({ x, y }, A, B), line ? toLine({ x, y }, line.a, line.b) : Infinity))));
      };
      const own = gapTo(label.legs[0]!);
      /** Whether the label is under the leg's lower end, as a wide one can be with its corners nearer its own leg. */
      const under = (l: Leg) => { const { A, B } = legLines.get(l.id)!, foot = A.y > B.y ? A : B; return foot.x > box.l && foot.x < box.r && foot.y < box.t; };
      // past another leg, between its leg and the next one in, or as near to another leg, it could be either's
      const unclear = (l: Leg) => under(l) || legCrosses(l, on, at) || gapTo(l.id) < own * 1.1 || (inner && legCrosses(l, at, along(at, v, 1000)));
      if (!inside(box) || g.legs.some((l) => l.id !== label.legs[0] && unclear(l))) continue;
      const c = cost + far(box);
      if ((!best || c < best.cost) && free(box)) best = { cost: c, p: { ...label, at, anchor, box, leaders: [], by: -1 } };
    }
    if (best) put((best as Best).p, label);
  }

  // the rest are tried round each of their parts. The fewest places to go first: a dimension's label, then an inner leg's
  // rope in print's large lettering. In a frame the parts go before the ropes, whose labels can point at more places. An
  // inner leg's length on its own is small enough to go last.
  const turnOf = (l: PartLabel) => (l.dim?.kind === "outer" ? 0 : l.lengthOnly ? 3 : l.part === "rope" && !within ? 1 : 2);
  for (const label of [...labels].sort((p, q) => turnOf(p) - turnOf(q))) {
    if (out.has(label)) continue;
    const { w, h } = sizeOf(label.lines), far = moved(label);
    let best: Best | null = null;
    /** Tries the label at `box`, with its arrow to part number `by`. `cost`: what the place costs, before the arrow. */
    const tryAt = (at: Pt, anchor: PlacedLabel["anchor"], box: Box, by: number, cost: number) => {
      const leaders = arrowsFrom(label, box, by), placed = [...out.values()];
      if (best && cost + leaders.reduce((sum, m) => sum + Math.hypot(m.from.x - m.tip.x, m.from.y - m.tip.y), 0) >= (best as Best).cost) return;
      if (throughLabel(leaders) || leaders.some((m) => through(m.from, m.tip, box))) return;
      for (const [i, m] of leaders.entries()) {
        const len = Math.hypot(m.from.x - m.tip.x, m.from.y - m.tip.y) || 1;
        cost += len + (label.part === "rope" ? Math.max(0, len - 110) * 2 : 0);
        if (label.part !== "node") cost += (label.part === "rope" ? 800 : 200) * rings.filter((r) => through(m.from, m.tip, r, -4)).length;
        for (const s of solids) cost += crossing(label, label.arrows > 1 ? i : by, m, s, shortLegs);
        for (const o of placed) for (const q of o.leaders) if (cross(m.from, m.tip, q.from, q.tip)) cost += 200;
        if (label.part === "rope") {
          // a rope's arrow meets it from the side, and is long enough to see: one that runs along it is hard to tell from a dimension
          const u = label.parts[by]!.u, side = Math.abs((m.tip.x - m.from.x) * u.y - (m.tip.y - m.from.y) * u.x) / len;
          cost += Math.max(0, 0.5 - side) * 300 + (side < 0.35 ? 400 : 0) + Math.max(0, 22 - len) * 6;
        }
      }
      if (!best || cost < best.cost) best = { cost, p: { ...label, at, anchor, box, leaders, by } };
    };
    const clear = (b: Box) => free(b) && ![...out.values()].some((o) => o.leaders.some((m) => through(m.from, m.tip, b)));
    if (label.part === "rope") {
      // the room between legs is narrow and the label wide: any clear place near the leg will do
      const c = label.parts[0]!.c;
      const places: { at: Pt; box: Box; cost: number; near: number[]; least: number }[] = [];
      // as far out as a label this wide needs to clear the legs, whatever the lettering's size
      const reach = 140 + w;
      for (let y = c.y - 200; y <= c.y + 240; y += 10) for (let x = c.x - reach; x <= c.x + reach; x += 10) {
        const at = { x, y }, box = boxOf(at, "middle", w, h), cost = far(box) + (inside(box) ? 0 : 1000);
        // an arrow is at least as long as the way from the box to its place on the rope
        const near = label.parts.map((q) => cost + Math.hypot(Math.max(box.l - q.c.x, 0, q.c.x - box.r), Math.max(box.t - q.c.y, 0, q.c.y - box.b)) - 6);
        places.push({ at, box, cost, near, least: Math.min(...near) });
      }
      // the likeliest first, stopping once no place left can be better: this runs on every step of a drag
      places.sort((p, q) => p.least - q.least);
      const worse = (cost: number) => !!best && cost >= (best as Best).cost;
      for (const { at, box, cost, near, least } of places) {
        if (worse(least)) break;
        if (clear(box)) for (const by of label.parts.keys()) if (!worse(near[by]!)) tryAt(at, "middle", box, by, cost);
      }
    } else for (const [by, part] of label.parts.entries()) for (const v of WAYS) for (let d = NEAR; d <= FAR && !(best && d > (best as Best).cost); d += STEP) {
      const from = along(edge(part, along(part.c, v, 1000)), v, d);
      const anchor = v.x > 0.3 ? "start" : v.x < -0.3 ? "end" : "middle";
      const at = anchor === "middle" ? { x: from.x, y: from.y + Math.sign(v.y) * (h / 2 + 3) } : { x: from.x + (anchor === "start" ? 4 : -4), y: from.y };
      const box = boxOf(at, anchor, w, h);
      const cost = Math.abs(v.y) * 12 + (v.x < 0 ? 8 : 0) + sticksOut(label, box) + far(box) + (inside(box) ? 0 : 1000);
      if (!(best && cost + d >= (best as Best).cost) && clear(box)) tryAt(at, anchor, box, by, cost);
    }
    if (best) put((best as Best).p, label);
  }

  // nowhere clear by the part, on a very crowded Custom drawing: the nearest clear place in the frame, its arrows off the
  // other labels if they can be; or stacked to the right of everything, with its arrows whatever they cross
  const right = Math.max(0, ...solids.flatMap((s) => [s.a.x + s.room, s.b.x + s.room]), ...taken.map((t) => t.r)) + 30;
  let y = Math.min(...solids.map((s) => Math.min(s.a.y, s.b.y)));
  for (const label of labels) {
    if (out.has(label)) continue;
    const { w, h } = sizeOf(label.lines), to = label.parts[0]!.c;
    const spots: Pt[] = [], away = (p: Pt) => Math.hypot(p.x - to.x, p.y - to.y);
    if (within) for (let cy = within.t + h / 2; cy <= within.b - h / 2; cy += 12) for (let cx = within.l + w / 2; cx <= within.r - w / 2; cx += 12)
      if (free(boxOf({ x: cx, y: cy }, "middle", w, h))) spots.push({ x: cx, y: cy });
    spots.sort((p, q) => away(p) - away(q));
    let at = spots.find((p) => !throughLabel(arrowsFrom(label, boxOf(p, "middle", w, h), 0))) ?? spots[0];
    if (!at) { at = { x: right + w / 2, y: y + h / 2 }; y += h + 2 * CLEAR; }
    const box = boxOf(at, "middle", w, h);
    put({ ...label, at, anchor: "middle", box, leaders: arrowsFrom(label, box, 0), by: 0 }, label);
  }
  return labels.map((l) => out.get(l)!);
}

/**
 * What an arrow `m` to a label's part number `i` costs for crossing `s`, or passing through a leg's end. A length's
 * crossing another leg costs most: it would look like that leg's. So does one of the `short` legs' (#100) that ends on
 * another's rope or chain, as they are close there; other legs' arrows are as they were, so a saved FW reprints the same.
 */
function crossing(label: PartLabel, i: number, m: { from: Pt; tip: Pt }, s: Solid, short: Set<string>) {
  if (s.line) return cross(m.from, m.tip, s.a, s.b) ? 25 : 0;
  // the part it points at, and the tops of legs, which hang together from one masterlink
  if (s.end && (label.part === "bottom" ? s.end === "b" && s.leg === label.legs[i] : s.end === "a" && (label.part === "top" || label.part === "clutch"))) return 0;
  // a length's arrow may come over its own leg to the measuring line, at a pinch
  if (label.part === "rope" && !s.end && s.leg === label.legs[0]) return cross(m.from, m.tip, s.a, s.b) ? 300 : 0;
  // over a leg's hook or eye, even its own, it is nearly as bad as crossing a leg: any clear way round wins
  if (s.end === "b" && label.part === "rope") return gap(m.from, m.tip, s.a, s.b) < (s.fitting ? s.room : 9) ? 4000 : 0;
  if (s.end && label.part !== "node") return gap(m.from, m.tip, s.a, s.b) < 9 ? (label.part === "rope" ? 1000 : 150) : 0;
  if (cross(m.from, m.tip, s.a, s.b)) return label.part === "rope" ? 5000 : 120;
  return label.part === "rope" && short.has(label.legs[0]!) ? Math.max(0, 1 - gap(m.from, m.tip, s.a, s.b) / s.room) * 5000 : 0;
}

/** Places for a length beside its leg, `room` clear of it, from two-thirds of the way down, on each of `sides` in turn. */
function besideLeg(d: LengthDimension, sides: Pt[], room: number, w: number, h: number) {
  return sides.flatMap((v, side) => [0.67, 0.64, 0.7, 0.61, 0.73, 0.58, 0.76, 0.55, 0.8, 0.5, 0.85, 0.45, 0.35].flatMap((k, i) => [0, 12, 30, 60].map((more, j) => ({
    on: between(d.from, d.to, k), at: along(between(d.from, d.to, k), v, room + CLEAR + 1 + (Math.abs(v.x) * w + Math.abs(v.y) * h) / 2 + more), anchor: "middle" as const, cost: side * 100 + i * 5 + j * 60, inner: side === 1, out: v,
  }))));
}
