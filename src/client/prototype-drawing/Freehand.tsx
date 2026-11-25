// PROTOTYPE (ticket #6). Freehand drawing: place parts, draw legs, drop terminations and fittings on leg ends.
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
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

export function FreehandEditor({ graph, setGraph, header }: { graph: Graph; setGraph: (g: Graph) => void; header?: React.ReactNode }) {
  const [tool, setTool] = useState<Tool>({ t: "select" });
  const [sel, setSel] = useState<Target | null>(null);
  const [legStart, setLegStart] = useState<Anchor | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ target: Target; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const g = graph;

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
    drag.current = { target, moved: false };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onSvgDown = (e: RPointerEvent) => {
    if (tool.t === "select") { setSel(null); return; }
    apply(tool, pt(e));
  };
  const onMove = (e: RPointerEvent) => {
    const p = pt(e);
    setHover(p);
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    if (d.target.type === "node") {
      const id = d.target.id;
      setGraph({ ...g, nodes: g.nodes.map((n) => (n.id === id ? { ...n, x: p.x, y: p.y } : n)) });
    } else if (d.target.type === "end") {
      const { id, which } = d.target;
      const leg = g.legs.find((l) => l.id === id);
      const a = which === "a" ? leg?.a : leg?.b;
      if (a && !("node" in a)) updateLeg(id, (l) => (which === "a" ? { ...l, a: p } : { ...l, b: p }));
    }
  };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && d.target.type === "end") {
      const n = nodeNear(pt(e));
      const { id, which } = d.target;
      if (n) updateLeg(id, (l) => (which === "a" ? { ...l, a: { node: n.id, slot: legsOn(n.id) } } : { ...l, b: { node: n.id, slot: legsOn(n.id) } }));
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
      const leg: Leg = { id: uid("l"), a, b: { x: start.x, y: Math.min(H - 40, start.y + 220) }, endA: end(isWire ? "thimble-eye" : "none"), endB: end(isWire ? "thimble-eye" : "none"), rope, length: 0 };
      setGraph({ ...g, legs: [...g.legs, leg] });
      setSel({ type: "leg", id: leg.id });
    } else apply(t, p);
  };

  const selLeg = sel && sel.type !== "node" ? g.legs.find((l) => l.id === sel.id) : undefined;
  const selNode = sel?.type === "node" ? g.nodes.find((n) => n.id === sel.id) : undefined;
  const startPt = legStart ? anchorPoint(g, legStart) : null;

  return (
    <div className="pd-free">
      <div className="pd-palette" aria-label="Parts">
        <div className="pd-palette__group">
          <h5>Top</h5>
          {(["masterlink", "assembly"] as const).map((k) => (
            <PaletteButton key={k} active={on({ t: "node", kind: k })} onClick={() => arm({ t: "node", kind: k })} label={NODE_LABEL[k]}
              dragData={JSON.stringify({ t: "node", kind: k })}
              glyph={<g transform={k === "assembly" ? "scale(0.3) translate(0 -26)" : "scale(0.5)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h5>Legs</h5>
          {(["wire", "chain"] as const).map((m) => (
            <PaletteButton key={m} active={on({ t: "leg", material: m })} onClick={() => arm({ t: "leg", material: m })} label={m === "wire" ? "Wire rope" : "Chain"}
              dragData={JSON.stringify({ t: "leg", material: m })}
              glyph={m === "wire" ? <line x1={-24} y1={0} x2={24} y2={0} className="pd-rope" /> : <g>{[-18, -6, 6, 18].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={7} ry={i % 2 ? 1.6 : 4.5} />)}</g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h5>Rope ends</h5>
          {WIRE_TERMS.filter((t) => t !== "plain").map((k) => (
            <PaletteButton key={k} active={on({ t: "term", kind: k })} onClick={() => arm({ t: "term", kind: k })} label={TERM_LABEL[k]}
              dragData={JSON.stringify({ t: "term", kind: k })} glyph={<g transform="translate(18 0) scale(0.75)"><TermGlyph kind={k} /></g>} />
          ))}
        </div>
        <div className="pd-palette__group">
          <h5>Fittings</h5>
          {FITTINGS.filter((f) => f !== "none").map((k) => (
            <PaletteButton key={k} active={on({ t: "fit", kind: k })} onClick={() => arm({ t: "fit", kind: k })} label={FITTING_LABEL[k]}
              dragData={JSON.stringify({ t: "fit", kind: k })} glyph={<g transform="translate(-18 0) scale(0.75)"><FittingGlyph kind={k} /></g>} />
          ))}
        </div>
      </div>

      <div className="pd-free__canvas">
        {header}
        <p className="pd-hint" aria-live="polite">{legStart ? "Now click where it ends." : toolLabel(tool)}</p>
        <SlingSvg graph={g} height={H} selected={sel} onItemDown={onItemDown} svgRef={svgRef}
          svgProps={{
            className: `pd-svg pd-svg--edit${tool.t !== "select" ? " is-placing" : ""}`,
            onPointerDown: onSvgDown, onPointerMove: onMove, onPointerUp: onUp, onPointerLeave: () => setHover(null),
            onDragOver: (e) => e.preventDefault(), onDrop,
          }}
          empty={<text x={300} y={H / 2} textAnchor="middle" className="pd-empty">Drag a part here, or pick one and click.</text>}>
          {startPt && hover && <line x1={startPt.x} y1={startPt.y} x2={hover.x} y2={hover.y} className="pd-ghost" />}
        </SlingSvg>
      </div>

      <aside className="pd-inspector" aria-label="Selected part">
        {!sel && <p className="muted pd-small">Select a part or leg to set its size and length.</p>}
        {selNode && (
          <div className="pd-fields">
            <h5>{NODE_LABEL[selNode.kind]}</h5>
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
            <h5>Leg {g.legs.indexOf(selLeg) + 1}</h5>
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
          <EndFields label={<h5>Leg {g.legs.indexOf(selLeg) + 1}, {sel.which === "a" ? "first" : "second"} end</h5>}
            e={sel.which === "a" ? selLeg.endA : selLeg.endB} chain={selLeg.rope.material === "chain"}
            onChange={(e) => setEnd(selLeg.id, sel.which, () => e)} />
        )}
        {sel && <button type="button" className="pd-delete" onClick={remove}>{sel.type === "end" ? "Clear this end" : "Delete"}</button>}
      </aside>
    </div>
  );
}
