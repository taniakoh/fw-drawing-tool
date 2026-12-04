/**
 * Custom drawing: the edits a requestor makes to a sling's Graph by hand. Pure functions, no UI.
 * A Guided drawing opened in Custom is edited here as it is: nothing is redrawn.
 */
import { anchorPoint, end, type Anchor, type End, type Graph, type Leg, type Material, type NodeKind, type RopeSpec, type TermKind, type FittingKind } from "./sling.js";

/** What can be selected in a drawing. An end is a leg's top ("a") or bottom ("b"). */
export type Target = { type: "node"; id: string } | { type: "leg"; id: string } | { type: "end"; id: string; which: "a" | "b" };
export type Point = { x: number; y: number };

export const EMPTY_GRAPH: Graph = { nodes: [], legs: [] };

/** The drawing area's coordinates: the same frame Guided lays slings out in. */
export const CANVAS = { width: 600, height: 510 };

/** An id not yet used in this drawing: "n3", "l5". Guided's own ids ("n1", "l1"…) are respected. */
export function nextId(g: Graph, prefix: "n" | "l"): string {
  const used = new Set([...g.nodes.map((n) => n.id), ...g.legs.map((l) => l.id)]);
  let i = 1;
  while (used.has(`${prefix}${i}`)) i++;
  return `${prefix}${i}`;
}

const DEFAULT_ROPE: Record<Material, RopeSpec> = {
  wire: { material: "wire", size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" },
  chain: { material: "chain", size: 16, construction: "", finish: "", grade: "G80" },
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
/** Where a leg end starting at this point attaches: to a masterlink under it, otherwise loose at the point. */
export const anchorAt = (g: Graph, p: Point): Anchor => {
  const n = nodeAt(g, p);
  return n ? { node: n.id, slot: legsOn(g, n.id) } : p;
};

export function addNode(g: Graph, kind: NodeKind, p: Point): { graph: Graph; id: string } {
  const id = nextId(g, "n");
  return { graph: { ...g, nodes: [...g.nodes, { id, kind, size: "", code: "", x: p.x, y: p.y }] }, id };
}

/** A leg from one point to another; either end attaches to a masterlink it starts or ends on. */
export function addLeg(g: Graph, material: Material, from: Point, to: Point): { graph: Graph; id: string } {
  const id = nextId(g, "l");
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

/** A rope end dropped on a leg end. Chain takes no rope ends. */
export const putTerm = (g: Graph, id: string, which: "a" | "b", term: TermKind): Graph =>
  g.legs.find((l) => l.id === id)?.rope.material === "chain" ? g : setEnd(g, id, which, (e) => ({ ...e, term }));
/** A fitting dropped on a leg end. A chain fitting starts at the chain's size, as in Guided. */
export const putFitting = (g: Graph, id: string, which: "a" | "b", fitting: FittingKind): Graph => {
  const leg = g.legs.find((l) => l.id === id);
  const chainSize = leg?.rope.material === "chain" ? String(leg.rope.size) : "";
  return setEnd(g, id, which, (e) => ({ ...e, fitting, fittingSize: e.fittingSize || (fitting === "none" ? "" : chainSize) }));
};

export function moveNode(g: Graph, id: string, p: Point): Graph {
  return { ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, x: p.x, y: p.y } : n)) };
}
/** Move a loose leg end. An end hung on a masterlink moves with the masterlink instead. */
export function moveEnd(g: Graph, id: string, which: "a" | "b", p: Point): Graph {
  return updateLeg(g, id, (l) => {
    const at = which === "a" ? l.a : l.b;
    if ("node" in at) return l;
    return which === "a" ? { ...l, a: p } : { ...l, b: p };
  });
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
export function ropeForAll(g: Graph, fromId: string): Graph {
  const src = g.legs.find((l) => l.id === fromId);
  if (!src) return g;
  return { ...g, legs: g.legs.map((l) => (l.rope.material !== src.rope.material ? l : { ...l, rope: src.rope, length: l.length || src.length })) };
}

/** Whether a target still exists in the drawing (after an undo or a delete). */
export const exists = (g: Graph, t: Target | null): t is Target =>
  !!t && (t.type === "node" ? g.nodes.some((n) => n.id === t.id) : g.legs.some((l) => l.id === t.id));
