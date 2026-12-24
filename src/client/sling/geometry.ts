// Where a sling's legs and dimensions lie on the drawing, in drawing units. SlingSvg.tsx draws them; labels.ts keeps off them.
import { anchorPoint, CLUTCH_LEN, endReach, FIT_LEN, fittingShape, isHook, TERM_LEN, type End, type GNode, type Graph, type Leg } from "../../shared/sling";

/** How long the pressed sleeve that closes an eye is drawn. */
export const FERRULE_LEN = 12;

export function legGeometry(g: Graph, l: Leg) {
  const A = anchorPoint(g, l.a);
  const B = anchorPoint(g, l.b);
  const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
  const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
  const insetA = endReach(l.endA);
  const insetB = endReach(l.endB);
  return {
    A, B, ux, uy,
    bodyA: { x: A.x + ux * insetA, y: A.y + uy * insetA },
    bodyB: { x: B.x - ux * insetB, y: B.y - uy * insetB },
  };
}

export type Pt = { x: number; y: number };

/** A masterlink's top ring, and an assembly's, as drawn about the node's point. */
export const RING = { masterlink: { w: 40, h: 72 }, assembly: { w: 36, h: 60 } };
/** Where a clipped eye's clips are drawn, in from the eye's tip: the first and last one's middle, and the room each takes to a side. */
export const CLIPS = { first: 58, last: 34, room: 4 };
/** The space a masterlink takes, down to where its legs hang: an assembly's sub-links reach further. */
export function nodeBox(n: GNode) {
  const { w, h } = RING[n.kind];
  return { l: n.x - w / 2, r: n.x + w / 2, t: n.y - h / 2, b: n.y + (n.kind === "assembly" ? 72 : h / 2) };
}

type Span = [from: number, to: number];
/**
 * Where FittingGlyph's drawings lie, from the fitting's start: `across` its leg, a hook's bowl hanging to the + side; and
 * the part an arrow points at, `along` the leg and across it (a hook's bowl, not the space beside its shank).
 * A fitting drawn differently needs its numbers here changed too: SlingSvg.test.tsx checks them against the drawings.
 */
const FITTING_DRAWN: Record<"hook" | "grab" | "shackle" | "link" | "hammerlock", { across: Span; aim: { along: Span; across: Span } }> = {
  hook: { across: [-8, 25], aim: { along: [24, 45], across: [-3, 24] } },
  grab: { across: [-8, 25], aim: { along: [18, 40], across: [-4, 18] } },
  shackle: { across: [-14, 14], aim: { along: [3, 34], across: [-12, 12] } },
  link: { across: [-14, 14], aim: { along: [0, 18], across: [-5.5, 5.5] } },
  hammerlock: { across: [-14, 14], aim: { along: [0, 22], across: [-10, 10] } },
};
export const fittingDrawn = (e: Pick<End, "fitting" | "variant">) =>
  FITTING_DRAWN[isHook(e) ? (fittingShape(e) === "grab" ? "grab" : "hook") : e.fitting === "link" || e.fitting === "hammerlock" ? e.fitting : "shackle"];

/** Whether two legs are the same wire rope or chain. Only what their material has counts: a chain's construction is never seen. */
export const sameRope = (m: Leg, l: Leg) =>
  (["material", "size", ...(l.rope.material === "chain" ? ["grade"] as const : ["construction", "finish"] as const)] as const).every((k) => m.rope[k] === l.rope[k]);

/** One length dimension on the drawing: the legs it stands for, its text, and the two points it measures between. */
/** `inner`: an inner leg's, whose line keeps close to its leg, as the next leg is near it at the masterlink. */
export type LengthDimension = { legs: string[]; text: string; kind: "outer" | "inner"; from: Pt; to: Pt };

/**
 * The finished-length dimensions a sling gets (CONTEXT.md "Finished length", #44). `apart`, in Custom: every leg keeps
 * its own dimension even when the legs are one length, so each can be dragged on its own.
 */
export function lengthDimensions(g: Graph, apart = false): LengthDimension[] {
  const nodeOf = (l: Leg) => ("node" in l.a ? l.a.node : "node" in l.b ? l.b.node : null);
  const out: LengthDimension[] = [];
  const done = new Set<string>();
  for (const l of g.legs) {
    if (done.has(l.id)) continue;
    const node = nodeOf(l);
    const set = node ? g.legs.filter((m) => nodeOf(m) === node) : [l];
    // Legs on one masterlink, all one length of one rope, share one dimension on the outer left leg. Otherwise each leg gets its own.
    const shared = !apart && set.length > 1 && set.every((m) => m.length === l.length && sameRope(m, l));
    if (shared) out.push({ ...measure(g, outerLeft(g, set)), legs: set.map((s) => s.id), kind: "outer" });
    else {
      const outer = set.length > 2 ? [outerLeft(g, set), outerRight(g, set)] : set;
      for (const m of set) out.push({ ...measure(g, m), legs: [m.id], kind: outer.includes(m) ? "outer" : "inner" });
    }
    set.forEach((m) => done.add(m.id));
  }
  return out;
}

/** How far left or right a leg's far (free) end lies. */
function farX(g: Graph, l: Leg) { const { A, B } = legGeometry(g, l); return "node" in l.a ? B.x : A.x; }
export const outerLeft = (g: Graph, legs: Leg[]) => legs.reduce((a, b) => (farX(g, b) < farX(g, a) ? b : a));
const outerRight = (g: Graph, legs: Leg[]) => legs.reduce((a, b) => (farX(g, b) > farX(g, a) ? b : a));

function measure(g: Graph, l: Leg): Omit<LengthDimension, "legs" | "kind"> {
  const { A, B, ux, uy } = legGeometry(g, l);
  // Wire rope is measured eye tip to eye tip: a fitting beyond the termination is left out.
  // Chain is measured over the chain only, first link to last (#98), so below a shortening clutch too.
  const chain = l.rope.material === "chain";
  const inA = chain ? endReach(l.endA) + (l.clutch ? CLUTCH_LEN : 0) : FIT_LEN[l.endA.fitting];
  const inB = chain ? endReach(l.endB) : FIT_LEN[l.endB.fitting];
  // Custom can draw a leg shorter than its parts: its length then shrinks to a point between them, never backwards
  const over = Math.max(0, inA + inB + 1 - Math.hypot(B.x - A.x, B.y - A.y)) / 2;
  const from = { x: A.x + ux * (inA - over), y: A.y + uy * (inA - over) };
  const to = { x: B.x - ux * (inB - over), y: B.y - uy * (inB - over) };
  return { text: l.length ? `${l.length} m` : "? m", from, to };
}

/** A soft eye's size on the drawing (#51): from the eye's tip to where its ferrule starts. `which`: the leg's top ("a") or bottom ("b") end. */
export type EyeDimension = { leg: string; which: "a" | "b"; text: string; from: Pt; to: Pt };
/** The drawn soft eye, tip to ferrule. It is symbolic: it stays this long whatever size is keyed in. */
const SOFT_EYE_LEN = TERM_LEN["soft-eye"] - FERRULE_LEN;

/** The eye dimensions a sling gets: one for every soft eye with a size keyed in; none for the workshop's standard eye. */
export function eyeDimensions(g: Graph): EyeDimension[] {
  const out: EyeDimension[] = [];
  for (const l of g.legs) {
    const { A, B, ux, uy } = legGeometry(g, l);
    for (const which of ["a", "b"] as const) {
      const e = which === "a" ? l.endA : l.endB;
      if (e.term !== "soft-eye" || !e.eyeSize) continue;
      // in from the leg's end along the leg: past any fitting through the eye to its tip, then the eye's length
      const [p, dir] = which === "a" ? [A, 1] : [B, -1];
      const at = (k: number) => ({ x: p.x + ux * k * dir, y: p.y + uy * k * dir });
      out.push({ leg: l.id, which, text: `${e.eyeSize}mm`, from: at(FIT_LEN[e.fitting]), to: at(FIT_LEN[e.fitting] + SOFT_EYE_LEN) });
    }
  }
  return out;
}

/** The side of a leg away from the middle of the drawing (above a level leg), as a unit normal: where its dimensions go. */
export function outward(from: Pt, to: Pt, cx: number): Pt {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / len, uy = (to.y - from.y) / len;
  const midX = (from.x + to.x) / 2;
  const away = Math.abs(uy) > 0.3 ? Math.sign(-uy) !== Math.sign(midX - cx || -1) : ux > 0;
  return away ? { x: uy, y: -ux } : { x: -uy, y: ux };
}
/** One look for every dimension: the gap before an extension line starts, how far it runs past the dimension line, the arrowheads. */
export const DIM = { GAP: 6, PAST: 5, AH: 9, AW: 3.5 };
/**
 * How far a length's line runs on past its extension lines: 0, or for one too short to hold both arrowheads, the line
 * each stands on outside them, pointing in.
 */
export const dimTail = (d: { from: Pt; to: Pt }) => (Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y) < 2 * DIM.AH + 4 ? DIM.AH + 8 : 0);
/** Half an eye's size as printed (where the lettering is largest), measured along the unit direction v: it has a tight spot. */
const printedHalf = (text: string, v: Pt) => (Math.abs(v.x) * (text.length * 14 + 10) + Math.abs(v.y) * 30) / 2;
/** How far out a leg's length dimension sits; further when an eye dimension sits under it; just clear of its eyes on an inner leg. */
const LENGTH_OFF = 34, LENGTH_OFF_OVER_EYE = 56, LENGTH_OFF_INNER = 18;
/** Where a length's dimension line goes: `off` from its leg towards `n`, from `a` to `b`. An inner leg's is on its other side when it has eye dimensions. */
export function lengthLine(d: LengthDimension, eyes: EyeDimension[], cx: number) {
  const over = eyes.some((e) => d.legs.includes(e.leg)), inner = d.kind === "inner";
  const o = outward(d.from, d.to, cx), n = inner && over ? { x: -o.x, y: -o.y } : o;
  const off = inner ? LENGTH_OFF_INNER : over ? LENGTH_OFF_OVER_EYE : LENGTH_OFF;
  const at = (p: Pt) => ({ x: p.x + n.x * off, y: p.y + n.y * off });
  return { n, off, a: at(d.from), b: at(d.to) };
}

/** How far out an eye's dimension line sits: closer in than the length. */
export const EYE_OFF = 14;
/** The room an eye's size takes, as printed: just outside its line, in from the tip so it clears the length's extension line. */
export function eyeBox(d: EyeDimension, n: Pt) {
  const len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y) || 1;
  const u = { x: (d.to.x - d.from.x) / len, y: (d.to.y - d.from.y) / len };
  const across = EYE_OFF + 4 + printedHalf(d.text, n), along = 6 + printedHalf(d.text, u);
  const x = d.from.x + u.x * along + n.x * across, y = d.from.y + u.y * along + n.y * across;
  const w = d.text.length * 14 + 10;
  return { l: x - w / 2, r: x + w / 2, t: y - 15, b: y + 15 };
}
