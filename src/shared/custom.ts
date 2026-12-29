/**
 * Custom drawing: the edits a requestor makes to a sling's Graph by hand. Pure functions, no UI.
 * A Guided drawing opened in Custom is edited here as it is: nothing is redrawn.
 */
import { anchorPoint, CANVAS, CHAIN_START, drawToScale, END_MARGIN, end, endReach, hangLevel, HANGS, leastLength, legReach, scaleOf, toScale, type Anchor, type End, type Graph, type Leg, type Material, type NodeKind, type LegReach, type RopeSpec, type TermKind, type FittingKind, type FittingLists, clipsFollow, clutchFollow, clutchOnLeg, withFitting, withTerm } from "./sling.js";

/** What can be selected in a drawing. An end is a leg's top ("a") or bottom ("b"). */
export type Target = { type: "node"; id: string } | { type: "leg"; id: string } | { type: "end"; id: string; which: "a" | "b" };
export type Point = { x: number; y: number };

export const EMPTY_GRAPH: Graph = { nodes: [], legs: [] };

/** The drawing area's coordinates: the same frame Guided lays slings out in. */
export { CANVAS };

/** Where a masterlink's ring, or a leg end with the fitting on it, can be and stay inside the drawing area. */
const AREA = {
  node: { l: 34, r: CANVAS.width - 34, t: 44, b: CANVAS.height - 90 },
  end: { l: END_MARGIN, r: CANVAS.width - END_MARGIN, t: END_MARGIN, b: CANVAS.height - END_MARGIN },
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Keep a point far enough inside the drawing area that what is drawn there stays inside it. */
export function inside(p: Point, kind: "node" | "end"): Point {
  const m = AREA[kind];
  return { x: Math.round(clamp(p.x, m.l, m.r)), y: Math.round(clamp(p.y, m.t, m.b)) };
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
/** Room (screen pixels) the drawing has beyond its view: on its right, and under it. */
export type Room = { right: number; bottom: number };
/** The view with room added, at the same scale and from the same top left corner. `width`: the view's own width on screen. */
export const widenView = (v: View, width: number, room: Room): View =>
  (width > 0 ? { ...v, w: v.w * (1 + room.right / width), h: v.h + (room.bottom * v.w) / width } : v);
/** Is a box (what is drawn) whole inside a view? */
export const inView = (box: View, v: View) =>
  box.x >= v.x - 0.5 && box.y >= v.y - 0.5 && box.x + box.w <= v.x + v.w + 0.5 && box.y + box.h <= v.y + v.h + 0.5;
/**
 * The view after its frame on screen changes size (a window resized, a tablet turned). The drawing keeps its size on
 * screen, unless that would cut off a sling that was showing whole: then the sling is fitted to the new frame.
 * `room`: what each frame shows beyond the view. A sling clear of it stays clear, as the details panel opens over it.
 */
export function resizeView(v: View, box: View | null, from: { w: number; h: number; room: Room }, to: { w: number; h: number; room: Room }): View {
  const kept = clampView({ ...v, w: (v.w * to.w) / from.w, h: (v.h * to.h) / from.h });
  const cut = (a: View, b: View) => !!box && inView(box, a) && !inView(box, b);
  return cut(v, kept) || cut(widenView(v, from.w, from.room), widenView(kept, to.w, to.room)) ? fitView(box, to.w / to.h) : kept;
}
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
 * The part of a leg a press on the drawing was meant for: of the leg passing nearest the point, the end whose parts
 * (termination and fitting, from its tip back along the leg) it is on, or else the leg itself. Where ends crowd
 * together at a masterlink their clickable areas overlap, and the nearest wins, not the one drawn last. Given `only`,
 * just that leg, if it passes within `reach` of the point.
 */
export function partUnder(g: Graph, p: Point, only?: string, reach = Infinity): Target | null {
  let best: { d: number; t: Target } | null = null;
  for (const l of g.legs) {
    if (only && l.id !== only) continue;
    const A = anchorPoint(g, l.a), B = anchorPoint(g, l.b);
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
    const along = clamp((p.x - A.x) * ux + (p.y - A.y) * uy, 0, len);
    const d = Math.hypot(A.x + ux * along - p.x, A.y + uy * along - p.y);
    if (d > reach || (best && d >= best.d)) continue;
    // on a leg so short that its ends meet, the nearer end
    const which = along < len / 2 ? "a" : "b";
    const onEnd = (which === "a" ? along : len - along) <= Math.max(10, endReach(which === "a" ? l.endA : l.endB));
    best = { d, t: onEnd ? { type: "end", id: l.id, which } : { type: "leg", id: l.id } };
  }
  return best?.t ?? null;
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

/*
 * Moving parts (#100). One rule: moving a part never changes a length, and changing a length never moves another leg.
 * A leg hung on a masterlink swings; a loose one is moved whole by its middle, or turned by an end about the other end;
 * a masterlink takes the legs hung on it along. Everything stays inside the drawing area.
 */

/** How far a press of an arrow key moves a part, in drawing units. */
export const MOVE_STEP = 10;
/** How near an evenly spaced place a swinging leg is drawn to it, and how near it rests on it, in drawing units. */
const CATCH = 8;
const REST = 3;
/** Drawn towards an evenly spaced place without a jump: it rests on it when close, and eases back to the pointer by CATCH. */
const drawnTo = (spot: number, x: number) => {
  const d = Math.abs(x - spot);
  return d >= CATCH ? x : spot + Math.sign(x - spot) * Math.max(0, d - REST) * (CATCH / (CATCH - REST));
};
/** Moved parts sit on quarter units: fine enough to follow the pointer smoothly at any zoom. */
const fine = (v: number) => Math.round(v * 4) / 4;
/** A leg held this near its fixed end (a part of its length) or nearer swings as if held here, so a small move doesn't fling its bottom. */
const LEAST_GRIP = 0.4;
/** How far along a leg from its fixed end it was taken hold of, from 0 to 1. Its bottom moves that much further than the hand. */
function gripOf(g: Graph, l: Leg, free: "a" | "b", grab?: Point): number {
  if (!grab) return 1;
  const top = anchorPoint(g, l[otherEnd(free)]), tip = anchorPoint(g, l[free]);
  const dx = tip.x - top.x, dy = tip.y - top.y, len2 = dx * dx + dy * dy;
  return len2 ? clamp(((grab.x - top.x) * dx + (grab.y - top.y) * dy) / len2, LEAST_GRIP, 1) : 1;
}
/** Closer than this to another leg's end isn't a place to catch on: the two would be drawn over each other. */
const TAKEN = 20;

/** The end of a leg on a masterlink that is free to move; "both" for a loose leg, null for one between two masterlinks. */
function freeEnd(l: Leg): "a" | "b" | "both" | null {
  const onA = "node" in l.a, onB = "node" in l.b;
  return onA ? (onB ? null : "b") : onB ? "a" : "both";
}
const otherEnd = (w: "a" | "b") => (w === "a" ? "b" : "a");
/** The leg with one end put at a point; the same drawing when it is there already. */
function putEnd(g: Graph, l: Leg, which: "a" | "b", p: Point): Graph {
  const at = l[which], q = { x: fine(p.x), y: fine(p.y) };
  return "x" in at && at.x === q.x && at.y === q.y ? g : updateLeg(g, l.id, (x) => ({ ...x, [which]: q }));
}
/** How much of a move leaves every one of these points inside the drawing area. One already outside can still come back in. */
function room(points: { p: Point; kind: "node" | "end" }[], by: Point): Point {
  let { x, y } = by;
  for (const { p, kind } of points) {
    const m = AREA[kind];
    x = clamp(x, Math.min(0, m.l - p.x), Math.max(0, m.r - p.x));
    y = clamp(y, Math.min(0, m.t - p.y), Math.max(0, m.b - p.y));
  }
  return { x: fine(x), y: fine(y) };
}
const plus = (p: Point, by: Point): Point => ({ x: p.x + by.x, y: p.y + by.y });

/** A masterlink moved, the legs hung on it with it. A leg on to a second masterlink stays on that one. */
function moveNode(g: Graph, id: string, by: Point): Graph {
  const n = g.nodes.find((x) => x.id === id);
  if (!n) return g;
  const loose = g.legs.flatMap((l) => {
    const which = freeEnd(l);
    if (!which || which === "both") return [];
    const on = l[otherEnd(which)];
    return "node" in on && on.node === id ? [{ id: l.id, which, p: anchorPoint(g, l[which]) }] : [];
  });
  const d = room([{ p: n, kind: "node" }, ...loose.map(({ p }) => ({ p, kind: "end" as const }))], by);
  if (!d.x && !d.y) return g;
  return {
    nodes: g.nodes.map((x) => (x.id === id ? { ...x, ...plus(x, d) } : x)),
    legs: g.legs.map((l) => { const e = loose.find((x) => x.id === l.id); return e ? { ...l, [e.which]: plus(e.p, d) } : l; }),
  };
}

/** Where a swinging leg's bottom would be evenly spaced: between two of the others, a gap on from them, or mirroring one. */
function evenSpots(g: Graph, l: Leg, node: { id: string; x: number }, fixedX: number): number[] {
  const xs = g.legs.flatMap((o) => {
    const w = o.id === l.id ? null : freeEnd(o);
    if (!w || w === "both") return [];
    const on = o[otherEnd(w)];
    return "node" in on && on.node === node.id ? [anchorPoint(g, o[w]).x] : [];
  }).sort((a, b) => a - b);
  if (!xs.length) return [fixedX];
  const n = xs.length;
  const spots = [...xs.map((x) => 2 * node.x - x), ...xs.slice(1).map((x, i) => (x + xs[i]!) / 2)];
  if (n > 1) spots.push(2 * xs[0]! - xs[1]!, 2 * xs[n - 1]! - xs[n - 2]!);
  return spots.filter((s) => xs.every((x) => Math.abs(x - s) >= TAKEN));
}

/**
 * Why a hung leg rests where it does: the equal gaps between leg bottoms it makes there (from x to x), or `plumb`, the
 * height it hangs straight down from. Null when it isn't on an evenly spaced place.
 */
export function evenMarks(g: Graph, id: string): { gaps: [number, number][]; plumb?: number } | null {
  const l = g.legs.find((x) => x.id === id), which = l && freeEnd(l);
  if (!l || !which || which === "both") return null;
  const on = l[otherEnd(which)] as { node: string }, node = g.nodes.find((n) => n.id === on.node);
  if (!node) return null;
  const x = anchorPoint(g, l[which]).x, top = anchorPoint(g, on as Anchor);
  const xs = g.legs.flatMap((o) => {
    const w = o.id === id ? null : freeEnd(o);
    if (!w || w === "both") return [];
    const at = o[otherEnd(w)];
    return "node" in at && at.node === node.id ? [anchorPoint(g, o[w]).x] : [];
  }).sort((a, b) => a - b);
  // over another leg isn't a place to rest: passing it marks nothing
  if (xs.some((v) => Math.abs(v - x) < TAKEN)) return null;
  // places are kept to a quarter unit, so two gaps meant to match can be half a unit apart
  const same = (a: number, b: number) => Math.abs(a - b) <= 0.5 && a >= TAKEN;
  if (!xs.length) return Math.abs(x - top.x) <= 0.25 ? { gaps: [], plumb: top.y } : null;
  const left = xs.filter((v) => v < x), right = xs.filter((v) => v > x);
  const [l1, l2] = [left.at(-1), left.at(-2)], [r1, r2] = [right[0], right[1]];
  if (l1 !== undefined && r1 !== undefined && same(x - l1, r1 - x)) return { gaps: [[l1, x], [x, r1]] };
  if (r1 === undefined && l1 !== undefined && l2 !== undefined && same(x - l1, l1 - l2)) return { gaps: [[l2, l1], [l1, x]] };
  if (l1 === undefined && r1 !== undefined && r2 !== undefined && same(r1 - x, r2 - r1)) return { gaps: [[x, r1], [r1, r2]] };
  // as far out as a leg on the other side
  const twin = xs.find((v) => (v - node.x) * (x - node.x) < 0 && same(Math.abs(v - node.x), Math.abs(x - node.x)));
  return twin === undefined ? null : { gaps: [[Math.min(x, twin), node.x], [node.x, Math.max(x, twin)]] };
}

/**
 * A leg hung on a masterlink swung sideways: its bottom goes left or right and stays level, as on the paper FW, so an
 * unsteady hand does nothing. Only a leg so short that its parts would be squashed together ends a little lower.
 */
function swing(g: Graph, l: Leg, which: "a" | "b", dx: number, even: boolean): Graph {
  const on = l[otherEnd(which)] as { node: string };
  const node = g.nodes.find((n) => n.id === on.node);
  if (!node) return g;
  const top = anchorPoint(g, on as Anchor), tip = anchorPoint(g, l[which]);
  const drop = tip.y - top.y, m = AREA.end;
  let x = tip.x + dx;
  if (even) {
    // not where it already hangs: caught there, it would stick at the start of every drag
    const near = evenSpots(g, l, node, top.x).filter((s) => Math.abs(s - tip.x) >= 1).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
    if (near !== undefined) x = drawnTo(near, x);
  }
  // no further out than it still hangs, not lies sideways
  const out = Math.abs(drop) * 4;
  x = clamp(x, Math.min(tip.x, Math.max(m.l, top.x - out)), Math.max(tip.x, Math.min(m.r, top.x + out)));
  if (fine(x) === tip.x) return g;
  const drawn = Math.hypot(tip.x - top.x, drop), least = Math.min(drawn, leastLength(l));
  const need = Math.sqrt(Math.max(0, least ** 2 - (x - top.x) ** 2));
  const y = Math.abs(drop) >= need ? tip.y : clamp(top.y + Math.sign(drop || 1) * need, Math.min(m.t, tip.y), Math.max(m.b, tip.y));
  return putEnd(g, l, which, { x, y });
}

/** A leg turned by one end about the other, drawn as long as it was; at the edge of the drawing area it stops. */
function turn(g: Graph, l: Leg, which: "a" | "b", by: Point): Graph {
  const about = anchorPoint(g, l[otherEnd(which)]), tip = anchorPoint(g, l[which]);
  const len = Math.hypot(tip.x - about.x, tip.y - about.y);
  const to = plus(tip, by);
  if (len < 1 || Math.hypot(to.x - about.x, to.y - about.y) < 1) return g;
  const want = Math.atan2(to.y - about.y, to.x - about.x), m = AREA.end;
  // the nearest angle to the pointer's that keeps the end inside
  for (let i = 0; i <= 720; i++) for (const way of i ? [1, -1] : [1]) {
    const a = want + (way * i * Math.PI) / 720;
    const p = { x: about.x + Math.cos(a) * len, y: about.y + Math.sin(a) * len };
    if (p.x >= m.l - 0.5 && p.x <= m.r + 0.5 && p.y >= m.t - 0.5 && p.y <= m.b + 0.5) return putEnd(g, l, which, p);
  }
  return g;
}

/** A loose end hung on the masterlink at a point, if there is one: the leg hangs down from it, drawn to the sling's scale. */
function hang(g: Graph, l: Leg, which: "a" | "b", p: Point): Graph | null {
  let next = dropEnd(g, l.id, which, p);
  if (next === g) return null;
  const rest = otherEnd(which), hung = next.legs.find((x) => x.id === l.id)!, on = hung[which];
  if (!("node" in hung[rest]) && "node" in on) {
    const top = anchorPoint(next, on), tip = anchorPoint(next, hung[rest]);
    // unless it points well up, its other end goes below, where it can be swung from
    if (tip.y - top.y > -Math.abs(tip.x - top.x) / 2) next = putEnd(next, hung, rest, { x: tip.x, y: hangLevel(next.nodes.find((n) => n.id === on.node)!) });
  }
  return toScale(g, next);
}

function move(g: Graph, t: Target, by: Point, drag: { pointer?: Point; grab?: Point } | null): Graph {
  if (t.type === "node") return moveNode(g, t.id, by);
  const l = g.legs.find((x) => x.id === t.id);
  const free = l && freeEnd(l);
  if (!l || !free) return g;
  if (drag && t.type === "end" && (free === "both" || free === t.which)) {
    // a loose end over a masterlink, or the pointer holding it there: it hangs
    const hung = hang(g, l, t.which, plus(anchorPoint(g, l[t.which]), by)) ?? (drag.pointer ? hang(g, l, t.which, drag.pointer) : null);
    if (hung) return hung;
  }
  if (free !== "both") {
    const top = anchorPoint(g, l[otherEnd(free)]), tip = anchorPoint(g, l[free]);
    // the rope stays under the hand: held halfway down, the bottom swings twice as far
    const grip = gripOf(g, l, free, drag?.grab);
    by = { x: by.x / grip, y: by.y / grip };
    // lying sideways off its masterlink there is no level to keep: it turns
    if (Math.abs(tip.y - top.y) <= HANGS * Math.hypot(tip.x - top.x, tip.y - top.y)) return turn(g, l, free, by);
    return swing(g, l, free, by.x, !!drag);
  }
  if (t.type === "end") return turn(g, l, t.which, by);
  const a = anchorPoint(g, l.a), b = anchorPoint(g, l.b);
  const d = room([{ p: a, kind: "end" }, { p: b, kind: "end" }], by);
  return d.x || d.y ? updateLeg(g, l.id, (x) => ({ ...x, a: plus(a, d), b: plus(b, d) })) : g;
}
/**
 * A part dragged `by` this much from where it was in `start`, the drawing as it was when taken hold of. The same
 * drawing comes back when nothing moved. A loose end let over a masterlink (it, or the pointer) hangs there.
 * `grab`: where on the drawing it was taken hold of, so that a hanging leg swings with that spot under the pointer.
 */
export const dragPart = (start: Graph, t: Target, by: Point, pointer?: Point, grab?: Point): Graph => move(start, t, by, { pointer, grab });
/** A part moved with an arrow key: just as far as told, catching on nothing. */
export const nudgePart = (g: Graph, t: Target, by: Point): Graph => move(g, t, by, null);
/** Which ways a part can be moved: a hanging leg only sideways, a leg between two masterlinks not at all. */
export function canMove(g: Graph, t: Target): "any" | "sideways" | null {
  if (t.type === "node") return "any";
  const l = g.legs.find((x) => x.id === t.id), free = l && freeEnd(l);
  if (!free) return null;
  if (free === "both") return "any";
  const top = anchorPoint(g, l[otherEnd(free)]), tip = anchorPoint(g, l[free]);
  return Math.abs(tip.y - top.y) <= HANGS * Math.hypot(tip.x - top.x, tip.y - top.y) ? "any" : "sideways";
}
/**
 * Were legs whose length didn't change redrawn shorter, to make room for one that did? A hanging leg is measured by how
 * far down it ends, as swinging it isn't shortening it. `moved`: the part being dragged, left out.
 */
export const legsShrunk = (before: Graph, after: Graph, moved?: string) => after.legs.some((l) => {
  const was = before.legs.find((x) => x.id === l.id), free = freeEnd(l);
  if (!was || !free || l.id === moved || was.length !== l.length || !(l.length > 0) || freeEnd(was) !== free) return false;
  const size = (g: Graph, x: Leg) => { const a = anchorPoint(g, x.a), b = anchorPoint(g, x.b); return free === "both" ? Math.hypot(b.x - a.x, b.y - a.y) : Math.abs(b.y - a.y); };
  return size(after, l) < size(before, was) - 1;
});

/** A leg end over a masterlink attached to it, unless the leg's other end is already on it. */
function dropEnd(g: Graph, id: string, which: "a" | "b", p: Point): Graph {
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
  // with other legs to keep still, there is the room under the sling to grow into first
  const some = start.legs.some((l) => l.length > 0 && !legs.includes(l) && legReach(start, l));
  const most = (r: LegReach) => (some ? r.most : r.full);
  const p = ro.drawn + distance, edge = Math.max(most(ro), ro.drawn);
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
    const t = Math.min(Math.max(most(r), r.drawn), Math.max(Math.min(r.least, r.drawn), want));
    const to = { x: Math.round(r.fixed.x + r.ux * t), y: Math.round(r.fixed.y + r.uy * t) };
    g = updateLeg(g, l.id, (x) => (r.which === "a" ? { ...x, a: to, length } : { ...x, b: to, length }));
  }
  // grown past what fits at this scale: the sling redrawn smaller, as it goes, so the drawing stays true
  const room = (l: Leg) => (some ? legReach(g, l, h.which)!.room : 1);
  const long = g.legs.filter((l) => l.length > 0 && legReach(g, l)).reduce<Leg | null>((a, b) => (a && a.length >= b.length ? a : b), null);
  return s && long && legs.some((l) => s * lengthOf(l) > room(l) + 0.001) ? drawToScale(g, room(long) / long.length, h.which) : g;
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

/** What the − and + buttons make of a length: never shorter than LENGTH_STEP by them, and a leg with none starts there. */
export const stepLength = (metres: number, by: number) =>
  !(metres > 0) ? LENGTH_STEP : Math.round(Math.max(Math.min(metres, LENGTH_STEP), metres + by) * 100) / 100;

/** A length changed from the keyboard, by `by` metres. Never below one step. (CustomEditor redraws it to scale.) */
export const nudgeLength = (g: Graph, legs: string[], by: number): Graph =>
  ({ ...g, legs: g.legs.map((l) => (legs.includes(l.id) ? { ...l, length: Math.max(LENGTH_STEP, l.length + by) } : l)) });


/** Whether a target still exists in the drawing (after an undo or a delete). */
export const exists = (g: Graph, t: Target | null): t is Target =>
  !!t && (t.type === "node" ? g.nodes.some((n) => n.id === t.id) : g.legs.some((l) => l.id === t.id));
