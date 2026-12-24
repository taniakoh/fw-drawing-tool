// The labels on a sling's drawing (#96): one for each part, with an arrow to it. The wire rope's or chain's label
// stands on its length dimension, which is its arrow. Which labels there are, and where each goes; SlingSvg.tsx draws them.
import { CLUTCH_LABEL, CLUTCH_LEN, FIT_LEN, FITTING_LABEL, fittingName, fittingShape, gradeText, sized, type End, type FittingKind, type GNode, type Graph, type Leg } from "../../shared/sling";
import { DIM, dimTail, eyeBox, eyeDimensions, legGeometry, lengthDimensions, lengthOff, outward, type LengthDimension, type Pt } from "./geometry";

/** The space a part takes on the drawing: `long` along `u` and `wide` across it, about `c`. */
export type Area = { c: Pt; u: Pt; long: number; wide: number };
export type PartLabel = {
  part: "node" | "top" | "clutch" | "rope" | "bottom";
  lines: string[];
  /** The same words over more, shorter lines, each narrower than the last: for when `lines` don't fit in the frame. */
  narrower?: string[][];
  /** The legs it stands for; none for a masterlink. */
  legs: string[];
  /** The parts it names. */
  parts: Area[];
  /** How many arrows it has: one, to whichever part is easiest to reach, or one to each part; none on a dimension. */
  arrows: number;
  /** A wire rope's or chain's length dimension, which the label stands on (`kind` "dimension") or stands for ("label"). */
  dim?: LengthDimension;
};

const short: Record<FittingKind, string> = { none: "", hammerlock: "hammerlock", link: "link", hook: "hook", "eye-hook": "eye hook", "clevis-hook": "clevis hook", "grab-hook": "grab hook", shackle: "shackle" };
/**
 * An end's fitting as labelled on the drawing, in two lines. A shackle or hook with a type (#54): the part and type,
 * then size and Type code ("Shackle Bow SP" / "4.75T Gunnebo"). Others, and an old FW's: size and part, then the code
 * ("16mm hammerlock" / "+ 3 link"), as before.
 */
function endLines(e: End, size: number, chain: boolean): string[] {
  if (e.fitting === "none") return [];
  const sz = sized(e.fittingSize);
  if (e.variant) return [fittingName(e), [sz, e.fittingCode].filter(Boolean).join(" ")].filter(Boolean);
  const text = `${sz ? `${sz} ` : ""}${short[e.fitting]}${e.fittingCode ? ` ${e.fittingCode}` : ""}`.trim() || (chain && size ? `${size}mm` : FITTING_LABEL[e.fitting]);
  const m = text.match(/^(.*?(?:hook|shackle|hammerlock|link))\s*(.*)$/);
  return (m ? [m[1]!, m[2]!] : [text]).filter(Boolean);
}

const nodeLines = (n: GNode) => [`${sized(n.size)} ${n.kind === "assembly" ? "masterlink assembly" : "masterlink"}`.trim(), n.code].filter(Boolean);
/** "10mm × 2.4 mtr" and "alloy chain". A size or length not picked yet shows as "?". */
const ropeLines = (l: Leg) => [
  `${l.rope.size || "?"}mm × ${l.length || "?"} mtr`,
  l.rope.material === "chain" ? `${gradeText(l.rope.grade)} chain` : `${l.rope.construction} ${l.rope.finish}`,
];
/** A wire rope's lines made narrower (#99): the finish on its own line, then a long construction over two ("35x7 IWRC" / "Right Hand"), then the length under the size. */
function narrowerRope(l: Leg): string[][] {
  const { construction, finish, material } = l.rope;
  if (material === "chain" || !construction || !finish) return [];
  const length = ropeLines(l)[0]!, mid = construction.length / 2;
  const spaces = [...construction.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  const at = spaces[0], name = at ? [construction.slice(0, at), construction.slice(at + 1)] : [construction];
  const [size, metres] = length.split(/(?<=×) /) as [string, string];
  return [[length, construction, finish], ...(at ? [[length, ...name, finish]] : []), [size, metres, ...name, finish]];
}

/** Where along an inner leg its arrow points: far enough down that the legs have spread apart. */
const ROPE_AT = 0.6;

const along = (p: Pt, u: Pt, k: number): Pt => ({ x: p.x + u.x * k, y: p.y + u.y * k });
/** How far a fitting's drawing reaches to each side of its leg: a hook's bowl hangs to one side. */
const sides = (e: End): [number, number] => (["eye", "clevis", "swivel", "grab"].includes(fittingShape(e) ?? "") ? [-8, 25] : [-14, 14]);

function fittingArea(g: Graph, l: Leg, which: "a" | "b"): Area {
  const { A, B, ux, uy } = legGeometry(g, l);
  const e = which === "a" ? l.endA : l.endB, long = FIT_LEN[e.fitting];
  // out along the leg, the way the fitting is drawn
  const u = which === "a" ? { x: -ux, y: -uy } : { x: ux, y: uy };
  const [lo, hi] = sides(e);
  const c = along(along(which === "a" ? A : B, u, -long / 2), { x: -u.y, y: u.x }, (lo + hi) / 2);
  return { c, u, long, wide: hi - lo };
}

/** The labels a sling gets, top to bottom. `apart`, in Custom: each leg keeps its own length, as in lengthDimensions. */
export function partLabels(g: Graph, apart = false): PartLabel[] {
  const labels: PartLabel[] = g.nodes.map((n) => ({
    part: "node", lines: nodeLines(n), legs: [], arrows: 1,
    parts: [n.kind === "assembly" ? { c: { x: n.x, y: n.y }, u: { x: 0, y: 1 }, long: 60, wide: 36 } : { c: { x: n.x, y: n.y }, u: { x: 0, y: 1 }, long: 72, wide: 40 }],
  }));
  /** One label for every leg whose part here reads the same. */
  const perPart = (part: PartLabel["part"], of: (l: Leg) => { lines: string[]; area: Area } | null) => {
    const same = new Map<string, PartLabel>();
    for (const l of g.legs) {
      const p = of(l);
      if (!p?.lines.length) continue;
      const key = p.lines.join("\n"), has = same.get(key);
      if (has) { has.legs.push(l.id); has.parts.push(p.area); } else same.set(key, { part, lines: p.lines, legs: [l.id], parts: [p.area], arrows: 1 });
    }
    // a part every leg has is plain from one arrow; one that only some legs have gets an arrow to each
    for (const p of same.values()) labels.push({ ...p, arrows: p.legs.length === g.legs.length ? 1 : p.parts.length });
  };
  const fitting = (l: Leg, which: "a" | "b") => ({ lines: endLines(which === "a" ? l.endA : l.endB, l.rope.size, l.rope.material === "chain"), area: fittingArea(g, l, which) });
  perPart("top", (l) => fitting(l, "a"));
  perPart("clutch", (l) => {
    if (!l.clutch) return null;
    const { bodyA, ux, uy } = legGeometry(g, l), u = { x: ux, y: uy };
    return { lines: [`${sized(l.clutch.size)} ${CLUTCH_LABEL.toLowerCase()}`.trim()], area: { c: along(bodyA, u, CLUTCH_LEN / 2), u, long: CLUTCH_LEN, wide: 20 } };
  });
  perPart("bottom", (l) => fitting(l, "b"));
  const written = new Set<string>();
  for (const d of lengthDimensions(g, apart)) {
    const l = g.legs.find((m) => m.id === d.legs[0])!;
    const lines = ropeLines(l), key = lines.join("\n");
    // Custom's lengths are typed leg by leg, so a matching leg keeps its length there, without the size and material again
    const again = apart && written.has(key);
    written.add(key);
    const { bodyA, bodyB, ux, uy } = legGeometry(g, l);
    const on = { x: bodyA.x + (bodyB.x - bodyA.x) * ROPE_AT, y: bodyA.y + (bodyB.y - bodyA.y) * ROPE_AT };
    const arrow = d.kind === "label" && !again;
    labels.push({
      part: "rope", lines: again ? [`${l.length || "?"} mtr`] : lines, narrower: again ? [] : narrowerRope(l), legs: d.legs, dim: d, arrows: arrow ? 1 : 0,
      parts: arrow ? [{ c: on, u: { x: ux, y: uy }, long: 1, wide: l.rope.material === "chain" ? 10 : 2 }] : [],
    });
  }
  return labels;
}

export type Box = { l: number; r: number; t: number; b: number };
export type PlacedLabel = PartLabel & {
  /** Where the lettering lines up: its left, middle or right, halfway down. */
  at: Pt; anchor: "start" | "middle" | "end"; box: Box;
  /** Its arrows, each from the label to the edge of a part. */
  leaders: { from: Pt; tip: Pt }[];
};

/** How far apart a label's lines are, in letter sizes. */
export const LINE = 1.15;
/** An average letter's width in letter sizes, a little over what Poppins and Segoe UI need. */
const LETTER = 0.6;
/** Clear space kept between a label and anything else. */
const CLEAR = 5;

/** Something a label must keep off: a line with room to each side. `line`: a dimension's, which an arrow may cross at a pinch. */
type Solid = { a: Pt; b: Pt; room: number; line?: boolean };
const between = (a: Pt, b: Pt, k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
/** Whether the line from a to b comes into the box, or within `room` of its sides. */
function through(a: Pt, b: Pt, box: Box, room = 1) {
  let from = 0, to = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, box.l - room, box.r + room], [a.y, b.y - a.y, box.t - room, box.b + room]] as const) {
    if (!d) { if (p <= lo || p >= hi) return false; continue; }
    const [s, e] = d > 0 ? [(lo - p) / d, (hi - p) / d] : [(hi - p) / d, (lo - p) / d];
    from = Math.max(from, s); to = Math.min(to, e);
    if (from >= to) return false;
  }
  return true;
}
const areaSolid = (p: Area): Solid => ({ a: along(p.c, p.u, -p.long / 2), b: along(p.c, p.u, p.long / 2), room: p.wide / 2 });
const touch = (a: Box, b: Box) => a.l < b.r + CLEAR && a.r > b.l - CLEAR && a.t < b.b + CLEAR && a.b > b.t - CLEAR;
const turn = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);

const boxOf = (at: Pt, anchor: PlacedLabel["anchor"], w: number, h: number): Box => {
  const l = anchor === "start" ? at.x : anchor === "end" ? at.x - w : at.x - w / 2;
  return { l, r: l + w, t: at.y - h / 2, b: at.y + h / 2 };
};
/** Where an arrow from `from` to the middle of a part meets the part's edge, just short of it. */
function edge(p: Area, from: Pt): Pt {
  const d = Math.hypot(from.x - p.c.x, from.y - p.c.y) || 1, v = { x: (from.x - p.c.x) / d, y: (from.y - p.c.y) / d };
  const k = Math.min(p.long / 2 / (Math.abs(v.x * p.u.x + v.y * p.u.y) || 1e-9), p.wide / 2 / (Math.abs(v.x * p.u.y - v.y * p.u.x) || 1e-9));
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
/** What each narrower wrapping of a label costs: worth it to stay in the frame or to save an arrow a crossing, not just to be nearer. */
const WRAP = 60;

/**
 * Places a sling's labels. A rope's stands outside its dimension line; the others go close to their part, clear of
 * the parts, the dimensions and each other, with the shortest arrow that crosses least. `size` is the lettering's,
 * in drawing units. `within`: a frame to stay inside where there is room, over more lines if that is what it takes.
 */
export function placeLabels(g: Graph, opts: PlaceOptions): PlacedLabel[] {
  const { within } = opts;
  let placed = placeAll(g, opts, 0);
  if (!within) return placed;
  // Each label takes its best place in turn, so a wide one can use up the room the next needs. When that pushes one out of
  // the frame, all are placed again with the wide lines left out, and the drawing with the least outside is kept (#99).
  const outside = (ls: PlacedLabel[]) => ls.reduce((sum, { box: b }) => sum + Math.max(0, within.l - b.l, b.r - within.r, within.t - b.t, b.b - within.b), 0);
  const most = Math.max(0, ...placed.map((l) => l.narrower?.length ?? 0));
  for (let wrap = 1; wrap <= most && outside(placed) > 0; wrap++) {
    const again = placeAll(g, opts, wrap);
    if (outside(again) < outside(placed)) placed = again;
  }
  return placed;
}

type PlaceOptions = { size: number; apart?: boolean; within?: Box };
/** Places every label once, in turn. `wrap`: how many of each label's widest wrappings to leave out. */
function placeAll(g: Graph, { size, apart = false, within }: PlaceOptions, wrap: number): PlacedLabel[] {
  const labels = partLabels(g, apart);
  const cx = g.nodes[0]?.x ?? 300;
  const solids: Solid[] = g.nodes.map((n) => ({ a: { x: n.x, y: n.y - 16 }, b: { x: n.x, y: n.y + (n.kind === "assembly" ? 56 : 16) }, room: 22 }));
  for (const l of g.legs) {
    const { A, B, bodyA, bodyB } = legGeometry(g, l);
    // the rope or chain is thin; its ends, with their eyes and fittings, are not
    solids.push({ a: A, b: B, room: legRoom(l) }, { a: A, b: bodyA, room: 14 }, { a: bodyB, b: B, room: 14 });
    for (const w of ["a", "b"] as const) if ((w === "a" ? l.endA : l.endB).fitting !== "none") solids.push(areaSolid(fittingArea(g, l, w)));
  }
  const rings: Box[] = g.nodes.map((n) => ({ l: n.x - 18, r: n.x + 18, t: n.y - 36, b: n.y + (n.kind === "assembly" ? 64 : 32) }));
  const taken: Box[] = [];
  const eyes = eyeDimensions(g);
  for (const e of eyes) taken.push(eyeBox(e, outward(e.from, e.to, cx)));

  const sizeOf = (lines: string[]) => ({ w: Math.max(...lines.map((t) => t.length)) * size * LETTER, h: lines.length * size * LINE });
  const free = (b: Box) => !taken.some((t) => touch(b, t)) && !solids.some((s) => through(s.a, s.b, b, s.room));
  const inside = (b: Box) => !within || (b.l >= within.l && b.r <= within.r && b.t >= within.t && b.b <= within.b);
  /** A label's lines to try, widest first: narrower ones only where there is a frame to fit. */
  const ways = (label: PartLabel) => {
    const all = [label.lines, ...(within ? label.narrower ?? [] : [])];
    return all.slice(Math.min(wrap, all.length - 1));
  };
  const out = new Map<PartLabel, PlacedLabel>();
  const put = (p: PlacedLabel, of: PartLabel) => { out.set(of, p); taken.push(p.box); };

  // the dimension lines first, then their labels, as every other label has to keep off them
  const dims = labels.filter((l) => l.dim?.kind === "dimension").map((label) => {
    const d = label.dim!, n = outward(d.from, d.to, cx), off = lengthOff(d, eyes);
    const a = along(d.from, n, off), b = along(d.to, n, off);
    const tail = dimTail(d), dl = Math.hypot(b.x - a.x, b.y - a.y) || 1, du = { x: (b.x - a.x) / dl, y: (b.y - a.y) / dl };
    solids.push({ a: along(a, du, -tail), b: along(b, du, tail), room: tail ? 4 : 3, line: true });
    for (const [p, q] of [[d.from, a], [d.to, b]] as const) solids.push({ a: p, b: along(q, n, DIM.PAST), room: 2, line: true });
    return { label, n, a, b };
  });
  for (const { label, n, a, b } of dims) {
    // over a level line it reads on one line; beside a slanted one it stands off by as much as the slant needs
    const level = Math.abs(n.y) > 0.8;
    const anchor = level ? "middle" : n.x < 0 ? "end" : "start";
    const spot = (lines: string[], k: number, more: number) => {
      const { w, h } = sizeOf(lines);
      const m = between(a, b, k);
      const at = level ? { x: m.x, y: m.y + Math.sign(n.y) * (h / 2 + 8 + more) } : { x: m.x + Math.sign(n.x) * (14 + (Math.abs(n.y / n.x) * h) / 2 + more), y: m.y };
      return { lines, at, box: boxOf(at, anchor, w, h) };
    };
    const spots = (level ? [[label.lines.join(" ")]] : ways(label)).flatMap((lines) =>
      [0, 14, 40, 80, 140].flatMap((more) => [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((k) => spot(lines, k, more))));
    const s = spots.find((q) => free(q.box) && inside(q.box)) ?? spots.find((q) => free(q.box));
    if (s) put({ ...label, ...s, anchor, leaders: [] }, label);
  }

  // a length beside its own leg has the fewest places to go, so those are placed before the labels with arrows
  for (const label of [...labels].sort((p, q) => Math.min(p.arrows, 1) - Math.min(q.arrows, 1))) {
    if (out.has(label)) continue;
    let best: { cost: number; p: PlacedLabel } | null = null;
    for (const [i, lines] of ways(label).entries()) {
      const { w, h } = sizeOf(lines);
      // a length with no arrow of its own goes beside its leg; the rest are tried round each of their parts
      const beside = !label.arrows && label.dim ? besideLeg(label.dim, legRoom(g.legs.find((l) => l.id === label.legs[0])!), cx, w, h) : [];
      for (const { at, anchor, cost } of beside) {
        const box = boxOf(at, anchor, w, h);
        const c = cost + i * WRAP + (inside(box) ? 0 : 1000);
        if ((!best || c < best.cost) && free(box)) best = { cost: c, p: { ...label, lines, at, anchor, box, leaders: [] } };
      }
      for (const part of label.parts) for (const v of WAYS) for (let d = NEAR; d <= FAR && !(best && d > best.cost); d += STEP) {
        const from = along(edge(part, along(part.c, v, 1000)), v, d);
        const anchor = v.x > 0.3 ? "start" : v.x < -0.3 ? "end" : "middle";
        const at = anchor === "middle" ? { x: from.x, y: from.y + Math.sign(v.y) * (h / 2 + 3) } : { x: from.x + (anchor === "start" ? 4 : -4), y: from.y };
        const box = boxOf(at, anchor, w, h);
        let cost = d + Math.abs(v.y) * 12 + (v.x < 0 ? 8 : 0) + i * WRAP + (inside(box) ? 0 : 1000);
        if ((best && cost >= best.cost) || !free(box)) continue;
        const leaders = (label.arrows > 1 ? label.parts : [part]).map((q) => { const f = leave(box, q.c); return { from: f, tip: edge(q, f) }; });
        const placed = [...out.values()];
        if (placed.some((o) => o.leaders.some((m) => through(m.from, m.tip, box))) || leaders.some((m) => taken.some((t) => through(m.from, m.tip, t)) || through(m.from, m.tip, box))) continue;
        cost += leaders.reduce((sum, m) => sum + Math.hypot(m.from.x - m.tip.x, m.from.y - m.tip.y), 0) - d;
        for (const m of leaders) {
          if (label.part !== "node") cost += 200 * rings.filter((r) => through(m.from, m.tip, r, 0)).length;
          for (const s of solids) if (cross(m.from, m.tip, s.a, s.b)) cost += s.line ? 25 : 120;
          for (const o of placed) for (const q of o.leaders) if (cross(m.from, m.tip, q.from, q.tip)) cost += 200;
        }
        if (!best || cost < best.cost) best = { cost, p: { ...label, lines, at, anchor, box, leaders } };
      }
    }
    if (best) put(best.p, label);
  }

  // nowhere clear by the part, on a very crowded Custom drawing: stacked to the right of everything
  const right = Math.max(0, ...solids.flatMap((s) => [s.a.x + s.room, s.b.x + s.room]), ...taken.map((t) => t.r)) + 30;
  let y = Math.min(...solids.map((s) => Math.min(s.a.y, s.b.y)));
  for (const label of labels) {
    if (out.has(label)) continue;
    const { w, h } = sizeOf(label.lines), at = { x: right, y: y + h / 2 }, box = boxOf(at, "start", w, h);
    y += h + 2 * CLEAR;
    out.set(label, { ...label, at, anchor: "start", box, leaders: label.parts.slice(0, label.arrows).map((q) => { const f = { x: right - 4, y: at.y }; return { from: f, tip: edge(q, f) }; }) });
  }
  return labels.map((l) => out.get(l)!);
}

/** Places for a length beside its leg, from two-thirds of the way down, on either side: the outer side first. */
function besideLeg(d: LengthDimension, room: number, cx: number, w: number, h: number) {
  const n = outward(d.from, d.to, cx);
  return [n, { x: -n.x, y: -n.y }].flatMap((v, side) => [0.67, 0.64, 0.7, 0.61, 0.73, 0.58, 0.76, 0.55, 0.8, 0.5, 0.85, 0.45, 0.35].flatMap((k, i) => [0, 12, 30, 60].map((more, j) => ({
    at: along(between(d.from, d.to, k), v, room + CLEAR + 1 + (Math.abs(v.x) * w + Math.abs(v.y) * h) / 2 + more), anchor: "middle" as const, cost: side * 100 + i * 5 + j * 60,
  }))));
}
