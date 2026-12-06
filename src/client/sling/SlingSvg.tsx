// Draws a sling graph as a line drawing, like the paper FW. Read-only drawings crop to what is drawn.
import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type Ref } from "react";
import { anchorPoint, FITTING_LABEL, type End, type FittingKind, type Graph, type GNode, type Leg, type TermKind } from "../../shared/sling";

import type { Target } from "../../shared/custom";
export type { Target };

/** How far each termination reaches in from the outer end; the rope stops where it starts. */
export const TERM_LEN: Record<TermKind, number> = {
  none: 0, plain: 0, "thimble-eye": 40, "soft-eye": 56, "solid-thimble": 40, "closed-socket": 38, "open-socket": 38,
  "fused-tapered": 22, seizing: 12, stopper: 14,
};
const FIT_LEN: Record<FittingKind, number> = { none: 0, hammerlock: 22, link: 18, "eye-hook": 46, "clevis-hook": 46, "grab-hook": 40, shackle: 34 };

export function TermGlyph({ kind }: { kind: TermKind }) {
  // Drawn from x = -len (leg side) to x = 0 (outer end).
  switch (kind) {
    case "thimble-eye":
      return <g><rect x={-40} y={-4} width={12} height={8} rx={1.5} /><path d="M-28 -3 C-14 -13 0 -11 0 0 C0 11 -14 13 -28 3" /><path d="M-24 -1.5 C-14 -8 -4 -7 -4 0 C-4 7 -14 8 -24 1.5" /></g>;
    case "soft-eye":
      return <g><rect x={-56} y={-4} width={12} height={8} rx={1.5} /><path d="M-44 -2 C-24 -10 0 -10 0 0 C0 10 -24 10 -44 2" /></g>;
    case "solid-thimble":
      return <g><rect x={-40} y={-4} width={12} height={8} rx={1.5} /><path d="M-28 -3 C-14 -14 0 -12 0 0 C0 12 -14 14 -28 3" /><circle cx={-10} cy={0} r={5} /></g>;
    case "closed-socket":
      return <g><path d="M-38 -3 L-16 -8 L-16 8 L-38 3 Z" /><circle cx={-7} cy={0} r={7} /></g>;
    case "open-socket":
      return <g><path d="M-38 -3 L-18 -8 L-18 8 L-38 3 Z" /><path d="M-18 -8 L0 -8 M-18 8 L0 8 M-3 -11 L-3 11" /></g>;
    case "fused-tapered":
      return <path d="M-22 -2.5 L0 -0.5 M-22 2.5 L0 0.5" />;
    case "seizing":
      return <g><line x1={-12} y1={0} x2={0} y2={0} className="pd-rope" /><path d="M-11 -5 L-11 5 M-7 -5 L-7 5 M-3 -5 L-3 5" /></g>;
    case "stopper":
      return <rect x={-14} y={-5} width={14} height={10} rx={2} />;
    default:
      return null;
  }
}

export function FittingGlyph({ kind }: { kind: FittingKind }) {
  // Drawn from x = 0 (joins the leg) outwards.
  switch (kind) {
    case "hammerlock":
      return <g><path d="M0 -7 L22 -7 M0 7 L22 7 M0 -7 C-4 -7 -4 7 0 7 M22 -7 C26 -7 26 7 22 7" /><path d="M11 -7 L11 7" /></g>;
    case "link":
      return <ellipse cx={9} cy={0} rx={9} ry={5} />;
    case "eye-hook":
      return <g><circle cx={5} cy={0} r={5} /><path d="M10 0 L22 0 C40 0 46 12 38 20 C32 26 22 22 22 14" /><path d="M22 14 L26 4" /></g>;
    case "clevis-hook":
      return <g><path d="M0 -6 L8 -6 M0 6 L8 6 M3 -8 L3 8 M8 -6 L8 6 M8 0 L22 0 C40 0 46 12 38 20 C32 26 22 22 22 14" /><path d="M22 14 L26 4" /></g>;
    case "grab-hook":
      return <g><path d="M0 -6 L8 -6 M0 6 L8 6 M3 -8 L3 8 M8 -6 L8 6 M8 0 L18 0 C34 -2 40 8 32 14 L20 14" /><path d="M24 8 L36 8" /></g>;
    case "shackle":
      return <g><path d="M0 -9 L14 -9 C34 -9 34 9 14 9 L0 9" /><path d="M0 -12 L0 12" /></g>;
    default:
      return null;
  }
}

export function NodeGlyph({ node }: { node: GNode }) {
  if (node.kind === "assembly")
    return <g><ellipse cx={0} cy={0} rx={20} ry={30} /><ellipse cx={-17} cy={50} rx={10} ry={22} /><ellipse cx={17} cy={50} rx={10} ry={22} /></g>;
  return <ellipse cx={0} cy={0} rx={22} ry={36} />;
}

const short: Record<FittingKind, string> = { none: "", hammerlock: "hammerlock", link: "link", "eye-hook": "eye hook", "clevis-hook": "clevis hook", "grab-hook": "grab hook", shackle: "shackle" };
function endLabel(e: End, size: number, chain: boolean) {
  if (e.fitting === "none") return "";
  const sz = e.fittingSize ? `${e.fittingSize}${/^\d+(\.\d+)?$/.test(e.fittingSize) ? "mm" : ""} ` : "";
  return `${sz}${short[e.fitting]}${e.fittingCode ? ` ${e.fittingCode}` : ""}`.trim() || (chain ? `${size}mm` : FITTING_LABEL[e.fitting]);
}

const ropeText = (l: Leg) => l.rope.material === "chain" ? `${l.rope.size}mm ${l.rope.grade} chain` : `${l.rope.size}mm ${l.rope.construction} ${l.rope.finish}`;

function EndText({ x, y, anchor, text }: { x: number; y: number; anchor: "start" | "middle" | "end"; text: string }) {
  // Two lines: part, then its type code (anything after the part name).
  const m = text.match(/^(.*?(?:hook|shackle|hammerlock|link))\s*(.*)$/);
  const [a, b] = m ? [m[1]!, m[2]!] : [text, ""];
  return <text x={x} y={y} textAnchor={anchor} className="pd-label"><tspan x={x}>{a}</tspan>{b && <tspan x={x} dy={14} className="pd-label--quiet">{b}</tspan>}</text>;
}

function ChainBody({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.floor(len / 13));
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n;
        return <ellipse key={i} cx={x1 + (x2 - x1) * t} cy={y1 + (y2 - y1) * t} rx={8} ry={i % 2 ? 1.6 : 4.5} transform={`rotate(${ang} ${x1 + (x2 - x1) * t} ${y1 + (y2 - y1) * t})`} />;
      })}
    </g>
  );
}

export function legGeometry(g: Graph, l: Leg) {
  const A = anchorPoint(g, l.a);
  const B = anchorPoint(g, l.b);
  const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
  const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
  const insetA = TERM_LEN[l.endA.term] + FIT_LEN[l.endA.fitting];
  const insetB = TERM_LEN[l.endB.term] + FIT_LEN[l.endB.fitting];
  return {
    A, B, ux, uy,
    bodyA: { x: A.x + ux * insetA, y: A.y + uy * insetA },
    bodyB: { x: B.x - ux * insetB, y: B.y - uy * insetB },
  };
}

function EndAt({ at, dirDeg, e }: { at: { x: number; y: number }; dirDeg: number; e: End }) {
  const f = FIT_LEN[e.fitting];
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${dirDeg})`}>
      <g transform={`translate(${-f} 0)`}><TermGlyph kind={e.term} /><FittingGlyph kind={e.fitting} /></g>
    </g>
  );
}

/**
 * A fixed frame for the Guided preview, by leg count, so the drawing keeps a steady size between steps
 * instead of re-cropping as parts and labels are added. Wide enough for the longest end labels, and no wider,
 * so the labels stay as large as the pane allows. Screen only.
 */
export const steadyViewBox = (legs: number) => (legs === 1 ? "40 90 640 115" : "25 15 550 510");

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
};

export function SlingSvg({ graph, height = 480, selected, onItemDown, svgRef, svgProps, children, empty, viewBox, backdrop }: Props) {
  // Read-only drawings crop to what is drawn so the sling fills its space; the editable canvas keeps fixed coordinates.
  const fit = !onItemDown;
  const content = useRef<SVGGElement>(null);
  const [box, setBox] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!fit || !content.current) return;
    if (typeof content.current.getBBox !== "function") return; // simulated DOM in tests has no layout
    const b = content.current.getBBox();
    let w = b.width + 40, h = b.height + 32;
    // a steady shape (between 6:5 and 2:1) so the drawing doesn't jump in size as parts are added
    if (w / h < 1.2) w = h * 1.2; else if (w / h > 2) h = w / 2;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const next = b.width && b.height ? `${Math.floor(cx - w / 2)} ${Math.floor(cy - h / 2)} ${Math.ceil(w)} ${Math.ceil(h)}` : null;
    if (next !== box) setBox(next);
  });
  const isSel = (t: Target) => !!selected && selected.type === t.type && selected.id === t.id && (t.type !== "end" || (selected.type === "end" && selected.which === t.which));
  const legLabelSeen = new Set<string>();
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
              first ? endLabel(first.endA, first.rope.size, first.rope.material === "chain") : "",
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
        const labA = endLabel(l.endA, l.rope.size, chain);
        const labB = endLabel(l.endB, l.rope.size, chain);
        return (
          <g key={l.id} className={`pd-leg${sel ? " is-sel" : ""}`}>
            <g onPointerDown={onItemDown ? (e) => onItemDown(e, { type: "leg", id: l.id }) : undefined}>
              {chain ? <ChainBody x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} /> : <line x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} className="pd-rope" />}
              <line x1={bodyA.x} y1={bodyA.y} x2={bodyB.x} y2={bodyB.y} className="pd-hit pd-hit--line" />
            </g>
            <g className={isSel({ type: "end", id: l.id, which: "a" }) ? "is-sel" : ""}><EndAt at={A} dirDeg={deg + 180} e={l.endA} /></g>
            <g className={isSel({ type: "end", id: l.id, which: "b" }) ? "is-sel" : ""}><EndAt at={B} dirDeg={deg} e={l.endB} /></g>
            {onItemDown && (["a", "b"] as const).map((w) => {
              const p = w === "a" ? A : B;
              return <circle key={w} cx={p.x} cy={p.y} r={13} className="pd-hit pd-endhit" onPointerDown={(e) => onItemDown(e, { type: "end", id: l.id, which: w })} />;
            })}
            <text x={mid.x + nx * 24 * side} y={mid.y + ny * 24 * side + 5} textAnchor="middle" className="pd-len">{l.length ? `${l.length} m` : "? m"}</text>
            {showRope && <text x={mid.x - nx * 18 * side} y={mid.y - ny * 18 * side + 5} textAnchor="middle" className="pd-label pd-label--quiet">{rt}</text>}
            {labB && <EndText x={B.x + ux * 10} y={B.y + uy * 10 + (Math.abs(uy) > 0.5 ? 14 + (graph.legs.length > 2 && li % 2 ? 30 : 0) : 4)} anchor={Math.abs(uy) > 0.5 ? "middle" : "start"} text={labB} />}
            {labA && !fromNode && <EndText x={A.x - ux * 10} y={A.y - uy * 10 + 4} anchor="end" text={labA} />}
          </g>
        );
      })}
      {children}
      </g>
    </svg>
  );
}
