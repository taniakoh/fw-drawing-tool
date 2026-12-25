/**
 * Custom drawing: the edits a requestor makes to a sling's Graph by hand. Pure functions, no UI.
 * A Guided drawing opened in Custom is edited here as it is: nothing is redrawn.
 */
import { anchorPoint, CANVAS, CHAIN_START, drawToScale, END_MARGIN, end, endReach, legReach, scaleOf, type Anchor, type End, type Graph, type Leg, type Material, type NodeKind, type RopeSpec, type TermKind, type FittingKind, type FittingLists, clipsFollow, clutchFollow, clutchOnLeg, withFitting, withTerm } from "./sling.js";

/** What can be selected in a drawing. An end is a leg's top ("a") or bottom ("b"). */
export type Target = { type: "node"; id: string } | { type: "leg"; id: string } | { type: "end"; id: string; which: "a" | "b" };
export type Point = { x: number; y: number };

export const EMPTY_GRAPH: Graph = { nodes: [], legs: [] };

/** The drawing area's coordinates: the same frame Guided lays slings out in. */
export { CANVAS };

/**
 * Keep a point far enough inside the drawing area that what is drawn there stays inside it: a masterlink's ring, or a
 * rope end with the fitting on it.
 */
export function inside(p: Point, kind: "node" | "end"): Point {
  const e = END_MARGIN;
  const m = kind === "node" ? { l: 34, r: 34, t: 44, b: 90 } : { l: e, r: e, t: e, b: e };
  const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));
  return { x: clamp(p.x, m.l, CANVAS.width - m.r), y: clamp(p.y, m.t, CANVAS.height - m.b) };
}


/** A view of the drawing: the part of it on screen, in drawing coordinates. */
export type View = { x: number; y: number; w: number; h: number };
export const WHOLE: View = { x: 0, y: 0, w: CANVAS.width, h: CANVAS.height };
/**
 * How far in and out the view zooms: in to a quarter of the drawing's width, out to the whole drawing area with a
 * margin round it (drawing units), and no further: the drawing area is fixed, so past that there is only empty space.
 */
export const ZOOM = { minW: CANVAS.width / 4, margin: 40 };

/** The furthest out the view goes, in a frame of the given shape: the whole drawing area and its margin, in the middle. */
export function outView(aspect: number): View {
  const m = ZOOM.margin;
  return frame({ x: -m, y: -m, w: CANVAS.width + m * 2, h: CANVAS.height + m * 2 }, aspect);
}
/** Can the view zoom any further out, or in? */
export const atOut = (v: View) => v.w >= outView(v.w / v.h).w - 0.5;
export const atIn = (v: View) => v.w <= ZOOM.minW + 0.5;

/**
 * Keep a view on the drawing area, as an online editor keeps its page on screen: no bigger than the furthest out, no
 * smaller than the furthest in, and never panned off into empty space. Along a side the view shows whole (with its
 * margin) the drawing area stays in the middle; along a side it shows part of, it stops at the margin.
 */
export function clampView(v: View): View {
  if (!(v.w > 0 && v.h > 0)) return v;
  const out = outView(v.w / v.h);
  const w = Math.min(out.w, Math.max(ZOOM.minW, v.w)), h = (w * v.h) / v.w;
  const m = ZOOM.margin;
  const axis = (mid: number, size: number, extent: number) => {
    const lo = -m, hi = extent + m;
    return size >= hi - lo ? (lo + hi - size) / 2 : Math.min(hi - size, Math.max(lo, mid - size / 2));
  };
  return { x: axis(v.x + v.w / 2, w, CANVAS.width), y: axis(v.y + v.h / 2, h, CANVAS.height), w, h };
}

/**
 * The view that shows a box (what is drawn) whole, with a margin, in a frame of the given shape (width / height).
 * A small sling isn't blown up past twice its size. Nothing drawn: the whole drawing area.
 */
export function fitView(box: View | null, aspect: number): View {
  if (!box || !box.w || !box.h) return outView(aspect);
  const pad = 28;
  const b = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
  return clampView(frame({ ...b, w: Math.max(b.w, CANVAS.width / 2), h: Math.max(b.h, CANVAS.height / 2), x: b.x - Math.max(0, CANVAS.width / 2 - b.w) / 2, y: b.y - Math.max(0, CANVAS.height / 2 - b.h) / 2 }, aspect));
}
/** Widen or heighten a view about its middle to the frame's shape, so it fills the frame with nothing cut off. */
function frame(v: View, aspect: number): View {
  if (!(aspect > 0)) return v;
  const w = Math.max(v.w, v.h * aspect), h = w / aspect;
  return { x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h };
}
/**
 * Zoom a view by a factor (above 1 zooms in) about a point that stays where it is on screen, within the zoom's limits.
 * Near the drawing area's edge the view is kept on it, so the point may move a little there.
 */
export function zoomView(v: View, factor: number, about: Point = { x: v.x + v.w / 2, y: v.y + v.h / 2 }): View {
  const w = Math.min(outView(v.w / v.h).w, Math.max(ZOOM.minW, v.w / factor));
  const k = w / v.w;
  return clampView({ x: about.x - (about.x - v.x) * k, y: about.y - (about.y - v.y) * k, w, h: v.h * k });
}
/** The view with room (screen pixels) added on its right, at the same scale and from the same left edge. `width`: the view's own width on screen. */
export const widenView = (v: View, width: number, room: number): View => (width > 0 ? { ...v, w: v.w * (1 + room / width) } : v);
/** How big the drawing is on screen, as a percentage: 100% is one drawing unit to a screen pixel. */
export const zoomPercent = (v: View, screenWidth: number) => Math.round((screenWidth / v.w) * 100);
/** The view zoomed to a percentage about its middle, within the zoom's limits. */
export const zoomTo = (v: View, percent: number, screenWidth: number) => zoomView(v, v.w / ((screenWidth * 100) / percent));

/** An id not yet used in this drawing: "n3", "l5". Guided's own ids ("n1", "l1"…) are respected. */
export function nextId(g: Graph, prefix: "n" | "l"): string {
  const used = new Set([...g.nodes.map((n) => n.id), ...g.legs.map((l) => l.id)]);
  let i = 1;
  while (used.has(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}

const DEFAULT_ROPE: Record<Material, RopeSpec> = {
  wire: { material: "wire", size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" },
  chain: CHAIN_START,
};
/** A new leg takes the rope of the last leg of the same material, so a sling's legs match unless changed. */
export function ropeFor(g: Graph, material: Material): RopeSpec {
  const last = [...g.legs].reverse().find((l) => l.rope.material === material);
  return last ? last.rope : DEFAULT_ROPE[material];
}
/** Wire rope ends start as thimble eyes (C&C's usual); chain ends start bare, and the rule notes suggest fittings. */
const startEnd = (m: Material): End => end(m === "wire" ? "thimble-eye" : "none");

/** How many legs hang from a node: the next leg takes this slot. */
export const legsOn = (g: Graph, nodeId: string) =>
  g.legs.filter((l) => ("node" in l.a && l.a.node === nodeId) || ("node" in l.b && l.b.node === nodeId)).length;

/** The masterlink or assembly under a point, if any: where a leg end dropped there attaches. */
export function nodeAt(g: Graph, p: Point) {
  return g.nodes.find((n) => Math.abs(p.x - n.x) < 34 && p.y > n.y - 44 && p.y < n.y + (n.kind === "assembly" ? 84 : 50));
}
/** The leg end nearest a point, within reach: where a rope end or fitting dropped there goes. */
export function endAt(g: Graph, p: Point, reach = 36): { id: string; which: "a" | "b" } | null {
  let best: { id: string; which: "a" | "b"; d: number } | null = null;
  for (const l of g.legs) for (const which of ["a", "b"] as const) {
    const q = anchorPoint(g, which === "a" ? l.a : l.b);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < reach && (!best || d < best.d)) best = { id: l.id, which, d };
  }
  return best && { id: best.id, which: best.which };
}
/**
 * The leg end a click on the drawing's ends was meant for: the one whose parts (termination and fitting, from its tip
 * back along the leg) pass nearest the point. Where ends crowd together at a masterlink their clickable areas overlap,
 * and the nearest wins, not the one drawn last.
 */
export function endUnder(g: Graph, p: Point): { id: string; which: "a" | "b" } | null {
  let best: { id: string; which: "a" | "b"; d: number } | null = null;
  for (const l of g.legs) {
    const A = anchorPoint(g, l.a), B = anchorPoint(g, l.b);
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    for (const which of ["a", "b"] as const) {
      const tip = which === "a" ? A : B, other = which === "a" ? B : A;
      const ux = (other.x - tip.x) / len, uy = (other.y - tip.y) / len;
      const reach = Math.min(len, Math.max(10, endReach(which === "a" ? l.endA : l.endB)));
      const t = Math.max(0, Math.min(reach, (p.x - tip.x) * ux + (p.y - tip.y) * uy));
      const d = Math.hypot(tip.x + ux * t - p.x, tip.y + uy * t - p.y);
      if (!best || d < best.d) best = { id: l.id, which, d };
    }
  }
  return best && { id: best.id, which: best.which };
}
/** Where a leg end starting at this point attaches: to a masterlink under it, otherwise loose at the point. */
export const anchorAt = (g: Graph, p: Point): Anchor => {
  const n = nodeAt(g, p);
  return n ? { node: n.id, slot: legsOn(g, n.id) } : p;
};

export function addNode(g: Graph, kind: NodeKind, p: Point): { graph: Graph; id: string } {
  const id = nextId(g, "n");
  const at = inside(p, "node");
  return { graph: { ...g, nodes: [...g.nodes, { id, kind, size: "", code: "", x: at.x, y: at.y }] }, id };
}

/** A leg from one point to another; either end attaches to a masterlink it starts or ends on. */
export function addLeg(g: Graph, material: Material, start: Point, finish: Point): { graph: Graph; id: string } {
  const id = nextId(g, "l");
  const from = inside(start, "end"), to = inside(finish, "end");
  const draft: Leg = { id, a: anchorAt(g, from), b: to, endA: startEnd(material), endB: startEnd(material), rope: ropeFor(g, material), length: 0 };
  // the end slot on a masterlink counts this leg's top end if it hangs from the same one
  const b = anchorAt({ ...g, legs: [...g.legs, draft] }, to);
  // a leg both started and ended on the same masterlink would be a loop: its second end stays loose
  const leg = { ...draft, b: "node" in draft.a && "node" in b && draft.a.node === b.node ? to : b };
  return { graph: { ...g, legs: [...g.legs, leg] }, id };
}

/** Where a part goes when placed without pointing (keyboard): masterlinks along the top, legs hung from the first
 *  masterlink, or laid across the drawing one under another when there is none. */
export function defaultSpot(g: Graph, kind: "node" | "leg"): { from: Point; to: Point } {
  if (kind === "node") {
    const xs = [300, 150, 450, 75, 525];
    const p = { x: xs[g.nodes.length % xs.length]!, y: 70 };
    return { from: p, to: p };
  }
  const head = g.nodes[0];
  if (head) {
    const top = anchorPoint(g, { node: head.id, slot: legsOn(g, head.id) });
    const i = legsOn(g, head.id);
    return { from: { x: head.x, y: head.y }, to: { x: top.x - 150 + (i % 4) * 100, y: 360 } };
  }
  const y = 150 + (g.legs.length % 5) * 70;
  return { from: { x: 70, y }, to: { x: 530, y } };
}

export const updateLeg = (g: Graph, id: string, f: (l: Leg) => Leg): Graph => ({ ...g, legs: g.legs.map((l) => (l.id === id ? f(l) : l)) });
export const setEnd = (g: Graph, id: string, which: "a" | "b", f: (e: End) => End): Graph =>
  updateLeg(g, id, (l) => (which === "a" ? { ...l, endA: f(l.endA) } : { ...l, endB: f(l.endB) }));

/** A rope end dropped on a leg end. Chain takes no rope ends. A clipped eye takes the leg's rope's clips. */
export const putTerm = (g: Graph, id: string, which: "a" | "b", term: TermKind, lists?: FittingLists): Graph => {
  const leg = g.legs.find((l) => l.id === id);
  return !leg || leg.rope.material === "chain" ? g : setEnd(g, id, which, (e) => withTerm(e, term, leg.rope, lists));
};
/**
 * A leg with another rope: chain takes no rope ends, and its shortening clutch follows a new chain size; wire rope
 * takes no clutch, and a clipped eye's clips follow the rope.
 */
export function ropeOnLeg(l: Leg, rope: RopeSpec, lists?: FittingLists): Leg {
  const { clutch, ...rest } = l;
  if (rope.material === "chain") {
    const kept = clutch && l.rope.material === "chain" ? { clutch: clutchFollow(clutch, l.rope.size, rope.size, lists) } : {};
    return { ...rest, ...kept, rope, endA: withTerm(l.endA, "none"), endB: withTerm(l.endB, "none") };
  }
  return { ...rest, rope, endA: clipsFollow(l.endA, l.rope, rope, lists), endB: clipsFollow(l.endB, l.rope, rope, lists) };
}
/** A shortening clutch dropped on a leg: chain only, at the chain's size. A leg that has one keeps it. */
export const putClutch = (g: Graph, id: string, lists?: FittingLists): Graph => {
  const leg = g.legs.find((l) => l.id === id);
  return !leg || leg.rope.material !== "chain" || leg.clutch ? g : updateLeg(g, id, (l) => clutchOnLeg(l, lists));
};
/** The leg whose line passes nearest a point, within `reach` drawing units; null when none is that close. */
export function legAt(g: Graph, p: Point, reach = 18): string | null {
  let best: { id: string; d: number } | null = null;
  for (const l of g.legs) {
    const a = anchorPoint(g, l.a), b = anchorPoint(g, l.b);
    const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
    const d = Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y);
    if (d < reach && (!best || d < best.d)) best = { id: l.id, d };
  }
  return best?.id ?? null;
}
/** A fitting dropped on a leg end. A chain fitting starts at the chain's size, as in Guided; a shackle or hook with no type. */
export const putFitting = (g: Graph, id: string, which: "a" | "b", fitting: FittingKind): Graph => {
  const leg = g.legs.find((l) => l.id === id);
  return setEnd(g, id, which, (e) => withFitting(e, fitting, leg?.rope.material === "chain" ? leg.rope.size : undefined));
};

export function moveNode(g: Graph, id: string, p: Point): Graph {
  const at = inside(p, "node");
  return { ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, x: at.x, y: at.y } : n)) };
}
/** Move a loose leg end. An end hung on a masterlink moves with the masterlink instead. */
export function moveEnd(g: Graph, id: string, which: "a" | "b", p: Point): Graph {
  return updateLeg(g, id, (l) => {
    const at = which === "a" ? l.a : l.b;
    if ("node" in at) return l;
    const q = inside(p, "end");
    return which === "a" ? { ...l, a: q } : { ...l, b: q };
  });
}
/**
 * A loose end dragged to `p`, from the drawing as it was when taken hold of. The drawing is to scale (#70), so the
 * leg's length follows: as long as it is now drawn, at the sling's scale then, in a dragged length's steps. A leg on
 * a masterlink is read by how far it hangs, so swinging it sideways keeps its length. A leg with no length, or a
 * sling with none to scale from, only moves.
 */
export function pullEnd(start: Graph, id: string, which: "a" | "b", p: Point): Graph {
  const g = moveEnd(start, id, which, p);
  const s = scaleOf(start), l = g.legs.find((x) => x.id === id);
  const r = s && l && l.length > 0 ? legReach(g, l, which) : null;
  if (!r || r.which !== which) return g;
  const length = snapLength(r.drawn / (r.full * s!));
  return length === l!.length ? g : updateLeg(g, id, (x) => ({ ...x, length }));
}
/** Where a dragged loose end is let go: onto a masterlink it attaches (unless the leg's other end is already on it). */
export function dropEnd(g: Graph, id: string, which: "a" | "b", p: Point): Graph {
  const n = nodeAt(g, p);
  const leg = g.legs.find((l) => l.id === id);
  if (!n || !leg) return g;
  const other = which === "a" ? leg.b : leg.a;
  if ("node" in other && other.node === n.id) return g;
  const at: Anchor = { node: n.id, slot: legsOn(g, n.id) };
  return updateLeg(g, id, (l) => (which === "a" ? { ...l, a: at } : { ...l, b: at }));
}

/** Delete a part. A masterlink's legs stay, their ends left loose where they hung. A selected end is cleared
 *  back to nothing on it (plain rope, or bare chain). Legs still on a masterlink close up their slots. */
export function remove(g: Graph, t: Target): Graph {
  if (t.type === "node") {
    const detach = (a: Anchor): Anchor => ("node" in a && a.node === t.id ? anchorPoint(g, a) : a);
    return { nodes: g.nodes.filter((n) => n.id !== t.id), legs: g.legs.map((l) => ({ ...l, a: detach(l.a), b: detach(l.b) })) };
  }
  if (t.type === "leg") return reslot({ ...g, legs: g.legs.filter((l) => l.id !== t.id) });
  const chain = g.legs.find((l) => l.id === t.id)?.rope.material === "chain";
  return setEnd(g, t.id, t.which, () => end(chain ? "none" : "plain"));
}
/** Renumber the slots on each masterlink 0, 1, 2… in leg order, so legs spread evenly after one is removed. */
function reslot(g: Graph): Graph {
  const seen = new Map<string, number>();
  const take = (a: Anchor): Anchor => {
    if (!("node" in a)) return a;
    const slot = seen.get(a.node) ?? 0;
    seen.set(a.node, slot + 1);
    return { node: a.node, slot };
  };
  return { ...g, legs: g.legs.map((l) => ({ ...l, a: take(l.a), b: take(l.b) })) };
}

/** "Use this rope for all legs": every leg of the same material takes this leg's rope, and its length where one is missing. */
export function ropeForAll(g: Graph, fromId: string, lists?: FittingLists): Graph {
  const src = g.legs.find((l) => l.id === fromId);
  if (!src) return g;
  return { ...g, legs: g.legs.map((l) => (l.rope.material !== src.rope.material ? l : { ...ropeOnLeg(l, src.rope, lists), length: l.length || src.length })) };
}

/**
 * A length arrow being held: the legs its dimension stands for (every leg on the masterlink when they share one),
 * and the end it is at. A leg on a masterlink always stretches from its free end, whichever end that is.
 */
export type LengthHandle = { legs: string[]; which: "a" | "b" };
/** An arrow key's step, and the shortest a leg can be dragged or nudged to (#45). */
export const LENGTH_STEP = 0.5;
export const UNITS_PER_STEP = 12;
/** Past the edge of the drawing, a dragged length doubles for every this many drawing units pulled (about 200px). */
export const DOUBLE_EVERY = 120;
/** What a dragged length snaps to: 10 cm on a short leg, half a metre on a longer one, whole metres on a long chain. */
export const dragStep = (metres: number) => (metres < 5 ? 0.1 : metres < 20 ? 0.5 : 1);
/** A length on its step's grid, never below LENGTH_STEP. */
const snapLength = (metres: number) => {
  const step = dragStep(metres);
  return Math.max(LENGTH_STEP, Math.round(Math.round(metres / step) * step * 100) / 100);
};
/** Shift + an arrow key changes the length by this much at once. */
export const LENGTH_BIG_STEP = 5;

/**
 * The end of a leg a length arrow stretches. A leg on a masterlink stretches from its free end, whichever arrow is
 * held; a leg hung between two masterlinks has no free end and can't be stretched.
 */
export function stretchEnd(l: Leg, which: "a" | "b"): "a" | "b" | null {
  const onA = "node" in l.a, onB = "node" in l.b;
  if (onA && onB) return null;
  return onA ? "b" : onB ? "a" : which;
}

/**
 * A length drag, from the drawing as it was when the arrow was taken hold of: the pointer has moved `distance`
 * drawing units along the leg, away from its fixed end. The length follows the pointer in proportion: the held end
 * stays under it, so pulling it to twice the leg's drawn length doubles the metres. Past the edge of the drawing (or
 * the leg's full reach) there is no room left to show it, so the length keeps growing, doubling every DOUBLE_EVERY
 * units, and the whole sling is redrawn smaller to keep it to scale. Letting go redraws it to scale (`toScale`), so a
 * second pull can grow it again: a few pulls take a 2 m leg to a 30 m chain. Lengths snap to `dragStep`, never below
 * LENGTH_STEP, and the leg stops shrinking on the drawing where its parts would touch.
 * A leg with no length yet (or a sling with none) grows from 0 by LENGTH_STEP every UNITS_PER_STEP units instead.
 */
export function dragLength(start: Graph, h: LengthHandle, distance: number): Graph {
  const s = scaleOf(start);
  const reach = (l: Leg) => (stretchEnd(l, h.which) ? legReach(start, l, h.which) : null);
  const legs = start.legs.filter((l) => h.legs.includes(l.id) && reach(l));
  // read on the leg the arrow is drawn on (a shared dimension is drawn on its outer left leg)
  const on = legs.reduce<Leg | null>((a, b) => (!a || reach(b)!.fixed.x + reach(b)!.ux * reach(b)!.drawn < reach(a)!.fixed.x + reach(a)!.ux * reach(a)!.drawn ? b : a), null);
  if (!on) return start;
  const ro = reach(on)!;
  // how much longer than when taken hold of: in proportion up to the edge, then doubling
  const p = ro.drawn + distance, edge = Math.max(ro.full, ro.drawn);
  const k = p <= edge ? Math.max(0, p) / ro.drawn : (edge / ro.drawn) * 2 ** ((p - edge) / DOUBLE_EVERY);
  // a leg with no length to scale from yet: steps from 0
  const perMetre = UNITS_PER_STEP / LENGTH_STEP;
  const fromZero = (l: Leg) => !s || !(l.length > 0);
  const lengthOf = (l: Leg) => (fromZero(l) ? Math.max(LENGTH_STEP, Math.round(distance / UNITS_PER_STEP) * LENGTH_STEP) : snapLength(l.length * k));
  if (legs.every((l) => lengthOf(l) === l.length)) return start;
  let g = start;
  for (const l of legs) {
    const r = reach(l)!;
    const length = lengthOf(l);
    const want = fromZero(l) ? r.drawn + (length - l.length) * perMetre : r.drawn * (length / l.length);
    // between where its parts would touch and its full reach; a leg already drawn past either stays put on that side
    const t = Math.min(Math.max(r.full, r.drawn), Math.max(Math.min(r.least, r.drawn), want));
    const to = { x: Math.round(r.fixed.x + r.ux * t), y: Math.round(r.fixed.y + r.uy * t) };
    g = updateLeg(g, l.id, (x) => (r.which === "a" ? { ...x, a: to, length } : { ...x, b: to, length }));
  }
  // grown past what fits at this scale: the sling redrawn smaller, as it goes, so the drawing stays true
  const longest = Math.max(0, ...g.legs.filter((l) => l.length > 0 && legReach(g, l)).map((l) => l.length));
  return s && longest && s * longest > 1.001 ? drawToScale(g, 1 / longest, h.which) : g;
}

/**
 * A length typed onto the drawing (#69), in metres: "2.5", "2,5", "2.5 m", "2.5 mtr". Null for anything else, or for
 * nothing above zero.
 */
export function parseMetres(text: string): number | null {
  const m = text.trim().match(/^(\d+(?:[.,]\d+)?|[.,]\d+)\s*(?:m|mtr|mtrs|metres?|meters?)?$/i);
  if (!m) return null;
  const v = Number(m[1]!.replace(",", "."));
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

/** Set the finished length of these legs. */
export const setLengths = (g: Graph, legs: string[], metres: number): Graph =>
  ({ ...g, legs: g.legs.map((l) => (legs.includes(l.id) ? { ...l, length: metres } : l)) });

/** A length changed from the keyboard, by `by` metres. Never below one step. (CustomEditor redraws it to scale.) */
export const nudgeLength = (g: Graph, legs: string[], by: number): Graph =>
  ({ ...g, legs: g.legs.map((l) => (legs.includes(l.id) ? { ...l, length: Math.max(LENGTH_STEP, l.length + by) } : l)) });


/** Whether a target still exists in the drawing (after an undo or a delete). */
export const exists = (g: Graph, t: Target | null): t is Target =>
  !!t && (t.type === "node" ? g.nodes.some((n) => n.id === t.id) : g.legs.some((l) => l.id === t.id));
