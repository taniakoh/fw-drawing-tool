// PROTOTYPE, throwaway (#96): how should part labels sit on the drawing? Never merge to main.
// Three layouts, switchable via ?variant=, at /?labels, on the real printed sheet and the real screen drawing.
//   A  Beside each part: every label close to its part with a short arrow; the length dimension stays.
//   B  Side columns: labels lined up in columns left and right of the sling; the length dimension stays.
//   C  Rope on the dimension: as A, but the length dimension itself carries size, length and material.
import { createContext, useContext, useEffect, useState } from "react";
import { FwPrint, printSplit } from "../print/FwPrint";
import { emptyFw, type FwData } from "../../shared/fw";
import { SAMPLES } from "../../shared/samples";
import { CLUTCH_LEN, end, FIT_LEN, gradeText, layout, SAMPLE_SPECS, type Graph, type Leg, type Spec } from "../../shared/sling";
import { endLines, eyeDimensions, LENGTH_OFF, LENGTH_OFF_OVER_EYE, legGeometry, lengthDimensions, outward, SlingSvg } from "./SlingSvg";
import "./sling.css";

export type Variant = "A" | "B" | "C";
const NAMES: Record<Variant, string> = { A: "Beside each part", B: "Side columns", C: "Rope on the dimension" };
export const LabelProto = createContext<{ v: Variant; fs: number } | null>(null);

type Pt = { x: number; y: number };
type Box = { l: number; r: number; t: number; b: number };
type Target = { p: Pt; rx: number; ry: number };
type Item = { lines: string[]; targets: Target[]; all: boolean; kind: string };
type Seg = { a: Pt; b: Pt; r: number; dim?: boolean };
type Placed = { lines: string[]; x: number; y: number; anchor: "start" | "middle" | "end"; box: Box; leaders: { from: Pt; tip: Pt }[] };

const plain = (n: string) => (/^\d+(\.\d+)?$/.test(n) ? `${n}mm` : n);
const ropeLines = (l: Leg) => {
  const s = `${l.rope.size || "?"}mm × ${l.length || "?"} mtr`;
  return l.rope.material === "chain" ? [s, `${gradeText(l.rope.grade)} chain`] : [s, `${l.rope.construction} ${l.rope.finish}`];
};

function items(g: Graph, rope: "all" | "inner"): Item[] {
  const out: Item[] = g.nodes.map((n) => ({
    kind: "node", all: true, lines: [`${plain(n.size)} ${n.kind === "assembly" ? "masterlink assembly" : "masterlink"}`.trim(), n.code].filter(Boolean),
    targets: [{ p: { x: n.x, y: n.y }, rx: n.kind === "assembly" ? 18 : 20, ry: n.kind === "assembly" ? 30 : 36 }],
  }));
  const dims = new Set(lengthDimensions(g).filter((d) => d.kind === "dimension").flatMap((d) => d.legs));
  const add = (kind: string, of: (l: Leg) => { lines: string[]; t: Target } | null) => {
    const by = new Map<string, Item>();
    let n = 0;
    for (const l of g.legs) {
      const x = of(l);
      if (!x) continue;
      n++;
      const k = x.lines.join("|");
      if (by.has(k)) by.get(k)!.targets.push(x.t); else by.set(k, { kind, all: false, lines: x.lines, targets: [x.t] });
    }
    for (const i of by.values()) out.push({ ...i, all: i.targets.length === n });
  };
  const at = (l: Leg, from: "A" | "B", k: number): Pt => { const q = legGeometry(g, l); const d = from === "A" ? 1 : -1; return { x: q[from].x + q.ux * k * d, y: q[from].y + q.uy * k * d }; };
  for (const w of ["A", "B"] as const)
    add(w, (l) => {
      const e = w === "A" ? l.endA : l.endB;
      const t = endLines(e, l.rope.size, l.rope.material === "chain");
      return t && { lines: t.filter(Boolean), t: { p: at(l, w, FIT_LEN[e.fitting] / 2), rx: 10, ry: 10 } };
    });
  add("clutch", (l) => {
    if (!l.clutch) return null;
    const { bodyA, ux, uy } = legGeometry(g, l);
    return { lines: [`${plain(l.clutch.size)} shortening clutch`], t: { p: { x: bodyA.x + ux * CLUTCH_LEN / 2, y: bodyA.y + uy * CLUTCH_LEN / 2 }, rx: 10, ry: 10 } };
  });
  add("rope", (l) => {
    if (rope === "inner" && dims.has(l.id)) return null;
    const { bodyA, bodyB } = legGeometry(g, l), k = 0.6;
    return { lines: ropeLines(l), t: { p: { x: bodyA.x + (bodyB.x - bodyA.x) * k, y: bodyA.y + (bodyB.y - bodyA.y) * k }, rx: 6, ry: 6 } };
  });
  return out;
}

const mix = (a: Pt, b: Pt, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const inBox = (p: Pt, b: Box, r: number) => p.x > b.l - r && p.x < b.r + r && p.y > b.t - r && p.y < b.b + r;
const pts = (s: { a: Pt; b: Pt }) => { const n = Math.max(1, Math.ceil(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) / 6)); return Array.from({ length: n + 1 }, (_, i) => mix(s.a, s.b, i / n)); };
const segPts = new WeakMap<Seg, Pt[]>();
const ptsOf = (s: Seg) => { let p = segPts.get(s); if (!p) segPts.set(s, (p = pts(s))); return p; };
const hits = (b: Box, s: Seg) => ptsOf(s).some((p) => inBox(p, b, s.r));
const lap = (a: Box, b: Box, g = 5) => a.l < b.r + g && a.r > b.l - g && a.t < b.b + g && a.b > b.t - g;
const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => { const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
const wide = (lines: string[], fs: number) => Math.max(...lines.map((t) => t.length)) * fs * 0.58;
const boxAt = (x: number, y: number, anchor: Placed["anchor"], w: number, h: number): Box => { const l = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2; return { l, r: l + w, t: y - h / 2, b: y + h / 2 }; };
const tipOf = (t: Target, from: Pt): Pt => { const d = Math.hypot(from.x - t.p.x, from.y - t.p.y) || 1, dx = (from.x - t.p.x) / d, dy = (from.y - t.p.y) / d; const k = 1 / Math.max(Math.abs(dx) / t.rx, Math.abs(dy) / t.ry); return { x: t.p.x + dx * (k + 2), y: t.p.y + dy * (k + 2) }; };

const cache = new WeakMap<Graph, Map<string, Placed[]>>();
function place(g: Graph, v: Variant, fs: number): Placed[] {
  let m = cache.get(g);
  if (!m) cache.set(g, (m = new Map()));
  let p = m.get(v + fs);
  if (!p) m.set(v + fs, (p = solve(g, v, fs)));
  return p;
}
/** Where a leader to `to` leaves a label: the middle of the box side that faces it. */
const leave = (b: Box, to: Pt): Pt => {
  const cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2;
  const sides = [{ x: b.l - 5, y: cy }, { x: b.r + 5, y: cy }, { x: cx, y: b.t - 3 }, { x: cx, y: b.b + 3 }];
  return sides.filter((q) => !pts({ a: q, b: to }).some((p) => inBox(p, b, 0))).sort((q, w) => Math.hypot(q.x - to.x, q.y - to.y) - Math.hypot(w.x - to.x, w.y - to.y))[0] ?? sides[2]!;
};
function solve(g: Graph, v: Variant, fs: number) {
  const cx = g.nodes[0]?.x ?? 300, lh = fs * 1.15;
  const eyes = eyeDimensions(g);
  const segs: Seg[] = [], boxes: Box[] = [], onDim: Placed[] = [];
  for (const n of g.nodes) segs.push({ a: { x: n.x, y: n.y - 18 }, b: { x: n.x, y: n.y + (n.kind === "assembly" ? 60 : 18) }, r: 24 });
  for (const l of g.legs) { const { A, B } = legGeometry(g, l); segs.push({ a: A, b: B, r: 14 }); }
  for (const d of lengthDimensions(g)) {
    const n = outward(d.from, d.to, cx), off = d.legs.some((id) => eyes.some((e) => e.leg === id)) ? LENGTH_OFF_OVER_EYE : LENGTH_OFF;
    const a = { x: d.from.x + n.x * off, y: d.from.y + n.y * off }, b = { x: d.to.x + n.x * off, y: d.to.y + n.y * off };
    if (d.kind === "dimension") segs.push({ a, b, r: 6, dim: true });
    if (v === "C") {
      if (d.kind === "label") continue;
      const lines = ropeLines(g.legs.find((l) => l.id === d.legs[0])!), w = wide(lines, fs), h = lh * lines.length, m = mix(a, b, 0.5);
      const level = Math.abs(n.y) > 0.8;
      const text = level ? [lines.join(" ")] : lines;
      const hh = lh * text.length, slope = Math.abs(n.y) * h / 2;
      const p = level ? { x: m.x, y: m.y + Math.sign(n.y) * (hh / 2 + 6) } : { x: m.x + Math.sign(n.x) * (10 + slope), y: m.y };
      const anchor = level ? "middle" : n.x < 0 ? "end" : "start";
      const box = boxAt(p.x, p.y, anchor, level ? wide(text, fs) : w, hh);
      boxes.push(box); onDim.push({ lines: text, x: p.x, y: p.y, anchor, box, leaders: [] });
    } else {
      const k = d.kind === "label" ? { p: mix(d.from, d.to, 2 / 3), o: 30 } : { p: mix(a, b, 0.5), o: 0 };
      boxes.push(boxAt(k.p.x + n.x * k.o, k.p.y + n.y * k.o, "middle", d.text.length * 10 + 8, 24));
    }
  }
  for (const e of eyes) { const n = outward(e.from, e.to, cx), m = mix(e.from, e.to, 0.5); boxes.push(boxAt(m.x + n.x * 28, m.y + n.y * 28, "middle", 80, 42)); }
  const todo = items(g, v === "C" ? "inner" : "all");
  const out: Placed[] = [];

  if (v === "B") {
    const single = g.nodes.length === 0;
    const xs = [...segs.flatMap((s) => [s.a.x, s.b.x]), ...boxes.flatMap((b) => [b.l, b.r])];
    const R = Math.max(...xs) + 28, L = Math.min(...xs) - 28;
    const cols: Record<"l" | "r", { i: Item; ts: Target[]; y: number }[]> = { l: [], r: [] };
    for (const i of todo) {
      const right = Math.max(...i.targets.map((t) => t.p.x)) >= cx - 1 || single;
      const near = [...i.targets].sort((p, q) => (right ? q.p.x - p.p.x : p.p.x - q.p.x));
      const ts = i.all ? near.slice(0, 1) : near;
      cols[right ? "r" : "l"].push({ i, ts, y: ts[0]!.p.y });
    }
    if (single) {
      // one level leg: the "column" is a row under it
      const all = [...cols.r].sort((p, q) => p.ts[0]!.p.x - q.ts[0]!.p.x);
      let x = -Infinity;
      for (const c of all) {
        const w = wide(c.i.lines, fs), h = lh * c.i.lines.length, t = c.ts[0]!;
        const mx = Math.max(t.p.x, x + w / 2 + 20), y = t.p.y + 62 + h / 2; x = mx + w / 2;
        const from = { x: mx, y: y - h / 2 - 3 };
        out.push({ lines: c.i.lines, x: mx, y, anchor: "middle", box: boxAt(mx, y, "middle", w, h), leaders: [{ from, tip: tipOf(t, from) }] });
      }
      return [...onDim, ...out];
    }
    for (const side of ["l", "r"] as const) {
      let y = -Infinity;
      for (const c of cols[side].sort((p, q) => p.y - q.y)) {
        const h = lh * c.i.lines.length, x = side === "r" ? R : L, anchor = side === "r" ? "start" : "end";
        const yy = Math.max(c.y, y + h / 2 + 10); y = yy + h / 2;
        const from = { x: x + (side === "r" ? -5 : 5), y: yy };
        out.push({ lines: c.i.lines, x, y: yy, anchor, box: boxAt(x, yy, anchor, wide(c.i.lines, fs), h), leaders: c.ts.map((t) => ({ from, tip: tipOf(t, from) })) });
      }
    }
    return [...onDim, ...out];
  }

  for (const i of todo) {
    const w = wide(i.lines, fs), h = lh * i.lines.length;
    let best: { c: number; p: Placed } | null = null;
    for (const t of i.targets) for (let a = 0; a < 24; a++) for (let d = 26; d <= 260; d += 13) {
      const th = (a * Math.PI) / 12, dx = Math.cos(th), dy = Math.sin(th);
      const from = { x: t.p.x + dx * (t.rx + d), y: t.p.y + dy * (t.ry + d) };
      const anchor = dx > 0.3 ? "start" : dx < -0.3 ? "end" : "middle";
      const x = from.x + (anchor === "start" ? 5 : anchor === "end" ? -5 : 0), y = from.y + (anchor === "middle" ? Math.sign(dy) * (h / 2 + 4) : 0);
      const box = boxAt(x, y, anchor, w, h);
      if (best && d > best.c) break;
      if (boxes.some((b) => lap(box, b)) || segs.some((s) => hits(box, s))) continue;
      const ts = i.all ? [t] : i.targets;
      const leaders = ts.map((q) => { const f = i.all ? from : leave(box, q.p); return { from: f, tip: tipOf(q, f) }; });
      let c = 0;
      for (const l of leaders) {
        c += Math.hypot(l.from.x - l.tip.x, l.from.y - l.tip.y);
        if (boxes.some((b) => pts({ a: l.from, b: l.tip }).some((p) => inBox(p, b, 2)))) c += 400;
        for (const s of segs) if (cross(l.from, l.tip, s.a, s.b)) c += s.dim ? 25 : 120;
        for (const o of out) for (const m of o.leaders) if (cross(l.from, l.tip, m.from, m.tip)) c += 200;
      }
      if (out.some((o) => o.leaders.some((m) => pts({ a: m.from, b: m.tip }).some((p) => inBox(p, box, 3))))) c += 400;
      c += Math.abs(dy) * 12 + (dx < 0 ? 8 : 0);
      if (!best || c < best.c) best = { c, p: { lines: i.lines, x, y, anchor, box, leaders } };
    }
    if (best) { out.push(best.p); boxes.push(best.p.box); }
  }
  return [...onDim, ...out];
}

export function ProtoLabels({ g }: { g: Graph }) {
  const { v, fs } = useContext(LabelProto)!;
  const lh = fs * 1.15;
  return (
    <g>
      {place(g, v, fs).map((p, k) => (
        <g key={k} className="proto-label">
          {p.leaders.map((l, j) => {
            const d = Math.hypot(l.from.x - l.tip.x, l.from.y - l.tip.y) || 1, ux = (l.from.x - l.tip.x) / d, uy = (l.from.y - l.tip.y) / d;
            const bx = l.tip.x + ux * 9, by = l.tip.y + uy * 9;
            return <g key={j}><line x1={l.from.x} y1={l.from.y} x2={bx} y2={by} style={{ strokeWidth: 0.9 }} /><path d={`M${l.tip.x} ${l.tip.y} L${bx - uy * 3.5} ${by + ux * 3.5} L${bx + uy * 3.5} ${by - ux * 3.5} Z`} style={{ fill: "currentColor", stroke: "none" }} /></g>;
          })}
          <text className="proto-text" textAnchor={p.anchor} style={{ fontSize: fs }}>
            {p.lines.map((t, j) => <tspan key={j} x={p.x} y={p.y + (j - (p.lines.length - 1) / 2) * lh + fs * 0.35}>{t}</tspan>)}
          </text>
        </g>
      ))}
    </g>
  );
}

// ---- the page ----
const client: Spec = {
  legs: 2, rope: { ...SAMPLE_SPECS.altechB.rope, size: 10 }, head: "masterlink", headSize: "20B7", headCode: "", top: end("none", "hammerlock", "10"),
  bottoms: [end("none", "eye-hook", "10"), end("none", "eye-hook", "10")], lengths: [2.4, 2.4], qty: "1", unit: "sets",
};
const fw = (specs: Spec[], description: string): FwData => ({ ...emptyFw("2026-12-20"), doNo: "PROTO", customer: "Made-up", slings: specs.map((spec) => ({ description, quantity: "1 set", drawing: { source: "guided", spec, graph: layout(spec), finished: true } })) });
const mixedTops = (): FwData => {
  const d = fw([client], "2-leg 10mm chain, different top fittings");
  const g = (d.slings[0]!.drawing as { graph: Graph }).graph;
  g.legs[1] = { ...g.legs[1]!, endA: end("none", "link", "10"), clutch: { size: "10" } };
  return d;
};
const CASES: { name: string; data: FwData }[] = [
  { name: "Client's 2-leg chain", data: fw([client], "2-leg 10mm alloy chain sling, 2.4 mtr") },
  { name: "Different top fittings", data: mixedTops() },
  ...SAMPLES.map((s) => ({ name: `${s.customer} (${s.slings!.length} sling${s.slings!.length > 1 ? "s" : ""})`, data: { ...emptyFw("2026-12-20"), ...s } as FwData })),
];

export function LabelsPrototype() {
  const q = new URLSearchParams(location.search);
  const [v, setV] = useState<Variant>((q.get("variant") as Variant) ?? "A");
  const [n, setN] = useState(Number(q.get("sample") ?? 0));
  const [state, setState] = useState("");
  const data = CASES[n]!.data;
  const split = printSplit(data.slings.length);
  const cycle = (k: number) => setV((c) => (["A", "B", "C"] as const)[(["A", "B", "C"].indexOf(c) + k + 3) % 3]!);
  useEffect(() => { history.replaceState(null, "", `?labels&variant=${v}&sample=${n}`); }, [v, n]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest("input,textarea,select")) return; if (e.key === "ArrowLeft") cycle(-1); if (e.key === "ArrowRight") cycle(1); };
    addEventListener("keydown", on); return () => removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      const pt = [...document.querySelectorAll<SVGTextElement>(".fw-print .proto-text")].map((e) => (parseFloat(getComputedStyle(e).fontSize) * (e.getScreenCTM()?.a ?? 0) * 72) / 96);
      setState(pt.length ? `smallest printed label ${Math.min(...pt).toFixed(1)}pt` : "");
    }, 150);
    return () => clearTimeout(t);
  }, [v, n]);
  return (
    <main style={{ padding: "16px 16px 90px", display: "grid", gap: 16 }}>
      <style>{`@media screen { .proto-sheet .fw-print { position: static; visibility: visible; padding: 8mm; box-sizing: content-box; box-shadow: 0 0 0 1px #bbb; } }
        @media print { .proto-bar, .proto-screen, .proto-head { display: none !important; } }`}</style>
      <div className="proto-head"><strong>Prototype: part labels (#96)</strong>{" "}
        <select aria-label="Sample" value={n} onChange={(e) => setN(Number(e.target.value))}>{CASES.map((c, i) => <option key={i} value={i}>{c.name}</option>)}</select>{" "}{state}</div>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div className="proto-sheet"><LabelProto.Provider value={{ v, fs: split === "quarters" ? 17 : 19 }}><FwPrint key={`${v}${n}`} data={data} fwLabel="Prototype" /></LabelProto.Provider></div>
        <div className="proto-screen" style={{ flex: "1 1 480px", maxWidth: 720, display: "grid", gap: 16 }}>
          <LabelProto.Provider value={{ v, fs: 14 }}>{data.slings.map((s, i) => { const d = s.drawing; return d && <SlingSvg key={`${v}${n}${i}`} graph={d.graph!} />; })}</LabelProto.Provider>
        </div>
      </div>
      <div className="proto-bar" style={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", background: "#111", color: "#fff", borderRadius: 99, padding: "8px 14px", display: "flex", gap: 14, alignItems: "center", boxShadow: "0 4px 14px #0006" }}>
        <button aria-label="Previous layout" onClick={() => cycle(-1)}>←</button><span>{v} ({NAMES[v]})</span><button aria-label="Next layout" onClick={() => cycle(1)}>→</button>
      </div>
    </main>
  );
}
