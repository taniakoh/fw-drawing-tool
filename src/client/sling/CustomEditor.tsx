// Custom drawing: a parts list down the side, the drawing, and a details panel for what is selected.
// Place a part by dragging it onto the drawing, or by picking it and clicking where it goes.
// With the keyboard, pressing a part places it in a sensible spot (or on the selected leg end).
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import {
  addLeg, addNode, CANVAS, defaultSpot, dropEnd, endAt, exists, moveEnd, moveNode, putFitting, putTerm,
  remove, ropeForAll, setEnd, updateLeg, type Point, type Target,
} from "../../shared/custom";
import {
  fittingList, FITTING_LABEL, flagRope, NODE_LABEL, reflagFitting, TERM_LABEL, withFittingSize, WIRE_TERMS,
  type End, type FittingKind, type Graph, type Material, type NodeKind, type RopeSpec, type TermKind,
} from "../../shared/sling";
import { Button } from "../ui/controls";
import { PartPicker, usePartLists } from "../parts";
import { FittingGlyph, NodeGlyph, SlingSvg, TermGlyph } from "./SlingSvg";

/** What a pick-and-click places. */
type Tool =
  | { t: "node"; kind: NodeKind }
  | { t: "leg"; material: Material }
  | { t: "term"; kind: TermKind }
  | { t: "fit"; kind: FittingKind };

const sameTool = (a: Tool | null, b: Tool) => !!a && JSON.stringify(a) === JSON.stringify(b);
const FITTINGS: FittingKind[] = ["hammerlock", "link", "shackle", "eye-hook", "clevis-hook", "grab-hook"];
/** "Plain" is what clearing an end gives, so it isn't a part to place. */
const PLACE_TERMS = WIRE_TERMS.filter((t) => t !== "plain");
const MASTERLINK = (kind: NodeKind) => ({ id: "", kind, size: "", code: "", x: 0, y: 0 });

function toolName(t: Tool) {
  switch (t.t) {
    case "node": return NODE_LABEL[t.kind].toLowerCase();
    case "leg": return t.material === "wire" ? "wire rope leg" : "chain leg";
    case "term": return TERM_LABEL[t.kind].toLowerCase();
    case "fit": return FITTING_LABEL[t.kind].toLowerCase();
  }
}

function hintFor(tool: Tool | null, legStart: boolean) {
  if (legStart) return "Now click where the leg ends.";
  if (!tool) return "Drag a part onto the drawing, or pick one and click where it goes. Click a part to change it.";
  switch (tool.t) {
    case "node": return `Click the drawing to place the ${toolName(tool)}. Esc cancels.`;
    case "leg": return "Click where the leg starts (on a masterlink to hang it there), then where it ends. Esc cancels.";
    default: return `Click a leg end to put the ${toolName(tool)} on it. Esc cancels.`;
  }
}

function PartButton({ tool, armed, onPick, label, glyph }: { tool: Tool; armed: boolean; onPick: (keyboard: boolean) => void; label: string; glyph: React.ReactNode }) {
  return (
    <button type="button" className={`cust-part${armed ? " is-on" : ""}`} aria-pressed={armed}
      // detail 0: pressed with the keyboard, which places the part at once instead of waiting for a click on the drawing
      onClick={(e) => onPick(e.detail === 0)}
      draggable onDragStart={(e) => { e.dataTransfer.setData("text/x-sling-part", JSON.stringify(tool)); e.dataTransfer.effectAllowed = "copy"; }}>
      <svg viewBox="-30 -24 60 48" className="cust-part__glyph" aria-hidden="true">{glyph}</svg>
      <span>{label}</span>
    </button>
  );
}

export function CustomEditor({ graph, onGraph, label, active, onStartAgain, onDone, doneLabel }: {
  graph: Graph;
  onGraph: (g: Graph) => void;
  label: string;
  /** Only the sling on screen listens for Delete and Esc. */
  active: boolean;
  onStartAgain: () => void;
  onDone: () => void;
  doneLabel: string;
}) {
  const g = graph;
  const [tool, setTool] = useState<Tool | null>(null);
  const [sel, setSel] = useState<Target | null>(null);
  const [legStart, setLegStart] = useState<Point | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  const [say, setSay] = useState("");
  /** While a part is held, the details panel waits: opening it would narrow the drawing under the pointer. */
  const [holding, setHolding] = useState(false);
  const drag = useRef<{ target: Target; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const selected = exists(g, sel) ? sel : null;

  /** A pointer position in drawing coordinates. Without layout (tests) it is the middle of the drawing. */
  const pt = (e: { clientX: number; clientY: number }): Point => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM?.();
    if (!svg || !m) return { x: CANVAS.width / 2, y: CANVAS.height / 2 };
    const r = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.round(Math.min(CANVAS.width, Math.max(0, r.x))), y: Math.round(Math.min(CANVAS.height, Math.max(0, r.y))) };
  };

  const done = (next: Graph, select: Target | null, message: string) => {
    onGraph(next);
    setSel(select);
    setSay(message);
  };
  const putOnEnd = (t: Extract<Tool, { t: "term" | "fit" }>, at: { id: string; which: "a" | "b" }) => {
    const leg = g.legs.find((l) => l.id === at.id);
    if (t.t === "term" && leg?.rope.material === "chain") { setSay("Chain takes no rope ends. Put a fitting on it instead."); return; }
    const next = t.t === "term" ? putTerm(g, at.id, at.which, t.kind) : putFitting(g, at.id, at.which, t.kind);
    done(next, { type: "end", ...at }, `${toolName(t)} put on leg ${g.legs.findIndex((l) => l.id === at.id) + 1}, ${at.which === "a" ? "top" : "bottom"} end.`);
  };
  /** Place what a tool makes at a point (a leg needs two points). */
  const place = (t: Tool, from: Point, to: Point = from) => {
    if (t.t === "node") {
      const r = addNode(g, t.kind, from);
      done(r.graph, { type: "node", id: r.id }, `${NODE_LABEL[t.kind]} placed.`);
    } else if (t.t === "leg") {
      const r = addLeg(g, t.material, from, to);
      done(r.graph, { type: "leg", id: r.id }, `Leg ${r.graph.legs.length} drawn.`);
    } else {
      const at = endAt(g, from);
      if (at) putOnEnd(t, at);
      else setSay("Drop it on a leg end.");
    }
  };
  /** Pressing a part: with the keyboard it goes straight in; with the pointer it is picked, then placed by a click. */
  const pick = (t: Tool, keyboard: boolean) => {
    setLegStart(null);
    if (!keyboard) { setTool(sameTool(tool, t) ? null : t); return; }
    setTool(null);
    if (t.t === "node" || t.t === "leg") {
      const s = defaultSpot(g, t.t);
      place(t, s.from, s.to);
    } else if (selected?.type === "end") putOnEnd(t, selected);
    else if (selected?.type === "leg") putOnEnd(t, { id: selected.id, which: "b" });
    else setSay(`Select a leg end first, then press ${toolName(t)} again.`);
  };

  const onItemDown = (e: RPointerEvent, target: Target) => {
    if (tool) return; // placing: the drawing's own handler takes the click
    e.stopPropagation();
    setSel(target);
    setHolding(true);
    drag.current = { target, moved: false };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onDown = (e: RPointerEvent) => {
    if (!tool) { setSel(null); return; }
    const p = pt(e);
    if (tool.t === "leg") {
      if (!legStart) { setLegStart(p); return; }
      place(tool, legStart, p);
      setLegStart(null);
      setTool(null);
      return;
    }
    place(tool, p);
    if (tool.t === "node") setTool(null);
  };
  const onMove = (e: RPointerEvent) => {
    const p = pt(e);
    setHover(p);
    const d = drag.current;
    if (!d) return;
    d.moved = true;
    if (d.target.type === "node") onGraph(moveNode(g, d.target.id, p));
    else if (d.target.type === "end") onGraph(moveEnd(g, d.target.id, d.target.which, p));
  };
  const onUp = (e: RPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setHolding(false);
    if (d?.moved && d.target.type === "end") onGraph(dropEnd(g, d.target.id, d.target.which, pt(e)));
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("text/x-sling-part");
    if (!raw) return;
    const t = JSON.parse(raw) as Tool;
    const p = pt(e);
    // a dropped leg hangs straight down from where it was dropped
    if (t.t === "leg") place(t, p, { x: p.x, y: Math.min(CANVAS.height - 40, p.y + 220) });
    else place(t, p);
    setTool(null);
  };

  const removeSel = () => {
    if (!selected) return;
    const what = selected.type === "node" ? NODE_LABEL[g.nodes.find((n) => n.id === selected.id)!.kind]
      : selected.type === "leg" ? `Leg ${g.legs.findIndex((l) => l.id === selected.id) + 1}` : "The end";
    done(remove(g, selected), null, selected.type === "end" ? "End cleared." : `${what} deleted.`);
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA");
      if (e.key === "Escape") {
        // Esc first cancels a part being placed, then lets go of the selection
        if (tool || legStart) { setTool(null); setLegStart(null); } else if (!typing) setSel(null);
      }
      if (!typing && (e.key === "Delete" || e.key === "Backspace") && selected) { e.preventDefault(); removeSel(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const details = selected && !holding ? selected : null;
  const node = selected?.type === "node" ? g.nodes.find((n) => n.id === selected.id) : undefined;
  const leg = selected && selected.type !== "node" ? g.legs.find((l) => l.id === selected.id) : undefined;
  const legNo = leg ? g.legs.indexOf(leg) + 1 : 0;
  const start = legStart && tool?.t === "leg" ? legStart : null;
  const setNode = (patch: Partial<{ kind: NodeKind; size: string; code: string; notStock: boolean }>) =>
    node && onGraph({ ...g, nodes: g.nodes.map((n) => {
      if (n.id !== node.id) return n;
      const { notStock: _, ...rest } = { ...n, ...patch };
      return patch.notStock ?? n.notStock ? { ...rest, notStock: true } : rest;
    }) });

  return (
    <div className={`cust${details ? " cust--details" : ""}`}>
      <nav className="cust__parts" aria-label={`${label} parts`}>
        <PartGroup title="Top">
          {(["masterlink", "assembly"] as const).map((k) => {
            const t: Tool = { t: "node", kind: k };
            return <PartButton key={k} tool={t} armed={sameTool(tool, t)} onPick={(kb) => pick(t, kb)} label={NODE_LABEL[k]}
              glyph={<g transform={k === "assembly" ? "scale(0.3) translate(0 -26)" : "scale(0.5)"}><NodeGlyph node={MASTERLINK(k)} /></g>} />;
          })}
        </PartGroup>
        <PartGroup title="Legs">
          {(["wire", "chain"] as const).map((m) => {
            const t: Tool = { t: "leg", material: m };
            return <PartButton key={m} tool={t} armed={sameTool(tool, t)} onPick={(kb) => pick(t, kb)} label={m === "wire" ? "Wire rope" : "Chain"}
              glyph={m === "wire" ? <line x1={-24} y1={0} x2={24} y2={0} className="pd-rope" /> : <g>{[-18, -6, 6, 18].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={7} ry={i % 2 ? 1.6 : 4.5} />)}</g>} />;
          })}
        </PartGroup>
        <PartGroup title="Rope ends">
          {PLACE_TERMS.map((k) => {
            const t: Tool = { t: "term", kind: k };
            return <PartButton key={k} tool={t} armed={sameTool(tool, t)} onPick={(kb) => pick(t, kb)} label={TERM_LABEL[k]}
              glyph={<g transform="translate(18 0) scale(0.75)"><line x1={-60} y1={0} x2={-40} y2={0} className="pd-rope" /><TermGlyph kind={k} /></g>} />;
          })}
        </PartGroup>
        <PartGroup title="Fittings">
          {FITTINGS.map((k) => {
            const t: Tool = { t: "fit", kind: k };
            return <PartButton key={k} tool={t} armed={sameTool(tool, t)} onPick={(kb) => pick(t, kb)} label={FITTING_LABEL[k]}
              glyph={<g transform="translate(-18 0) scale(0.75)"><FittingGlyph kind={k} /></g>} />;
          })}
        </PartGroup>
      </nav>

      <div className="cust__canvas">
        <div className="cust__bar">
          <p className="cust__hint">{hintFor(tool, !!start)}</p>
          <Button variant="quiet" onClick={onStartAgain}>Start again</Button>
          <Button variant="primary" onClick={onDone}>{doneLabel}</Button>
        </div>
        <SlingSvg graph={g} selected={selected} onItemDown={onItemDown} svgRef={svgRef} viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
          svgProps={{
            className: `pd-svg pd-svg--edit${tool ? " is-placing" : ""}`,
            onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerLeave: () => setHover(null),
            onDragOver: (e) => e.preventDefault(), onDrop,
          }}
          empty={<text x={CANVAS.width / 2} y={CANVAS.height / 2} textAnchor="middle" className="cust__empty">Drag a part here, or pick one and click.</text>}>
          {start && hover && <line x1={start.x} y1={start.y} x2={hover.x} y2={hover.y} className="pd-ghost" />}
        </SlingSvg>
        <p className="sr-only" role="status" aria-live="polite">{say}</p>
      </div>

      {details && (
        <aside className="cust__details" aria-label="Details">
          {node && (<>
            <h3 className="cust__title">{NODE_LABEL[node.kind]}</h3>
            <label>Kind
              <select value={node.kind} onChange={(e) => setNode({ kind: e.target.value as NodeKind })}>
                <option value="masterlink">Masterlink</option><option value="assembly">Masterlink assembly</option>
              </select>
            </label>
            <PartPicker list="masterlinkSizes" label="Size" value={node.size} notStock={node.notStock} placeholder="e.g. 25B7"
              onChange={(v, notStock) => setNode({ size: v, notStock })} />
            <label>Type code<input value={node.code} placeholder="e.g. Gunnebo PO" onChange={(e) => setNode({ code: e.target.value })} /></label>
          </>)}
          {leg && details.type === "leg" && (<>
            <h3 className="cust__title">Leg {legNo}</h3>
            <label>Finished length (m)
              <input type="number" min={0} step={0.5} value={leg.length || ""} onChange={(e) => onGraph(updateLeg(g, leg.id, (l) => ({ ...l, length: Number(e.target.value) })))} />
            </label>
            <RopeFields rope={leg.rope} onChange={(r) => onGraph(updateLeg(g, leg.id, (l) => ({
              ...l, rope: r,
              // chain takes no rope ends
              ...(r.material === "chain" ? { endA: { ...l.endA, term: "none" as const }, endB: { ...l.endB, term: "none" as const } } : {}),
            })))} />
            {g.legs.length > 1 && <Button onClick={() => done(ropeForAll(g, leg.id), details, `Every ${leg.rope.material === "chain" ? "chain" : "wire rope"} leg now uses this ${leg.rope.material === "chain" ? "chain" : "rope"}.`)}>Use this {leg.rope.material === "chain" ? "chain" : "rope"} for all legs</Button>}
            <EndFields title="Top end" e={leg.endA} chain={leg.rope.material === "chain"} onChange={(x) => onGraph(setEnd(g, leg.id, "a", () => x))} />
            <EndFields title="Bottom end" e={leg.endB} chain={leg.rope.material === "chain"} onChange={(x) => onGraph(setEnd(g, leg.id, "b", () => x))} />
          </>)}
          {leg && details.type === "end" && (<>
            <h3 className="cust__title">Leg {legNo}, {details.which === "a" ? "top" : "bottom"} end</h3>
            <EndFields e={details.which === "a" ? leg.endA : leg.endB} chain={leg.rope.material === "chain"}
              onChange={(x) => onGraph(setEnd(g, leg.id, details.which, () => x))} />
          </>)}
          <Button variant="danger" onClick={removeSel}>
            {details.type === "end" ? "Clear this end" : details.type === "leg" ? `Delete leg ${legNo}` : `Delete ${node ? NODE_LABEL[node.kind].toLowerCase() : "part"}`}
          </Button>
        </aside>
      )}
    </div>
  );
}

function PartGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="cust__group" role="group" aria-label={title}><h3 className="cust__group-title" aria-hidden="true">{title}</h3>{children}</div>;
}

function RopeFields({ rope, onChange }: { rope: RopeSpec; onChange: (r: RopeSpec) => void }) {
  const chain = rope.material === "chain";
  const ns = (f: "size" | "construction" | "finish" | "grade") => !!rope.notStock?.includes(f);
  const set = (f: "construction" | "finish" | "grade") => (v: string, notStock: boolean) => onChange(flagRope({ ...rope, [f]: v }, f, notStock));
  return (<>
    <label>Made of
      <select value={rope.material} onChange={(e) => {
        const m = e.target.value as Material;
        onChange(m === "chain" ? { material: "chain", size: 16, construction: "", finish: "", grade: "G80" } : { material: "wire", size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" });
      }}>
        <option value="wire">Wire rope</option><option value="chain">Chain</option>
      </select>
    </label>
    <PartPicker numeric list={chain ? "chainSizes" : "wireSizes"} label="Size" value={String(rope.size)} notStock={ns("size")}
      onChange={(v, notStock) => { const d = Number(v); if (d) onChange(flagRope({ ...rope, size: d }, "size", notStock)); }} />
    {chain ? (
      <PartPicker list="chainGrades" label="Grade" value={rope.grade} notStock={ns("grade")} onChange={set("grade")} />
    ) : (<>
      <PartPicker list="constructions" label="Construction" value={rope.construction} notStock={ns("construction")} onChange={set("construction")} />
      <PartPicker list="finishes" label="Finish" value={rope.finish} notStock={ns("finish")} onChange={set("finish")} />
    </>)}
  </>);
}

/** A leg end: the rope end (wire only) and any fitting on it, with the fitting's size and type code. */
function EndFields({ title, e, chain, onChange }: { title?: string; e: End; chain: boolean; onChange: (e: End) => void }) {
  const { lists } = usePartLists();
  const terms: TermKind[] = [...new Set<TermKind>([...WIRE_TERMS, e.term])].filter((t) => t !== "none");
  const body = (<>
    {!chain && (
      <label>Rope end
        <select value={e.term === "none" ? "plain" : e.term} onChange={(x) => onChange({ ...e, term: x.target.value as TermKind })}>
          {terms.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
        </select>
      </label>
    )}
    <label>Fitting
      <select value={e.fitting} onChange={(x) => onChange(reflagFitting({ ...e, fitting: x.target.value as FittingKind }, lists))}>
        {(["none", ...FITTINGS] as FittingKind[]).map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
      </select>
    </label>
    {e.fitting !== "none" && (<>
      <PartPicker list={fittingList(e.fitting)} label="Fitting size" value={e.fittingSize} notStock={e.notStock} placeholder={chain ? "e.g. 16" : "e.g. 4.75T"}
        onChange={(v, notStock) => onChange(withFittingSize(e, v, notStock))} />
      <label>Type code<input value={e.fittingCode} placeholder="e.g. Bk, Bow Sp" onChange={(x) => onChange({ ...e, fittingCode: x.target.value })} /></label>
    </>)}
  </>);
  return title ? <fieldset className="cust__end"><legend>{title}</legend>{body}</fieldset> : body;
}
