// PROTOTYPE (ticket #6). Freehand drawing: place parts, draw legs, drop terminations and fittings on leg ends.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { EndFields, FITTINGS, RopeFields } from "./common";
import {
  anchorPoint, end, FITTING_LABEL, MASTERLINK_SIZES, NODE_LABEL, TERM_LABEL, uid, WIRE_TERMS,
  type Anchor, type End, type FittingKind, type Graph, type Leg, type Material, type NodeKind, type TermKind,
} from "./model";
import { FittingGlyph, NodeGlyph, SlingSvg, TermGlyph, type Target } from "./SlingSvg";

type Tool =
  | { t: "select" }
  | { t: "node"; kind: NodeKind }
  | { t: "leg"; material: Material }
  | { t: "term"; kind: TermKind }
  | { t: "fit"; kind: FittingKind };

const H = 480;

function toolLabel(tool: Tool) {
  switch (tool.t) {
    case "node": return `Click the drawing to place a ${NODE_LABEL[tool.kind].toLowerCase()}.`;
    case "leg": return `Click where the ${tool.material === "wire" ? "rope" : "chain"} starts (on a masterlink to join it), then where it ends.`;
    case "term": return `Click a leg end to give it a ${TERM_LABEL[tool.kind].toLowerCase()}.`;
    case "fit": return `Click a leg end to add a ${FITTING_LABEL[tool.kind].toLowerCase()}.`;
    default: return "Drag parts and leg ends to move them. Click anything to edit it.";
  }
}

function PaletteButton({ active, onClick, label, glyph, dragData }: { active: boolean; onClick: () => void; label: string; glyph: React.ReactNode; dragData: string }) {
  return (
    <button type="button" className={`pd-tool${active ? " is-on" : ""}`} aria-pressed={active} onClick={onClick}
      draggable onDragStart={(e) => { e.dataTransfer.setData("text/pd-tool", dragData); e.dataTransfer.effectAllowed = "copy"; }}>
      <svg viewBox="-30 -24 60 48" className="pd-tool__glyph" aria-hidden="true">{glyph}</svg>
      <span>{label}</span>
    </button>
  );
}

type View = { x: number; y: number; w: number; h: number };
const DEFAULT_VIEW: View = { x: 0, y: 0, w: 600, h: H + 30 };
const IconBtn = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" className="pd-iconbtn" onClick={onClick} disabled={disabled} title={label} aria-label={label}>
    <svg viewBox="0 0 20 20" aria-hidden="true">{children}</svg>
  </button>
);

export function FreehandEditor({ graph, setGraph: setGraphRaw, header, focus }: { graph: Graph; setGraph: (g: Graph) => void; header?: React.ReactNode; focus?: boolean }) {
  const [tool, setTool] = useState<Tool>({ t: "select" });
  const [sel, setSel] = useState<Target | null>(null);
  const [legStart, setLegStart] = useState<Anchor | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ target: Target; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const g = graph;
  // Undo / redo: every change except the moves inside one drag is a step.
  const hist = useRef<{ past: Graph[]; future: Graph[] }>({ past: [], future: [] });
  const setGraph = (next: Graph) => { hist.current.past.push(g); hist.current.future = []; setGraphRaw(next); };
  const undo = () => { const prev = hist.current.past.pop(); if (prev) { hist.current.future.push(g); setGraphRaw(prev); setSel(null); } };
  const redo = () => { const next = hist.current.future.pop(); if (next) { hist.current.past.push(g); setGraphRaw(next); setSel(null); } };
  // What part of the drawing is on screen: Fit, zoom and pan change only this.
  const [view, setView] = useState<View>(DEFAULT_VIEW);
  const pan = useRef<{ x: number; y: number; v: View } | null>(null);
  const fit = () => {
    const svg = svgRef.current;
    const content = svg?.querySelector("g");
    if (!svg || !content || (!g.legs.length && !g.nodes.length)) { setView(DEFAULT_VIEW); return; }
    const b = content.getBBox();
    const pad = 36;
    let w = b.width + pad * 2, h = b.height + pad * 2;
    const r = svg.clientWidth / Math.max(1, svg.clientHeight);
    if (w / h < r) w = h * r; else h = w / r;
    setView({ x: b.x + b.width / 2 - w / 2, y: b.y + b.height / 2 - h / 2, w, h });
  };
  const zoom = (f: number, at?: { x: number; y: number }) => setView((v) => {
    const c = at ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 };
    const w = Math.min(4000, Math.max(120, v.w * f)), h = v.h * (w / v.w);
    return { x: c.x - (c.x - v.x) * (w / v.w), y: c.y - (c.y - v.y) * (h / v.h), w, h };
  });
  // Fit to the sling when Custom opens and whenever full screen toggles.
  useLayoutEffect(() => { const t = setTimeout(fit, 0); return () => clearTimeout(t); }, [focus]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, pt(e));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.round(Math.min(view.x + view.w - 12, Math.max(view.x + 12, p.x))),
    y: Math.round(Math.min(view.y + view.h - 12, Math.max(view.y + 12, p.y))),
  });

  const pt = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    const r = p.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.round(r.x), y: Math.round(r.y) };
  };
  const legsOn = (id: string) => g.legs.filter((l) => ("node" in l.a && l.a.node === id) || ("node" in l.b && l.b.node === id)).length;
  const nodeNear = (p: { x: number; y: number }) => g.nodes.find((n) => Math.abs(p.x - n.x) < 34 && p.y > n.y - 44 && p.y < n.y + (n.kind === "assembly" ? 84 : 50));
  const endNear = (p: { x: number; y: number }) => {
    let best: { id: string; which: "a" | "b"; d: number } | null = null;
    for (const l of g.legs) for (const w of ["a", "b"] as const) {
      const q = anchorPoint(g, w === "a" ? l.a : l.b);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < 36 && (!best || d < best.d)) best = { id: l.id, which: w, d };
    }
    return best;
  };
  const anchorAt = (p: { x: number; y: number }): Anchor => {
    const n = nodeNear(p);
    return n ? { node: n.id, slot: legsOn(n.id) } : p;
  };
  const updateLeg = (id: string, f: (l: Leg) => Leg) => setGraph({ ...g, legs: g.legs.map((l) => (l.id === id ? f(l) : l)) });
  const setEnd = (id: string, which: "a" | "b", f: (e: End) => End) =>
    updateLeg(id, (l) => (which === "a" ? { ...l, endA: f(l.endA) } : { ...l, endB: f(l.endB) }));

  const lastRope = g.legs[g.legs.length - 1]?.rope;
  const apply = (t: Tool, p: { x: number; y: number }) => {
    if (t.t === "node") {
      const n = { id: uid("n"), kind: t.kind, size: "", code: "", x: p.x, y: p.y };
      setGraph({ ...g, nodes: [...g.nodes, n] });
      setSel({ type: "node", id: n.id });
      setTool({ t: "select" });
    } else if (t.t === "leg") {
      if (!legStart) { setLegStart(anchorAt(p)); return; }
      const rope = lastRope && lastRope.material === t.material ? lastRope : t.material === "wire"
        ? { material: "wire" as const, size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" }
        : { material: "chain" as const, size: 16, construction: "", finish: "", grade: "G100" };
      const isWire = t.material === "wire";
      const leg: Leg = { id: uid("l"), a: legStart, b: anchorAt(p), endA: end(isWire ? "thimble-eye" : "none"), endB: end(isWire ? "thimble-eye" : "none"), rope, length: 0 };
      setGraph({ ...g, legs: [...g.legs, leg] });
      setLegStart(null);
      setSel({ type: "leg", id: leg.id });
    } else if (t.t === "term" || t.t === "fit") {
      const hit = endNear(p);
      if (!hit) return;
      setEnd(hit.id, hit.which, (e) => (t.t === "term" ? { ...e, term: t.kind } : { ...e, fitting: t.kind }));
      setSel({ type: "end", id: hit.id, which: hit.which });
    }
  };

  const onItemDown = (e: RPointerEvent, target: Target) => {
    if (tool.t !== "select") return; // let the svg handler place things
    e.stopPropagation();
    setSel(target);
    hist.current.past.push(g); hist.current.future = [];
    drag.current = { target, moved: false };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onSvgDown = (e: RPointerEvent) => {
    if (tool.t === "select") {
      setSel(null);
      pan.current = { x: e.clientX, y: e.clientY, v: view };
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    apply(tool, pt(e));
  };
  const onMove = (e: RPointerEvent) => {
    if (pan.current) {
      const svg = svgRef.current!;
      const k = pan.current.v.w / Math.max(1, svg.clientWidth);
      setView({ ...pan.current.v, x: pan.current.v.x - (e.clientX - pan.current.x) * k, y: pan.current.v.y - (e.clientY - pan.current.y) * k });
      return;
    }
    const p = pt(e);
    setHover(p);
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    const q = clamp(p); // parts stay on screen
    if (d.target.type === "node") {
      const id = d.target.id;
      setGraphRaw({ ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, x: q.x, y: q.y } : n)) });
    } else if (d.target.type === "end") {
      const { id, which } = d.target;
      const leg = g.legs.find((l) => l.id === id);
      const a = which === "a" ? leg?.a : leg?.b;
      if (a && !("node" in a)) setGraphRaw({ ...g, legs: g.legs.map((l) => (l.id !== id ? l : which === "a" ? { ...l, a: q } : { ...l, b: q })) });
    }
  };
  const onUp = (e: RPointerEvent) => {
    pan.current = null;
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved) hist.current.past.pop(); // a click, not a change
    if (d?.moved && d.target.type === "end") {
      const n = nodeNear(pt(e));
      const { id, which } = d.target;
      if (n) setGraphRaw({ ...g, legs: g.legs.map((l) => (l.id !== id ? l : which === "a" ? { ...l, a: { node: n.id, slot: legsOn(n.id) } } : { ...l, b: { node: n.id, slot: legsOn(n.id) } })) });
    }
  };

  const remove = () => {
    if (!sel) return;
    if (sel.type === "node") {
      const n = g.nodes.find((x) => x.id === sel.id);
      const detach = (a: Anchor): Anchor => ("node" in a && a.node === sel.id ? anchorPoint(g, a) : a);
      setGraph({ nodes: g.nodes.filter((x) => x.id !== sel.id), legs: g.legs.map((l) => ({ ...l, a: detach(l.a), b: detach(l.b) })) });
      void n;
    } else if (sel.type === "leg") setGraph({ ...g, legs: g.legs.filter((l) => l.id !== sel.id) });
    else setEnd(sel.id, sel.which, () => end(g.legs.find((l) => l.id === sel.id)?.rope.material === "chain" ? "none" : "plain"));
    setSel(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) return;
      if (e.key === "Escape") { setTool({ t: "select" }); setLegStart(null); }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      if ((e.key === "Delete" || e.key === "Backspace") && sel) { e.preventDefault(); remove(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const arm = (t: Tool) => { setTool((cur) => (JSON.stringify(cur) === JSON.stringify(t) ? { t: "select" } : t)); setLegStart(null); };
  const on = (t: Tool) => JSON.stringify(tool) === JSON.stringify(t);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("text/pd-tool");
    if (!raw) return;
    const t = JSON.parse(raw) as Tool;
    const p = pt(e);
    if (t.t === "leg") {
      const a = anchorAt(p);
      const start = anchorPoint(g, a);
      const isWire = t.material === "wire";
      const rope = lastRope && lastRope.material === t.material ? lastRope : isWire
        ? { material: "wire" as const, size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" }
        : { material: "chain" as const, size: 16, construction: "", finish: "", grade: "G100" };
      const leg: Leg = { id: uid("l"), a, b: clamp({ x: start.x, y: start.y + Math.min(220, view.h * 0.45) }), endA: end(isWire ? "thimble-eye" : "none"), endB: end(isWire ? "thimble-eye" : "none"), rope, length: 0 };
      setGraph({ ...g, legs: [...g.legs, leg] });
      setSel({ type: "leg", id: leg.id });
    } else apply(t, p);
  };

  const selLeg = sel && sel.type !== "node" ? g.legs.find((l) => l.id === sel.id) : undefined;
  const selNode = sel?.type === "node" ? g.nodes.find((n) => n.id === sel.id) : undefined;
  const startPt = legStart ? anchorPoint(g, legStart) : null;

  return (
    <div className={`pd-free${sel ? " has-sel" : ""}${focus ? " is-focus" : ""}`}>
      <div className="pd-palette" aria-label="Parts">
        <div className="pd-palette__group">
          <h3 className="pd-group-h">Top</h3>
          {(["masterlink", "assembly"] as const).map((k) => (
            <PaletteButton key={k} active={on({ t: "node", kind: k })} onClick={() => arm({ t: "node", kind: k })} label={NODE_LABEL[k]}
              dragData={JSON.stringify({ t: "node", kind: k })}
              glyph={<g transform={k === "assembly" ? "scale(0.3) translate(0 -26)" : "scale(0.5)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h3 className="pd-group-h">Legs</h3>
          {(["wire", "chain"] as const).map((m) => (
            <PaletteButton key={m} active={on({ t: "leg", material: m })} onClick={() => arm({ t: "leg", material: m })} label={m === "wire" ? "Wire rope" : "Chain"}
              dragData={JSON.stringify({ t: "leg", material: m })}
              glyph={m === "wire" ? <line x1={-24} y1={0} x2={24} y2={0} className="pd-rope" /> : <g>{[-18, -6, 6, 18].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={7} ry={i % 2 ? 1.6 : 4.5} />)}</g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h3 className="pd-group-h">Rope ends</h3>
          {WIRE_TERMS.filter((t) => t !== "plain").map((k) => (
            <PaletteButton key={k} active={on({ t: "term", kind: k })} onClick={() => arm({ t: "term", kind: k })} label={TERM_LABEL[k]}
              dragData={JSON.stringify({ t: "term", kind: k })} glyph={<g transform="translate(18 0) scale(0.75)"><TermGlyph kind={k} /></g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h3 className="pd-group-h">Fittings</h3>
          {FITTINGS.filter((f) => f !== "none").map((k) => (
            <PaletteButton key={k} active={on({ t: "fit", kind: k })} onClick={() => arm({ t: "fit", kind: k })} label={FITTING_LABEL[k]}
              dragData={JSON.stringify({ t: "fit", kind: k })} glyph={<g transform="translate(-18 0) scale(0.75)"><FittingGlyph kind={k} /></g>} />
          ))}
        </div>
      </div>

      <div className="pd-free__canvas">
        {header}
        <div className="pd-canvasbar">
          <p className="pd-hint" aria-live="polite">{legStart ? "Now click where it ends." : toolLabel(tool)}</p>
          <div className="pd-tools" role="toolbar" aria-label="Drawing view">
            <IconBtn label="Undo (Ctrl+Z)" onClick={undo} disabled={!hist.current.past.length}><path d="M7 5 L3.5 8.5 L7 12" /><path d="M4 8.5h8a4.5 4.5 0 0 1 0 9H9" /></IconBtn>
            <IconBtn label="Redo (Ctrl+Y)" onClick={redo} disabled={!hist.current.future.length}><path d="M13 5 L16.5 8.5 L13 12" /><path d="M16 8.5H8a4.5 4.5 0 0 0 0 9h3" /></IconBtn>
            <span className="pd-tools__sep" aria-hidden="true" />
            <IconBtn label="Zoom out" onClick={() => zoom(1.25)}><circle cx="9" cy="9" r="5.5" /><path d="M6.5 9h5M13.5 13.5 17 17" /></IconBtn>
            <IconBtn label="Zoom in" onClick={() => zoom(0.8)}><circle cx="9" cy="9" r="5.5" /><path d="M6.5 9h5M9 6.5v5M13.5 13.5 17 17" /></IconBtn>
            <button type="button" className="pd-fitbtn" onClick={fit}>Fit</button>
          </div>
        </div>
        <SlingSvg graph={g} height={H} selected={sel} onItemDown={onItemDown} svgRef={svgRef} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          svgProps={{
            className: `pd-svg pd-svg--edit${tool.t !== "select" ? " is-placing" : ""}`,
            onPointerDown: onSvgDown, onPointerMove: onMove, onPointerUp: onUp, onPointerLeave: () => setHover(null),
            onDragOver: (e) => e.preventDefault(), onDrop,
          }}
          empty={<text x={view.x + view.w / 2} y={view.y + Math.min(view.h / 2, 120)} textAnchor="middle" className="pd-empty">Drag a part here, or pick one and click.</text>}>
          {startPt && hover && <line x1={startPt.x} y1={startPt.y} x2={hover.x} y2={hover.y} className="pd-ghost" />}
        </SlingSvg>
      </div>

      <aside className="pd-inspector" aria-label="Selected part">
        {!sel && <p className="muted pd-small">Select a part or leg to set its size and length.</p>}
        {selNode && (
          <div className="pd-fields">
            <h3 className="pd-group-h">{NODE_LABEL[selNode.kind]}</h3>
            <label>Kind
              <select value={selNode.kind} onChange={(e) => setGraph({ ...g, nodes: g.nodes.map((n) => (n.id === selNode.id ? { ...n, kind: e.target.value as NodeKind } : n)) })}>
                <option value="masterlink">Masterlink</option><option value="assembly">Masterlink assembly</option>
              </select>
            </label>
            <label>Size
              <input list="pd-ml" value={selNode.size} onChange={(e) => setGraph({ ...g, nodes: g.nodes.map((n) => (n.id === selNode.id ? { ...n, size: e.target.value } : n)) })} placeholder="25B7" />
              <datalist id="pd-ml">{MASTERLINK_SIZES.map((s) => <option key={s} value={s} />)}</datalist>
            </label>
            <label>Type code<input value={selNode.code} onChange={(e) => setGraph({ ...g, nodes: g.nodes.map((n) => (n.id === selNode.id ? { ...n, code: e.target.value } : n)) })} placeholder="e.g. Gunnebo PO" /></label>
          </div>
        )}
        {selLeg && sel?.type === "leg" && (
          <div className="pd-fields">
            <h3 className="pd-group-h">Leg {g.legs.indexOf(selLeg) + 1}</h3>
            <label>Finished length (m)<input type="number" min={0} step={0.5} value={selLeg.length || ""} onChange={(e) => updateLeg(selLeg.id, (l) => ({ ...l, length: Number(e.target.value) }))} autoFocus /></label>
            <RopeFields rope={selLeg.rope} onChange={(r) => updateLeg(selLeg.id, (l) => ({ ...l, rope: r }))} />
            {g.legs.length > 1 && (
              <button type="button" className="link" onClick={() => setGraph({ ...g, legs: g.legs.map((l) => ({ ...l, rope: selLeg.rope, length: l.length || selLeg.length })) })}>
                Use this rope for all legs
              </button>
            )}
          </div>
        )}
        {selLeg && sel?.type === "end" && (
          <EndFields label={<h3 className="pd-group-h">Leg {g.legs.indexOf(selLeg) + 1}, {sel.which === "a" ? "first" : "second"} end</h3>}
            e={sel.which === "a" ? selLeg.endA : selLeg.endB} chain={selLeg.rope.material === "chain"}
            onChange={(e) => setEnd(selLeg.id, sel.which, () => e)} />
        )}
        {sel && <button type="button" className="pd-delete" onClick={remove}>{sel.type === "end" ? "Clear this end" : "Delete"}</button>}
      </aside>
    </div>
  );
}
