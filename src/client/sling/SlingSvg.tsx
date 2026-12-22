// Draws a sling graph as a line drawing, like the paper FW. Read-only drawings crop to what is drawn.
import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type Ref } from "react";
import { anchorPoint, CLUTCH_LEN, endReach, FIT_LEN, FITTING_LABEL, fittingName, fittingShape, gradeText, TERM_LEN, type End, type FittingKind, type Graph, type GNode, type Leg, type TermKind } from "../../shared/sling";
import type { Shape } from "../../shared/parts";

import { parseMetres, stretchEnd, type LengthHandle, type Target } from "../../shared/custom";
export type { Target };

// The part drawings. One look throughout: shapes like the real hardware (the catalogue pictures in
// docs/source/spreadsheet-images), kept as plain as the workshop's own shorthand (a triangle for a thimble eye,
// an Ω for a shackle). One stroke weight, no fill or shading, black and white. A 4-sling A4 FW prints them at about
// 0.1 mm per unit, so nothing here is finer than a few units. Each part keeps its own fixed footprint (TERM_LEN,
// FIT_LEN and the masterlink attach points) so legs and labels never move when a drawing changes.
// See them all at /?parts (PartSheet.tsx).

/** The pressed sleeve that closes an eye, from x to x + FERRULE_LEN. */
const FERRULE_LEN = 12;
const Ferrule = ({ x }: { x: number }) => <rect x={x} y={-5} width={FERRULE_LEN} height={10} rx={2} />;
/** A thimble: straight sides from the rope to a round end at x = 0 (the workshop draws it as a triangle). */
const THIMBLE = "M-28 0 L-10 -10 C-3 -10.5 0 -5.5 0 0 C0 5.5 -3 10.5 -10 10 Z";
/** A spelter socket's basket, narrow where the rope goes in. */
const basket = (to: number) => `M-38 -4 L${to} -8 L${to} 8 L-38 4 Z`;

/**
 * A clipped eye's clips across the rope and its doubled-back tail, evenly along x = -60 to -32. As many as it takes,
 * up to 5 drawn (more would run together); the materials list has the count.
 */
function ClipMarks({ count }: { count: number }) {
  const n = Math.min(5, Math.max(1, count));
  const xs = Array.from({ length: n }, (_, i) => (n === 1 ? -46 : -58 + (i * 24) / (n - 1)));
  // each a U-bolt over the rope and tail, on its saddle (docs/source/spreadsheet-images/wire-rope-clip.png)
  return <g>{xs.map((x) => <g key={x}><path d={`M${x - 2} 7 L${x - 2} -3 C${x - 2} -6 ${x + 2} -6 ${x + 2} -3 L${x + 2} 7`} /><rect x={x - 3} y={7} width={6} height={3} /></g>)}</g>;
}

export function TermGlyph({ kind, clips = 3 }: { kind: TermKind; clips?: number }) {
  // Drawn from x = -len (leg side) to x = 0 (outer end).
  switch (kind) {
    case "clipped-eye":
      // a thimble eye with no ferrule: the tail runs back along the rope, held by clips
      return <g><line x1={-62} y1={0} x2={-28} y2={0} className="pd-rope" /><path d="M-62 4 L-20 4" className="pd-rope" /><path d={THIMBLE} /><path d="M-21 0 L-10 -5.5 C-6 -5.5 -4 -3 -4 0 C-4 3 -6 5.5 -10 5.5 Z" /><ClipMarks count={clips} /></g>;
    case "thimble-eye":
      // the rope wraps a grooved thimble: an outline with the groove inside
      return <g><Ferrule x={-40} /><path d={THIMBLE} /><path d="M-21 0 L-10 -5.5 C-6 -5.5 -4 -3 -4 0 C-4 3 -6 5.5 -10 5.5 Z" /></g>;
    case "soft-eye":
      // the rope itself bent back into a long open eye, no thimble
      return <g><Ferrule x={-56} /><path d="M-44 -3 C-34 -10 -10 -11 -3 -7 C1 -4.5 1 4.5 -3 7 C-10 11 -34 10 -44 3" className="pd-rope" /></g>;
    case "solid-thimble":
      // a solid thimble: the same outline with a round hole for the pin
      return <g><Ferrule x={-40} /><path d={THIMBLE} /><circle cx={-9} cy={0} r={4.5} /></g>;
    case "closed-socket":
      // the basket, then a closed eye with its hole
      return <g><path d={basket(-20)} /><path d="M-20 -8 L-11 -8 C-4 -8 0 -4.5 0 0 C0 4.5 -4 8 -11 8 L-20 8" /><ellipse cx={-10} cy={0} rx={4.5} ry={3.5} /></g>;
    case "open-socket":
      // the basket, then two jaws with a pin across
      return <g><path d={basket(-22)} /><path d="M-22 -8 L-3 -8 L-3 -4 L-22 -4 M-22 8 L-3 8 L-3 4 L-22 4" /><path d="M-7 -12.5 L-7 12.5 M-10 -12.5 L-4 -12.5" /></g>;
    case "fused-tapered":
      // the rope end fused and ground to a point
      return <path d="M-22 -3.5 L-9 -3.5 L0 0 L-9 3.5 L-22 3.5 Z" />;
    case "seizing":
      // wire wrapped round the cut end
      return <g><line x1={-12} y1={0} x2={0} y2={0} className="pd-rope" /><path d="M-12 -5 L-10 5 M-8 -5 L-6 5 M-4 -5 L-2 5" /></g>;
    case "stopper":
      // a sleeve pressed on the rope end
      return <g><rect x={-14} y={-6} width={14} height={12} rx={2.5} /><path d="M-4 -6 L-4 6" /></g>;
    default:
      return null;
  }
}

/** A hook's shank from x to 24, then its bowl, open towards the leg like the real thing. */
const Bowl = ({ from }: { from: number }) => (
  <g>
    <path d={`M${from} -3 L24 -3 C37 -3 45 4 45 13 C45 21 39 25 32 24 C27 23 24.5 19 25 14`} />
    <path d={`M${from} 3 L24 3 C33 3 39 7 39 13 C39 17 36 19 33 18.5 C30.5 18 29.5 16 29.5 14`} />
    <path d="M25 14 L29.5 14" />
    {/* the safety latch across the throat */}
    <path d="M21 3 L26.5 13" />
  </g>
);
/**
 * A clevis: square jaws open towards the leg, and a long pin through them with its head, like a shackle's. The pin
 * stands well clear of the jaws so the cross still shows at print size: that's what tells a clevis from an eye.
 */
const Clevis = () => <g><path d="M0 -8 L12 -8 L12 8 L0 8" /><path d="M3.5 -13 L3.5 13" /><circle cx={3.5} cy={-14.5} r={2} /></g>;

/**
 * A fitting, drawn from x = 0 (joins the leg) outwards. A shackle or hook takes its shape from its type (#54): `shape`,
 * else the part's usual one (an old FW's eye, clevis or grab hook keeps its own).
 */
export function FittingGlyph({ kind, shape }: { kind: FittingKind; shape?: Shape }) {
  switch (kind) {
    case "none":
      return null;
    case "hammerlock":
      // one solid link (two halves that close on each other) with an eye at each end, and the pin that joins the
      // halves as a bar right across the middle, standing out past both sides (docs/source/spreadsheet-images/hammerlock.png)
      return <g><rect x={0} y={-8.5} width={22} height={17} rx={7} /><rect x={2.5} y={-4} width={6} height={8} rx={3} /><rect x={13.5} y={-4} width={6} height={8} rx={3} /><rect x={9.5} y={-12} width={3} height={24} rx={1} /></g>;
    case "link":
      return <rect x={0} y={-5.5} width={18} height={11} rx={5.5} />;
    default:
      return <ShapeGlyph shape={shape ?? fittingShape({ fitting: kind })} />;
  }
}

/** A shackle or hook by its shape. SP and B/N shackles look the same: the type's name says which. */
function ShapeGlyph({ shape }: { shape?: Shape }) {
  switch (shape) {
    // Hooks differ by what joins them to the leg (an eye, a clevis or a swivel) and the grab hook by its body too, each
    // in its outline rather than in small inner detail, so the four still differ at print size.
    case "eye":
      // a large round eye, with its hole
      return <g><circle cx={7} cy={0} r={7} /><circle cx={7} cy={0} r={3} /><Bowl from={14} /></g>;
    case "clevis":
      return <g><Clevis /><Bowl from={12} /></g>;
    case "swivel":
      // a small eye, then a swivel barrel much fatter than the shank (the eye turns on it), then the bowl
      return <g><circle cx={4} cy={0} r={4} /><rect x={8} y={-7} width={13} height={14} rx={3} /><path d="M14.5 -7 L14.5 7" /><Bowl from={21} /></g>;
    case "grab":
      // a clevis, then a squared body with a narrow straight slot that grips one chain link edge-on: no round bowl,
      // no latch, and shorter than the other hooks
      return <g><Clevis /><path d="M12 -4 L33 -4 C37.5 -4 40 -1.5 40 3 L40 12 C40 15.5 37.5 18 34 18 L20 18 L20 10 L32 10 C33.5 10 34 9.5 34 8.5 L34 5.5 C34 4.5 33.5 4 32 4 L12 4" /></g>;
    case "bow":
      // the workshop's Ω: a round bow, wider than its pin, on a straight pin
      return <g><path d="M3 -7 L11 -7 C13 -11.5 18 -14 24 -14 C31 -14 34 -7.5 34 0 C34 7.5 31 14 24 14 C18 14 13 11.5 11 7 L3 7" /><path d="M3 -12 L3 12" /><circle cx={3} cy={-13.5} r={2} /></g>;
    case "dee":
      // a D: straight sides as wide as the pin, round at the end
      return <g><path d="M3 -9 L22 -9 C29.5 -9 34 -5 34 0 C34 5 29.5 9 22 9 L3 9" /><path d="M3 -12 L3 12" /><circle cx={3} cy={-13.5} r={2} /></g>;
    default:
      return null;
  }
}

/** A link as the hardware looks: straight sides, round ends, drawn as a ring (outline and inner edge). */
const Ring = ({ cx, cy, w, h, deg = 0 }: { cx: number; cy: number; w: number; h: number; deg?: number }) => {
  const t = w >= 30 ? 5 : 4; // the bar's thickness
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${deg})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={w / 2} />
      <rect x={-w / 2 + t} y={-h / 2 + t} width={w - 2 * t} height={h - 2 * t} rx={w / 2 - t} />
    </g>
  );
};

export function NodeGlyph({ node }: { node: GNode }) {
  // Legs hang from the masterlink's bottom (0, 36), or from the bottom of each sub-link (±17, 72): see attachPoint.
  if (node.kind === "assembly") {
    // the master link with two sub-links hanging from it in a V, as in the catalogue picture
    // each sub-link runs from inside the master link's bottom (±8, 24) to its leg's attach point (±17, 72)
    const tilt = (Math.atan2(9, 48) * 180) / Math.PI;
    const len = Math.hypot(9, 48);
    return <g><Ring cx={0} cy={0} w={36} h={60} /><Ring cx={-12.5} cy={48} w={15} h={len} deg={tilt} /><Ring cx={12.5} cy={48} w={15} h={len} deg={-tilt} /></g>;
  }
  return <Ring cx={0} cy={0} w={40} h={72} />;
}

const short: Record<FittingKind, string> = { none: "", hammerlock: "hammerlock", link: "link", hook: "hook", "eye-hook": "eye hook", "clevis-hook": "clevis hook", "grab-hook": "grab hook", shackle: "shackle" };
/**
 * An end's fitting as labelled on the drawing, in two lines. A shackle or hook with a type (#54): the part and type,
 * then size and Type code ("Shackle Bow SP" / "4.75T Gunnebo"). Others, and an old FW's: size and part, then the code
 * ("16mm hammerlock" / "+ 3 link"), as before.
 */
function endLines(e: End, size: number, chain: boolean): [string, string] | null {
  if (e.fitting === "none") return null;
  const sz = e.fittingSize ? `${e.fittingSize}${/^\d+(\.\d+)?$/.test(e.fittingSize) ? "mm" : ""}` : "";
  if (e.variant) return [fittingName(e), [sz, e.fittingCode].filter(Boolean).join(" ")];
  const text = `${sz ? `${sz} ` : ""}${short[e.fitting]}${e.fittingCode ? ` ${e.fittingCode}` : ""}`.trim() || (chain && size ? `${size}mm` : FITTING_LABEL[e.fitting]);
  const m = text.match(/^(.*?(?:hook|shackle|hammerlock|link))\s*(.*)$/);
  return m ? [m[1]!, m[2]!] : [text, ""];
}
const oneLine = (lines: [string, string] | null) => (lines ? lines.filter(Boolean).join(" ") : "");

/** A size not picked yet (0, in Guided) is drawn as "?", like a length not entered. */
const mm = (n: number) => (n ? `${n}mm` : "?mm");
const ropeText = (l: Leg) => l.rope.material === "chain" ? `${mm(l.rope.size)} ${gradeText(l.rope.grade)} chain` : `${mm(l.rope.size)} ${l.rope.construction} ${l.rope.finish}`;

function EndText({ x, y, anchor, lines: [a, b] }: { x: number; y: number; anchor: "start" | "middle" | "end"; lines: [string, string] }) {
  // Two lines: the part, then the rest (its type code, or for a typed shackle or hook its size and code).
  return <text x={x} y={y} textAnchor={anchor} className="pd-label"><tspan x={x}>{a}</tspan>{b && <tspan x={x} dy={14} className="pd-label--quiet">{b}</tspan>}</text>;
}

/** How much of a chain leg's body a shortening clutch takes, from just below the top fitting. */
export { CLUTCH_LEN };
/**
 * A shortening clutch, drawn from x = 0 (the top fitting's side) to CLUTCH_LEN down the leg: a clevis onto the chain
 * above, then the body with its pocket, a chain link caught edge-on in it.
 */
export function ClutchGlyph() {
  return (
    <g>
      <path d="M0 -7 L8 -7 L8 7 L0 7" /><path d="M2.5 -10 L2.5 10" />
      <path d="M8 -6 L19 -9 C24 -9 26 -5 26 0 C26 5 24 9 19 9 L8 6 Z" />
      <rect x={13} y={-1.6} width={10} height={3.2} rx={1.6} />
    </g>
  );
}

export function ChainBody({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  // Links alternate face-on (a ring, like the Link fitting) and edge-on (a bar), overlapping as real chain does.
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.floor(len / 13));
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n;
        const cx = x1 + (x2 - x1) * t, cy = y1 + (y2 - y1) * t;
        return i % 2
          ? <rect key={i} x={cx - 8.5} y={cy - 1.6} width={17} height={3.2} rx={1.6} transform={`rotate(${ang} ${cx} ${cy})`} />
          : <rect key={i} x={cx - 8.5} y={cy - 5} width={17} height={10} rx={5} transform={`rotate(${ang} ${cx} ${cy})`} />;
      })}
    </g>
  );
}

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

type Pt = { x: number; y: number };
/** One length dimension on the drawing: the legs it stands for, its text, and the two points it measures between. */
/** An inner leg among mixed lengths gets a label instead: its dimension would cross the outer leg near the masterlink. */
export type LengthDimension = { legs: string[]; text: string; kind: "dimension" | "label"; from: Pt; to: Pt };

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
    // Legs on one masterlink, all one length, share one dimension on the outer left leg. Otherwise each leg gets its own.
    const shared = !apart && set.length > 1 && set.every((m) => m.length === l.length);
    if (shared) out.push({ ...measure(g, outerLeft(g, set)), legs: set.map((s) => s.id), kind: "dimension" });
    else {
      const outer = set.length > 2 ? [outerLeft(g, set), outerRight(g, set)] : set;
      for (const m of set) out.push({ ...measure(g, m), legs: [m.id], kind: outer.includes(m) ? "dimension" : "label" });
    }
    set.forEach((m) => done.add(m.id));
  }
  return out;
}

/** How far left or right a leg's far (free) end lies. */
function farX(g: Graph, l: Leg) { const { A, B } = legGeometry(g, l); return "node" in l.a ? B.x : A.x; }
const outerLeft = (g: Graph, legs: Leg[]) => legs.reduce((a, b) => (farX(g, b) < farX(g, a) ? b : a));
const outerRight = (g: Graph, legs: Leg[]) => legs.reduce((a, b) => (farX(g, b) > farX(g, a) ? b : a));

function measure(g: Graph, l: Leg): Omit<LengthDimension, "legs" | "kind"> {
  const { A, B, ux, uy } = legGeometry(g, l);
  // Wire rope is measured eye tip to eye tip: a fitting beyond the termination is left out.
  // Chain is measured with its fittings, to the tip of the hook.
  const wire = l.rope.material === "wire";
  const inA = wire ? FIT_LEN[l.endA.fitting] : 0, inB = wire ? FIT_LEN[l.endB.fitting] : 0;
  const from = { x: A.x + ux * inA, y: A.y + uy * inA };
  const to = { x: B.x - ux * inB, y: B.y - uy * inB };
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

/** The typing box's size (as .pd-len__box in sling.css), and the room it keeps from the leg's parts. */
const BOX_W = 100, BOX_H = 34, BOX_CLEAR = 16;

/** A length arrow that can be taken hold of in Custom (#45): which end of the dimension, what it stretches, its name. */
type ArrowHandle = { at: "from" | "to"; h: LengthHandle; label: string };
/** Taking hold of a length arrow, with the pointer or the keyboard. */
export type LengthEvents = {
  /** `along`: the way the arrow's end of the leg points, away from its fixed end, as a unit vector. */
  down: (e: RPointerEvent, h: LengthHandle, along: Pt) => void;
  key: (e: React.KeyboardEvent, h: LengthHandle) => void;
  /** A length typed onto the drawing (#69): the legs it stands for, in metres. */
  set: (legs: string[], metres: number) => void;
};

/**
 * A length's text, and in Custom a button: clicking it (or Enter on it) opens a box in its place to type the length
 * in, like editing a dimension in a CAD program (#69). Enter or clicking away sets it; Esc leaves it as it was.
 */
function LengthText({ at, d, events, name, n, clear }: {
  at: Pt; d: LengthDimension; events?: LengthEvents; name: string;
  /** The side away from the leg, as a unit normal, and how far `at` is from the leg: the box moves out past the leg. */
  n: Pt; clear: number;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  // set once the box is done with, so the blur as it goes away doesn't act a second time
  const over = useRef(false);
  const text = <text x={at.x} y={at.y + 5.5} textAnchor="middle" className="pd-len">{d.text}</text>;
  if (!events) return text;
  const open = () => { over.current = false; setWrong(false); setTyping(d.text === "? m" ? "" : d.text.replace(/\s*m$/, "")); };
  const close = () => { over.current = true; setTyping(null); setWrong(false); };
  const commit = (value: string) => {
    const m = parseMetres(value);
    if (m === null) { setWrong(true); return false; }
    close();
    events.set(d.legs, m);
    return true;
  };
  if (typing === null) {
    const tw = d.text.length * 9 + 14;
    return (
      <g className="pd-len__btn" role="button" tabIndex={0} aria-label={`${name} ${d.text}: type a length`} style={{ cursor: "text" }}
        onPointerDown={(e) => e.stopPropagation()} onClick={open}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); open(); } }}>
        <rect x={at.x - tw / 2} y={at.y - 12} width={tw} height={24} rx={4} className="pd-hit" />
        {text}
      </g>
    );
  }
  // room round the box for its border and, under it, the message; only the box itself takes the pointer
  const W = 260, H = 64;
  // the box (BOX_W by BOX_H, wider than the text) is pushed out along the normal until it stands clear of the leg
  const reach = Math.abs(n.x) * BOX_W / 2 + Math.abs(n.y) * BOX_H / 2;
  const push = Math.max(0, reach + BOX_CLEAR - clear);
  const c = { x: at.x + n.x * push, y: at.y + n.y * push };
  return (
    <foreignObject x={c.x - W / 2} y={c.y - 17} width={W} height={H} className="pd-len__edit">
      <div className="pd-len__box" onPointerDown={(e) => e.stopPropagation()}>
        <input autoFocus aria-label={`${name}, metres`} aria-invalid={wrong || undefined} inputMode="decimal" value={typing}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => { setTyping(e.target.value); setWrong(false); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); commit(typing); }
            else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
            e.stopPropagation(); // Delete and Ctrl+Z here edit the text, not the drawing
          }}
          onBlur={() => { if (!over.current && !commit(typing)) close(); }} />
        <span className="pd-len__unit" aria-hidden="true">m</span>
        {wrong && <span className="pd-len__err" role="alert">Type a length in metres, e.g. 2.5</span>}
      </div>
    </foreignObject>
  );
}

/**
 * The arrows of a dimension that change its length. On a masterlink only the free end's arrow: the top stays on the
 * masterlink. On a free leg, either one.
 */
function arrowHandles(g: Graph, d: LengthDimension): ArrowHandle[] {
  const legs = d.legs.map((id) => g.legs.find((l) => l.id === id)).filter((l): l is Leg => !!l);
  const drawnOn = legs.length > 1 ? outerLeft(g, legs) : legs[0];
  if (!drawnOn) return [];
  const legNo = (l: Leg) => g.legs.indexOf(l) + 1;
  const arrowAt = (which: "a" | "b") => (which === "a" ? "from" : "to");
  if ("node" in drawnOn.a || "node" in drawnOn.b) {
    const which = stretchEnd(drawnOn, "b");
    if (!which) return []; // hung between two masterlinks: its length is typed
    const label = legs.length === 1 ? `Leg ${legNo(drawnOn)} length` : legs.length === g.legs.length ? "Every leg's length" : `Length of legs ${legs.map(legNo).join(", ")}`;
    return [{ at: arrowAt(which), h: { legs: d.legs, which }, label }];
  }
  return (["a", "b"] as const).map((w) => ({ at: arrowAt(w), h: { legs: d.legs, which: w }, label: `Leg ${legNo(drawnOn)} length, ${w === "a" ? "top" : "bottom"} end` }));
}

/** What a length stands for, in words: "Leg 2 length", "Every leg's length", "Length of legs 1, 3". */
function lengthName(g: Graph, ids: string[]) {
  const nos = ids.map((id) => g.legs.findIndex((l) => l.id === id) + 1);
  return nos.length === 1 ? `Leg ${nos[0]} length` : nos.length === g.legs.length ? "Every leg's length" : `Length of legs ${nos.join(", ")}`;
}

/** A length arrow's handle as one string: which legs it stretches and from which end. */
export const lengthKey = (h: LengthHandle) => `${h.legs.join(" ")}|${h.which}`;

/** The pointer for dragging along a line at this angle. */
function resizeCursor(ux: number, uy: number) {
  if (Math.abs(ux) > 0.92) return "ew-resize";
  if (Math.abs(uy) > 0.92) return "ns-resize";
  return ux * uy > 0 ? "nwse-resize" : "nesw-resize";
}

/** The side of a leg away from the middle of the drawing (above a level leg), as a unit normal: where its dimensions go. */
function outward(from: Pt, to: Pt, cx: number): Pt {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / len, uy = (to.y - from.y) / len;
  const midX = (from.x + to.x) / 2;
  const away = Math.abs(uy) > 0.3 ? Math.sign(-uy) !== Math.sign(midX - cx || -1) : ux > 0;
  return away ? { x: uy, y: -ux } : { x: -uy, y: ux };
}
/** One look for every dimension: the gap before an extension line starts, how far it runs past the dimension line, the arrowheads. */
const DIM = { GAP: 6, PAST: 5, AH: 9, AW: 3.5 };
/** An arrowhead with its tip at `tip`, pointing back along `u` (dir 1) or along it (dir -1). */
const arrowPath = (tip: Pt, u: Pt, n: Pt, dir: 1 | -1) => {
  const bx = tip.x + u.x * DIM.AH * dir, by = tip.y + u.y * DIM.AH * dir;
  return `M${tip.x} ${tip.y} L${bx + n.x * DIM.AW} ${by + n.y * DIM.AW} L${bx - n.x * DIM.AW} ${by - n.y * DIM.AW} Z`;
};
/** Half the level text's box (about 9 per character, 18 high, on screen), measured along the unit direction v. */
const textHalf = (text: string, v: Pt, perChar = 9, high = 18) => Math.abs(v.x) * (text.length * perChar + 10) / 2 + Math.abs(v.y) * high / 2;
/** The text's box as printed, where the lettering is larger: what an eye's size has to clear in its tight spot. */
const printedHalf = (text: string, v: Pt) => textHalf(text, v, 14, 30);
/** How far out a leg's length dimension sits; further when an eye dimension sits under it. */
const LENGTH_OFF = 34, LENGTH_OFF_OVER_EYE = 56;

/**
 * A soft eye's size, as a short dimension on the leg's outer side, closer in than the length (#51). Too short to
 * break for its text, so the size sits just outside the line, in from the tip so it clears the length's extension line.
 */
function EyeDim({ d, n }: { d: EyeDimension; n: Pt }) {
  const OFF = 14;
  const len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y) || 1;
  const u = { x: (d.to.x - d.from.x) / len, y: (d.to.y - d.from.y) / len };
  const at = (p: Pt, k: number) => ({ x: p.x + n.x * k, y: p.y + n.y * k });
  const a = at(d.from, OFF), b = at(d.to, OFF);
  const ext = (q: Pt) => { const s = at(q, DIM.GAP), e = at(q, OFF + DIM.PAST); return <line className="pd-dim__ext" x1={s.x} y1={s.y} x2={e.x} y2={e.y} />; };
  const across = OFF + 4 + printedHalf(d.text, n), along = 6 + printedHalf(d.text, u);
  const c = { x: d.from.x + u.x * along + n.x * across, y: d.from.y + u.y * along + n.y * across };
  return (
    <g className="pd-dim" role="group" aria-label={`Eye ${d.text}, ${d.which === "a" ? "top" : "bottom"} end`}>
      {ext(d.from)}{ext(d.to)}
      <line className="pd-dim__line" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <path className="pd-dim__arrow" d={arrowPath(a, u, n, 1)} />
      <path className="pd-dim__arrow" d={arrowPath(b, u, n, -1)} />
      <text x={c.x} y={c.y + 5.5} textAnchor="middle" className="pd-len">{d.text}</text>
    </g>
  );
}

/**
 * A length dimension as a technical drawing has it: extension lines from the measured points, a dimension line
 * parallel to them with an arrowhead at each end, and the length kept level in a break in the line. It sits on the
 * side away from the middle of the drawing (above a horizontal leg), clear of the parts.
 */
function Dimension({ d, cx, off = LENGTH_OFF, handles = [], value, events, name = "Length" }: { d: LengthDimension; cx: number; off?: number; handles?: ArrowHandle[]; value?: number; events?: LengthEvents; name?: string }) {
  const len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y) || 1;
  const ux = (d.to.x - d.from.x) / len, uy = (d.to.y - d.from.y) / len;
  const { x: nx, y: ny } = outward(d.from, d.to, cx);
  const { GAP, PAST, AH } = DIM;
  const at = (p: Pt, k: number) => ({ x: p.x + nx * k, y: p.y + ny * k });
  const a = at(d.from, off), b = at(d.to, off);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  // half the break: enough that the level text's box clears the slanted line
  const tw = d.text.length * 9 + 10, th = 18;
  const half = Math.min(len / 2 - AH, Math.abs(ux) * tw / 2 + Math.abs(uy) * th / 2);
  const p = (k: number) => ({ x: mid.x + ux * k, y: mid.y + uy * k });
  const arrow = (tip: Pt, dir: 1 | -1) => arrowPath(tip, { x: ux, y: uy }, { x: nx, y: ny }, dir);
  const ext = (q: Pt) => { const s = at(q, GAP), e = at(q, off + PAST); return <line className="pd-dim__ext" x1={s.x} y1={s.y} x2={e.x} y2={e.y} />; };
  const [l1, l2] = [p(-half), p(half)];
  if (d.kind === "label") {
    // beside the leg on its outer side, like the hand-drawn FWs, two-thirds of the way down: at the middle
    // it would sit next to the outer leg's dimension text, and the two would read as one pair
    const k = 8 + Math.abs(nx) * tw / 2 + Math.abs(ny) * th / 2; // the level text's box clears the leg
    const LABEL_AT = 2 / 3;
    const c = { x: d.from.x + (d.to.x - d.from.x) * LABEL_AT + nx * k, y: d.from.y + (d.to.y - d.from.y) * LABEL_AT + ny * k };
    return (
      <g className="pd-dim" role="group" aria-label={`Length ${d.text}`}>
        <LengthText at={c} d={d} events={events} name={name} n={{ x: nx, y: ny }} clear={k} />
      </g>
    );
  }
  return (
    <g className="pd-dim" role="group" aria-label={`Length ${d.text}${d.legs.length > 1 ? ", all legs" : ""}`}>
      {ext(d.from)}{ext(d.to)}
      <line className="pd-dim__line" x1={a.x} y1={a.y} x2={l1.x} y2={l1.y} />
      <line className="pd-dim__line" x1={l2.x} y1={l2.y} x2={b.x} y2={b.y} />
      {([["from", a, 1], ["to", b, -1]] as const).map(([end, tip, dir]) => {
        const path = <path className="pd-dim__arrow" d={arrow(tip, dir)} />;
        const handle = events && handles.find((x) => x.at === end);
        if (!handle) return <g key={end}>{path}</g>;
        // the same hit area as a leg end, a little in from the tip so it covers the arrowhead
        const c = { x: tip.x + ux * (AH / 2) * dir, y: tip.y + uy * (AH / 2) * dir };
        return (
          <g key={end} className="pd-dim__handle" role="slider" tabIndex={0} aria-label={handle.label}
            aria-valuemin={0.5} aria-valuenow={value || undefined} aria-valuetext={d.text}
            data-len={lengthKey(handle.h)} style={{ cursor: resizeCursor(ux, uy) }}
            onPointerDown={(e) => events.down(e, handle.h, { x: -ux * dir, y: -uy * dir })} onKeyDown={(e) => events.key(e, handle.h)}>
            <circle cx={c.x} cy={c.y} r={13} className="pd-hit" />
            {path}
          </g>
        );
      })}
      <LengthText at={mid} d={d} events={events} name={name} n={{ x: nx, y: ny }} clear={off} />
    </g>
  );
}

/** The resize cursor that points along a leg drawn at `deg`: dragging a wire stretches it along its own line. */
export function stretchCursor(deg: number): string {
  const d = ((deg % 180) + 180) % 180;
  return d < 22.5 || d >= 157.5 ? "ew-resize" : d < 67.5 ? "nwse-resize" : d < 112.5 ? "ns-resize" : "nesw-resize";
}

function EndAt({ at, dirDeg, e, onDown }: { at: { x: number; y: number }; dirDeg: number; e: End; onDown?: (ev: RPointerEvent) => void }) {
  const f = FIT_LEN[e.fitting];
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${dirDeg})`}>
      <g transform={`translate(${-f} 0)`}><TermGlyph kind={e.term} clips={e.clips?.count} /><FittingGlyph kind={e.fitting} shape={fittingShape(e)} /></g>
      {onDown && <EndHit e={e} onDown={onDown} />}
    </g>
  );
}

/**
 * What takes a click on a leg end in Custom: the whole end, its termination and its fitting, with a little to spare,
 * not just its tip. A hook's bowl hangs to one side (+y), so its area goes further that way.
 */
const HOOKS: Shape[] = ["eye", "clevis", "swivel", "grab"];
function EndHit({ e, onDown }: { e: End; onDown: (ev: RPointerEvent) => void }) {
  const hook = HOOKS.includes(fittingShape(e) as Shape);
  const x = -Math.max(endReach(e), 10) - 4, top = -16, bottom = hook ? 30 : 16;
  return <rect x={x} y={top} width={-x + 8} height={bottom - top} rx={6} className="pd-hit pd-endhit" onPointerDown={onDown} />;
}

/**
 * A fixed frame for the Guided preview, by leg count, so the drawing keeps a steady size between steps
 * instead of re-cropping as parts and labels are added. Wide enough for the longest end labels, and no wider,
 * so the labels stay as large as the pane allows. Tall enough for a length pushed out over eye dimensions (#51), so
 * keying in an eye size doesn't move the frame. Screen only.
 */
export const steadyViewBox = (legs: number) => (legs === 1 ? "40 70 640 135" : "25 15 550 510");

type Props = {
  graph: Graph;
  height?: number;
  selected?: Target | null;
  onItemDown?: (e: RPointerEvent, t: Target) => void;
  svgRef?: Ref<SVGSVGElement>;
  svgProps?: React.SVGProps<SVGSVGElement>;
  children?: ReactNode;
  empty?: ReactNode;
  viewBox?: string;
  /** Drawn under the sling and left out of its size, e.g. the edge of the drawing area. */
  backdrop?: ReactNode;
  /** In Custom, the length arrows can be taken hold of to change a length. */
  onLength?: LengthEvents;
};

export function SlingSvg({ graph, height = 480, selected, onItemDown, svgRef, svgProps, children, empty, viewBox, backdrop, onLength }: Props) {
  // Read-only drawings crop to what is drawn so the sling fills its space; the editable canvas keeps fixed coordinates.
  const fit = !onItemDown && !viewBox;
  const content = useRef<SVGGElement>(null);
  const [box, setBox] = useState<string | null>(null);
  // Once per drawing, never after every render: a crop changes the zoom, text measures slightly differently at each
  // zoom, and so measuring again after each crop may never settle (#93).
  useLayoutEffect(() => {
    const g = content.current;
    if (!fit || !g) return;
    if (typeof g.getBBox !== "function") return; // simulated DOM in tests has no layout
    let live = true;
    /** Crop to what is drawn. False if it has no size: nothing drawn, or its sling is off screen (display: none). */
    const crop = () => {
      const b = g.getBBox();
      if (!b.width || !b.height) return false;
      let w = b.width + 40, h = b.height + 32;
      // a steady shape (between 6:5 and 2:1) so the drawing doesn't jump in size as parts are added
      if (w / h < 1.2) w = h * 1.2; else if (w / h > 2) h = w / 2;
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      setBox(`${Math.floor(cx - w / 2)} ${Math.floor(cy - h / 2)} ${Math.ceil(w)} ${Math.ceil(h)}`);
      return true;
    };
    const settle = () => {
      if (!crop()) return false;
      // measured before the web font arrived: once more when it has, as the text changes size
      if (document.fonts?.status === "loading") void document.fonts.ready.then(() => { if (live) crop(); });
      return true;
    };
    let shown: ResizeObserver | undefined;
    if (!settle()) {
      setBox(null);
      // off screen: crop when it is shown, then stop watching, as the crop itself resizes the drawing
      if (typeof ResizeObserver !== "undefined") {
        shown = new ResizeObserver(() => { if (settle()) shown?.disconnect(); });
        shown.observe(g.ownerSVGElement!);
      }
    }
    return () => { live = false; shown?.disconnect(); };
  }, [fit, graph]);
  const isSel = (t: Target) => !!selected && selected.type === t.type && selected.id === t.id && (t.type !== "end" || (selected.type === "end" && selected.which === t.which));
  const legLabelSeen = new Set<string>();
  const eyes = eyeDimensions(graph);
  return (
    <svg ref={svgRef} className="pd-svg" viewBox={viewBox ?? ((fit && box) || `0 0 600 ${height + 30}`)} role="img" aria-label="Sling drawing" {...svgProps}>
      {backdrop}
      <g ref={content} className="pd-content">
      {graph.nodes.length === 0 && graph.legs.length === 0 && empty}
      {graph.nodes.map((n) => (
        <g key={n.id} transform={`translate(${n.x} ${n.y})`} className={`pd-part${isSel({ type: "node", id: n.id }) ? " is-sel" : ""}`}
          onPointerDown={onItemDown ? (e) => onItemDown(e, { type: "node", id: n.id }) : undefined}>
          <NodeGlyph node={n} />
          <rect x={-30} y={-40} width={60} height={n.kind === "assembly" ? 116 : 80} className="pd-hit" />
          {(() => {
            const hung = graph.legs.filter((l) => "node" in l.a && l.a.node === n.id);
            const first = hung[0];
            const lines = [
              `${n.size ? `${n.size}${/^\d+$/.test(n.size) ? "mm" : ""} ` : ""}${n.kind === "assembly" ? "masterlink assembly" : "masterlink"}`,
              n.code,
              first ? oneLine(endLines(first.endA, first.rope.size, first.rope.material === "chain")) : "",
              first ? `${hung.length} × ${ropeText(first)}` : "",
            ].filter(Boolean);
            return <text x={n.kind === "assembly" ? 40 : 36} y={-18} className="pd-label">{lines.map((t, k) => <tspan key={k} x={n.kind === "assembly" ? 40 : 36} dy={k ? 15 : 0} className={k ? "pd-label--quiet" : ""}>{t}</tspan>)}</text>;
          })()}
        </g>
      ))}
      {graph.legs.map((l, li) => {
        const { A, B, ux, uy, bodyA, bodyB } = legGeometry(graph, l);
        const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
        const fromNode = "node" in l.a;
        const t = fromNode ? 0.62 : 0.5;
        const mid = { x: bodyA.x + (bodyB.x - bodyA.x) * t, y: bodyA.y + (bodyB.y - bodyA.y) * t };
        const nx = -uy, ny = ux;
        const cx = graph.nodes[0]?.x ?? 300;
        // Put the length on the side away from the middle of the drawing (above for a horizontal leg).
        const side = Math.abs(nx) > 0.3 ? (Math.sign(nx) === Math.sign(mid.x - cx || -1) ? 1 : -1) : ny < 0 ? 1 : -1;
        const chain = l.rope.material === "chain";
        const rt = ropeText(l);
        const showRope = !fromNode && !legLabelSeen.has(rt);
        legLabelSeen.add(rt);
        const sel = isSel({ type: "leg", id: l.id });
        const labA = endLines(l.endA, l.rope.size, chain);
        const labB = endLines(l.endB, l.rope.size, chain);
        return (
          <g key={l.id} className={`pd-leg${sel ? " is-sel" : ""}`}>
            <g onPointerDown={onItemDown ? (e) => onItemDown(e, { type: "leg", id: l.id }) : undefined}>
              {chain ? (l.clutch ? (<>
                {/* a shortening clutch just below the top fitting, the chain carrying on below it (#56) */}
                <g transform={`translate(${bodyA.x} ${bodyA.y}) rotate(${deg})`} role="img" aria-label={`Shortening clutch, leg ${li + 1}`}><ClutchGlyph /></g>
                <ChainBody x1={bodyA.x + ux * CLUTCH_LEN} y1={bodyA.y + uy * CLUTCH_LEN} x2={bodyB.x} y2={bodyB.y} />
              </>) : <ChainBody x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} />) : <line x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} className="pd-rope" />}
              <line x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} className="pd-hit pd-hit--line" style={onItemDown && !("node" in l.a && "node" in l.b) ? { cursor: stretchCursor(deg) } : undefined} />
            </g>
            {(["a", "b"] as const).map((w) => (
              <g key={w} className={isSel({ type: "end", id: l.id, which: w }) ? "is-sel" : ""}>
                <EndAt at={w === "a" ? A : B} dirDeg={w === "a" ? deg + 180 : deg} e={w === "a" ? l.endA : l.endB}
                  onDown={onItemDown && ((e) => onItemDown(e, { type: "end", id: l.id, which: w }))} />
              </g>
            ))}
            {showRope && <text x={mid.x - nx * 18 * side} y={mid.y - ny * 18 * side + 5} textAnchor="middle" className="pd-label pd-label--quiet">{rt}</text>}
            {labB && <EndText x={B.x + ux * 10} y={B.y + uy * 10 + (Math.abs(uy) > 0.5 ? 14 + (graph.legs.length > 2 && li % 2 ? 30 : 0) : 4)} anchor={Math.abs(uy) > 0.5 ? "middle" : "start"} lines={labB} />}
            {labA && !fromNode && <EndText x={A.x - ux * 10} y={A.y - uy * 10 + 4} anchor="end" lines={labA} />}
          </g>
        );
      })}
      {eyes.map((d) => {
        const leg = graph.legs.find((l) => l.id === d.leg)!;
        const { A, B } = legGeometry(graph, leg);
        return <EyeDim key={`${d.leg}${d.which}`} d={d} n={outward(A, B, graph.nodes[0]?.x ?? 300)} />;
      })}
      {lengthDimensions(graph, !!onLength).map((d) => (
        <Dimension key={d.legs.join()} d={d} cx={graph.nodes[0]?.x ?? 300} events={onLength}
          off={d.legs.some((id) => eyes.some((e) => e.leg === id)) ? LENGTH_OFF_OVER_EYE : LENGTH_OFF}
          handles={onLength && d.kind === "dimension" ? arrowHandles(graph, d) : undefined}
          value={graph.legs.find((l) => l.id === d.legs[0])?.length} name={lengthName(graph, d.legs)} />
      ))}
      {children}
      </g>
    </svg>
  );
}
