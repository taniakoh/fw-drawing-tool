// What Custom draws over the sling while a part is dragged, and never prints: where a leg hung before, which way it can
// go, why it rests where it does, and the masterlink a loose end would hang on. See docs/research/drag-feedback.md.
import { canMove, evenMarks, type Point, type Target } from "../../shared/custom";
import { anchorPoint, CANVAS, END_MARGIN, type Graph } from "../../shared/sling";

/** How far under a leg's bottom its equal gaps are marked, and how far to each side its arrows stand. */
const ROW = 15, SIDE = 40;

/** `start`: the drawing when the part was taken hold of. `which`: the end of a held leg that moves. */
export function DragMarks({ g, start, held, which }: { g: Graph; start: Graph; held: Target; which: "a" | "b" }) {
  if (held.type === "node") return null;
  const l = g.legs.find((x) => x.id === held.id), was = start.legs.find((x) => x.id === held.id);
  if (!l || !was) return null;
  const ends = (graph: Graph, leg: typeof l) => [anchorPoint(graph, leg.a), anchorPoint(graph, leg.b)] as const;
  const now = ends(g, l), then = ends(start, was);
  const moved = Math.max(...now.map((p, i) => Math.hypot(p.x - then[i]!.x, p.y - then[i]!.y))) > 6;
  const tip = now[which === "a" ? 0 : 1];
  const loose = !("node" in was.a) && !("node" in was.b);
  // a loose end just hung: the masterlink that took it
  const on = loose ? g.nodes.find((n) => [l.a, l.b].some((a) => "node" in a && a.node === n.id)) : undefined;
  const swings = !loose && canMove(g, held) === "sideways";
  return (
    <g className="pd-drag" aria-hidden="true">
      {moved && <line x1={then[0].x} y1={then[0].y} x2={then[1].x} y2={then[1].y} className="pd-drag__was" />}
      {loose && held.type === "end" && !on && g.nodes.map((n) => <circle key={n.id} cx={n.x} cy={n.y} r={46} className="pd-can-drop" />)}
      {on && <circle cx={on.x} cy={on.y} r={46} className="pd-drop-target pd-drop-target--node" />}
      {swings && <Sides tip={tip} />}
      {swings && <Even g={g} id={held.id} tip={tip} />}
    </g>
  );
}

/** An arrow to each side a hung leg can still swing; none at the edge of the drawing area. */
function Sides({ tip }: { tip: Point }) {
  return (<>
    {[-1, 1].filter((d) => (d < 0 ? tip.x > END_MARGIN + 1 : tip.x < CANVAS.width - END_MARGIN - 1)).map((d) => {
      const x = tip.x + d * SIDE;
      return <path key={d} d={`M ${x - d * 12} ${tip.y} H ${x} M ${x - d * 5} ${tip.y - 5} L ${x} ${tip.y} L ${x - d * 5} ${tip.y + 5}`} className="pd-drag__way" />;
    })}
  </>);
}

/** The equal gaps a leg resting on an even place makes, marked with matching bars under the legs' bottoms. */
function Even({ g, id, tip }: { g: Graph; id: string; tip: Point }) {
  const m = evenMarks(g, id);
  if (!m) return null;
  const y = tip.y + ROW;
  return (
    <g className="pd-drag__even">
      {m.plumb && <line x1={tip.x} y1={m.plumb} x2={tip.x} y2={y} className="pd-drag__plumb" />}
      {m.gaps.map(([a, b]) => <path key={a} d={`M ${a} ${y} H ${b} M ${a} ${y - 6} V ${y + 6} M ${b} ${y - 6} V ${y + 6}`} />)}
    </g>
  );
}
