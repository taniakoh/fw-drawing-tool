// Custom drawing: a parts list down the side, the drawing, and a details panel for what is selected.
// Place a part by dragging it onto the drawing, or by picking it and clicking where it goes.
// With the keyboard, pressing a part places it in a sensible spot (or on the selected leg end).
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import {
  addLeg, addNode, CANVAS, canMove, defaultSpot, inside, nodeAt, dragLength, dragPart, endAt, exists, fitView, LENGTH_BIG_STEP, LENGTH_STEP, legsShrunk, MOVE_STEP, nudgePart, partUnder, stepLength,
  legAt, nudgeLength, putClutch, putFitting, putTerm, remove, ropeForAll, ropeOnLeg, setEnd, setLengths, updateLeg, WHOLE, atIn, atOut, clampView, resizeView, widenView, zoomPercent, zoomTo, zoomView,
  type LengthHandle, type Point, type Room, type Target, type View,
} from "../../shared/custom";
import {
  anchorPoint, CHAIN_START, clutchOnLeg, parseEyeSize, FITTING_LABEL, flagRope, toScale, withFinish, NODE_LABEL, offered, TERM_LABEL, TERM_LEN, variantPartOf, withEyeSize, withFitting, withTerm, WIRE_TERMS,
  type Clutch, type End, type FittingKind, type Graph, type Leg, type Material, type NodeKind, type RopeSpec, type TermKind,
} from "../../shared/sling";
import { Button, IconButton } from "../ui/controls";
import { MenuButton } from "../ui/aria";
import { PartPicker, usePartLists } from "../parts";
import { ropeSizeList } from "../../shared/parts";
import { DragMarks } from "./DragMarks";
import { ClipFields, FittingSizePicker, TypePicker } from "./FittingPickers";
import { ChainBody, CLUTCH_LEN, ClutchGlyph, FittingGlyph, lengthKey, NodeGlyph, SlingSvg, TermGlyph, type LengthEvents } from "./SlingSvg";

/** What a pick-and-click places. */
type Tool =
  | { t: "node"; kind: NodeKind }
  | { t: "leg"; material: Material }
  | { t: "term"; kind: TermKind }
  | { t: "fit"; kind: FittingKind }
  | { t: "clutch" };

const sameTool = (a: Tool | null, b: Tool) => !!a && JSON.stringify(a) === JSON.stringify(b);
const FITTINGS: FittingKind[] = ["hammerlock", "link", "shackle", "hook"];
/** "Plain" is what clearing an end gives, so it isn't a part to place. */
const PLACE_TERMS = WIRE_TERMS.filter((t) => t !== "plain");
const MASTERLINK = (kind: NodeKind) => ({ id: "", kind, size: "", code: "", x: 0, y: 0 });
/** A dropped leg hangs straight down this far from where it was dropped. */
const LEG_DROP = 220;

function toolName(t: Tool) {
  switch (t.t) {
    case "node": return NODE_LABEL[t.kind].toLowerCase();
    case "leg": return t.material === "wire" ? "wire rope leg" : "chain leg";
    case "term": return TERM_LABEL[t.kind].toLowerCase();
    case "fit": return FITTING_LABEL[t.kind].toLowerCase();
    case "clutch": return "shortening clutch";
  }
}

const CHAIN_NO_TERM = "Chain takes no rope ends. Put a fitting on it instead.";
/** Why a shortening clutch can't go on this leg, or nothing if it can. */
function clutchWhyNot(leg: Leg, no: number) {
  if (leg.rope.material !== "chain") return "A shortening clutch goes on chain legs only.";
  if (leg.clutch) return no ? `Leg ${no} already has a shortening clutch.` : "This leg already has a shortening clutch.";
  return null;
}
/** Why a rope end, fitting or clutch let go away from any leg didn't go in, and what would let it. */
function missWhy(g: Graph, t: Tool) {
  if (t.t === "clutch") {
    return g.legs.some((l) => l.rope.material === "chain") ? "Put it on a chain leg." : "Draw a chain leg first. A clutch goes on chain only.";
  }
  if (g.legs.length === 0) return `Draw a leg first, then add the ${toolName(t)}.`;
  if (t.t === "term" && g.legs.every((l) => l.rope.material === "chain")) return "These legs are chain: chain takes no rope ends.";
  return "Put it on the end of a leg (the circles).";
}

/** What a press on the drawing will do. A finger taps, and can't drag a part from the list: there a drag scrolls the list. */
function hintFor(tool: Tool | null, legStart: boolean, drawn: boolean, touch: boolean) {
  const Click = touch ? "Tap" : "Click";
  if (legStart) return `Now ${Click.toLowerCase()} where the leg ends.`;
  if (!tool) return drawn ? `${Click} a part to edit it. Drag it to move it. ${Click} a length to type it.` : touch ? EMPTY_TOUCH : "Drag a part onto the drawing, or pick one and click where it goes.";
  switch (tool.t) {
    case "node": return `${Click} the drawing to place the ${toolName(tool)}.`;
    case "leg": return `${Click} a masterlink or where the leg starts, then where it ends.`;
    case "clutch": return `${Click} a chain leg to put the shortening clutch on it.`;
    default: return `${Click} a leg end to put the ${toolName(tool)} on it.`;
  }
}
const EMPTY_TOUCH = "Tap a part in the list, then tap where it goes.";
/** Is a finger the main pointer here? */
const byTouch = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** A part being carried from the parts list to the drawing. */
type Carry = { tool: Tool; label: string; glyph: React.ReactNode; going: boolean };
/** Where a carried part would land: on a leg end or a leg it can go on, on one it can't, or just on the drawing. */
type Hot =
  | { t: "end"; id: string; which: "a" | "b"; at: Point }
  | { t: "leg"; id: string; a: Point; b: Point }
  /** A new leg over a masterlink: it will hang there. */
  | { t: "node"; at: Point }
  /** It can't go here: why, and the leg end or leg it was over, if any. */
  | { t: "no"; why: string; at?: Point }
  | null;
/** While a part is carried, how near a leg end or leg counts as on it: more than for a click, as a part is bigger than a pointer. */
const CARRY_END_REACH = 52;
const CARRY_LEG_REACH = 28;
/** How long a message saying why a part didn't go in stays on screen. */
const NOTICE_MS = 4500;
/** How far the pointer moves before a press on a part becomes a drag, not a click. */
const DRAG_START = 4;
/** The same for a finger, which is less steady. */
const DRAG_START_TOUCH = 10;
/** What one press of − or + changes a length by, in metres. */
const LENGTH_NUDGE = 0.1;
/** How near the selected leg a drag still moves it though another leg is nearer, in drawing units. */
const OWN_REACH = 16;

/** A press on the drawing that may become a drag: where it was, and the drawing's scale on screen. */
type Hold = { x: number; y: number; slack: number; scale: number; moved: boolean };
/**
 * How far a held part has been dragged, in drawing units; null while the press is still a click. Counted from where the
 * pointer left that allowance, so the part sets off from where it is and never jumps to the pointer.
 */
function pulledBy(h: Hold, e: { clientX: number; clientY: number }): Point | null {
  const dx = e.clientX - h.x, dy = e.clientY - h.y;
  if (!h.moved) {
    const far = Math.hypot(dx, dy);
    if (far < h.slack) return null;
    h.moved = true;
    h.x += (dx / far) * h.slack;
    h.y += (dy / far) * h.slack;
  }
  return { x: (e.clientX - h.x) / h.scale, y: (e.clientY - h.y) / h.scale };
}

function PartButton({ armed, onPick, onCarry, carried, label, glyph }: {
  armed: boolean; onPick: (keyboard: boolean) => void; onCarry: (e: RPointerEvent<HTMLButtonElement>) => void;
  carried: boolean; label: string; glyph: React.ReactNode;
}) {
  return (
    <button type="button" className={`cust-part${armed ? " is-on" : ""}${carried ? " is-carried" : ""}`} aria-pressed={armed}
      // detail 0: pressed with the keyboard, which places the part at once instead of waiting for a click on the drawing
      onClick={(e) => onPick(e.detail === 0)}
      onPointerDown={onCarry}>
      <svg viewBox="-30 -24 60 48" className="cust-part__glyph" aria-hidden="true">{glyph}</svg>
      <span>{label}</span>
    </button>
  );
}

/** How much rope shows going into a rope end that stands on its own (in the parts list, or carried). */
const ROPE_STUB = 20;
/** A rope end with a short length of rope running right up to it: no gap, however short the end is. */
const TermWithRope = ({ kind }: { kind: TermKind }) => (
  <g><line x1={-TERM_LEN[kind] - ROPE_STUB} y1={0} x2={-TERM_LEN[kind]} y2={0} className="pd-rope" /><TermGlyph kind={kind} /></g>
);

/** A carried part as it will be drawn, at the drawing's scale, its top (or the leg end it goes on) at 0,0. `hang`: where a leg's bottom is from its top. */
function CarryGlyph({ tool, hang }: { tool: Tool; hang: Point }) {
  switch (tool.t) {
    case "node": return <NodeGlyph node={MASTERLINK(tool.kind)} />;
    case "leg": return <line x1={0} y1={0} x2={hang.x} y2={hang.y} className={tool.material === "wire" ? "pd-rope" : undefined} />;
    // rope ends and fittings point down, as on a bottom end
    case "term": return <g transform="rotate(90)"><TermWithRope kind={tool.kind} /></g>;
    case "fit": return <g transform="rotate(90)"><FittingGlyph kind={tool.kind} /></g>;
    case "clutch": return <g transform="rotate(90)"><ClutchGlyph /></g>;
  }
}

/** What the details panel takes from the drawing's width: its column and the gap beside it (.cust--details in sling.css). */
const PANEL_ROOM = 280 + 16;
/** On an upright tablet the panel opens under the drawing, and takes this much of its height (--cust-panel in sling.css). */
const PANEL_ROOM_UNDER = 300;
/** Where the panel opens, as in sling.css. On anything smaller it goes below, and takes nothing from the drawing. */
const PANEL_BESIDE = "(min-width: 900px)";
const PANEL_UNDER = "(min-width: 701px) and (max-width: 899.98px) and (min-height: 900px)";
const NO_ROOM: Room = { right: 0, bottom: 0 };
/** The room the details panel opens into on this screen. */
function panelRoom(): Room {
  if (typeof matchMedia !== "function") return NO_ROOM;
  if (matchMedia(PANEL_BESIDE).matches) return { right: PANEL_ROOM, bottom: 0 };
  return matchMedia(PANEL_UNDER).matches ? { right: 0, bottom: PANEL_ROOM_UNDER } : NO_ROOM;
}

/** The zoom levels the zoom menu offers besides Fit. (Out past about 90% the drawing area is already whole on a laptop.) */
const ZOOM_STEPS = [100, 200, 400];

export function CustomEditor({ graph, onGraph, label, active, full = false, onStartAgain, onDone, doneLabel }: {
  graph: Graph;
  onGraph: (g: Graph) => void;
  label: string;
  /** Only the sling on screen listens for Delete and Esc. */
  active: boolean;
  /** In full screen; the drawing is fitted again when this changes, to the bigger (or smaller) area. */
  full?: boolean;
  onStartAgain: () => void;
  onDone: () => void;
  doneLabel: string;
}) {
  /**
   * The drawing as it is mid-drag. A drag (a part, a leg end, a length arrow) changes only this, at most once a frame;
   * the FW gets the result once, when the drag ends. Otherwise every pointer move would redraw the whole FW page.
   */
  const [draft, setDraft] = useState<Graph | null>(null);
  const draftRef = useRef<Graph | null>(null);
  const g = draft ?? graph;
  const [tool, setTool] = useState<Tool | null>(null);
  const [sel, setSel] = useState<Target | null>(null);
  const [legStart, setLegStart] = useState<Point | null>(null);
  /** Where the pointer is, for the line drawn while a leg is drawn. Kept out of state: hovering redraws nothing. */
  const hover = useRef<Point | null>(null);
  const legLine = useRef<SVGLineElement>(null);
  const [say, setSay] = useState("");
  /** Why the last part didn't go in, or (`calm`) what else a change did, shown where the hint is, for a few seconds. */
  const [notice, setNotice] = useState<{ text: string; n: number; calm: boolean } | null>(null);
  const noticeN = useRef(0);
  const warn = (text: string, calm = false) => {
    setSay(text);
    const n = ++noticeN.current;
    setNotice({ text, n, calm });
    window.setTimeout(() => setNotice((x) => (x?.n === n ? null : x)), NOTICE_MS);
  };
  /** While a part is held, the details panel waits: opening it would narrow the drawing under the pointer. */
  const [holding, setHolding] = useState(false);
  /** A part held: what a drag moves, what a click selects, and the drawing when it was taken hold of. */
  const drag = useRef<{ target: Target; click: Target; start: Graph; hold: Hold; grab?: Point; group: string } | null>(null);
  /** The leg end a drag is moving, its leg's length shown beside it as it goes. */
  const [pulling, setPulling] = useState<{ id: string; which: "a" | "b" } | null>(null);
  /** What a press where the pointer is would move, lit up before it is taken hold of; while held, what is held. */
  const [hovered, setHovered] = useState<Target | null>(null);
  const light = (t: Target | null) => setHovered((h) => (JSON.stringify(h) === JSON.stringify(t) ? h : t));
  /** What is held, for the pointer's shape: a part moved, a loose leg turned by an end, or a length arrow pulled (with its own arrow). */
  const [grip, setGrip] = useState<{ how: "move" | "turn" } | { how: "size"; cursor: string } | null>(null);
  const drags = useRef(0);
  /** A length arrow held (#45): the drawing when it was taken hold of, where, and which way along the leg is longer. */
  const lenDrag = useRef<{ h: LengthHandle; start: Graph; hold: Hold; along: Point; key: string; group: string } | null>(null);
  /** The length arrow last changed from the keyboard, kept focused if the change redraws its dimension. */
  const lenFocus = useRef<string | null>(null);
  /**
   * A run of key presses on one length arrow: the legs it started on. A leg stepped to another's length shares its
   * dimension from then on, but the run keeps changing only the legs it started with, and stays one step to undo.
   */
  const lenRun = useRef<LengthHandle & { group: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = exists(g, sel) ? sel : null;
  /** What the details panel shows; it is open only while there is something. */
  const details = selected && !holding ? selected : null;

  /**
   * Undo and redo. Each edit is a step, except that edits in one group make one step between them: a whole drag, or
   * typing into one field of the details panel.
   */
  const hist = useRef<{ past: Graph[]; future: Graph[]; group: string | null }>({ past: [], future: [], group: null });
  const edit = (next: Graph, group: string | null = null) => {
    // against the FW's drawing, not a drag's draft: a whole drag is one step from where it started
    if (next === graph) return;
    const h = hist.current;
    if (!group || group !== h.group) h.past = [...h.past.slice(-99), graph];
    h.future = [];
    h.group = group;
    onGraph(next);
  };
  /** An edit that may have changed a length: says so when the other legs were drawn smaller to make room for it. */
  const editLength = (next: Graph, group: string | null = null, before = g, moved?: string) => {
    edit(next, group);
    if (legsShrunk(before, next, moved)) warn("Drawing made smaller to fit.", true);
  };
  const step = (back: boolean) => {
    const h = hist.current;
    const to = (back ? h.past : h.future).at(-1);
    if (!to) return;
    if (back) { h.past = h.past.slice(0, -1); h.future = [...h.future, g]; } else { h.future = h.future.slice(0, -1); h.past = [...h.past, g]; }
    h.group = null;
    onGraph(to);
    setSay(back ? "Undone." : "Redone.");
  };
  const canUndo = hist.current.past.length > 0;
  const canRedo = hist.current.future.length > 0;

  /**
   * The part of the drawing on screen, in the size the drawing has with the details panel open. With the panel closed
   * the drawing also shows the panel's room (on the right, or underneath on an upright tablet), so the panel opens over
   * spare room: nothing moves, and nothing fitted on screen is hidden. Fit shows the whole sling; zoom and pan move about it.
   */
  const [view, setView] = useState<View>(WHOLE);
  const pan = useRef<{ x: number; y: number; view: View; scale: number; slack: number; moved: boolean; to?: View } | null>(null);
  const [panning, setPanning] = useState(false);
  /** The view's width on screen, for the zoom level (100% is a drawing unit to a pixel), and the room the panel opens into. Without layout (tests), the drawing's own width. */
  const [area, setArea] = useState({ w: 0, room: NO_ROOM });
  const pxW = area.w || CANVAS.width;
  /** The view's size on screen: the drawing's, less the room kept for the panel while it is closed. */
  const measure = (svg: SVGSVGElement) => {
    const r = svg.getBoundingClientRect();
    const room = panelRoom();
    const open = rootRef.current?.classList.contains("cust--details");
    return { w: Math.max(0, r.width - (open ? 0 : room.right)), h: Math.max(0, r.height - (open ? 0 : room.bottom)), room };
  };
  /** What is drawn, labels and all, in drawing coordinates. Nothing without layout (tests). */
  const drawnBox = (svg: SVGSVGElement | null): View | null => {
    const content = svg?.querySelector<SVGGElement>(".pd-content");
    const b = typeof content?.getBBox === "function" ? content.getBBox() : null;
    return b && { x: b.x, y: b.y, w: b.width, h: b.height };
  };
  /** What the drawing shows of the view: with the panel closed, the room kept for it as well. */
  const viewBoxOf = (v: View) => {
    const b = widenView(v, area.w, details ? NO_ROOM : area.room);
    return `${b.x} ${b.y} ${b.w} ${b.h}`;
  };
  /** Can the view be zoomed to this level, within the zoom's limits? (A level past them is greyed in the menu.) */
  const canZoomTo = (percent: number) => {
    const w = (pxW * 100) / percent;
    return Math.abs(zoomTo(view, percent, pxW).w - w) < 0.5;
  };
  const fit = () => {
    const svg = svgRef.current;
    const r = svg && measure(svg);
    const aspect = r && r.w && r.h ? r.w / r.h : CANVAS.width / CANVAS.height;
    const drawn = g.nodes.length > 0 || g.legs.length > 0;
    setView(fitView(drawn ? drawnBox(svg) : null, aspect));
    if (r) { lastArea.current = r; setArea({ w: r.w, room: r.room }); }
  };
  /** The size on screen the view was last set for; a resize scales the view from it. */
  const lastArea = useRef<{ w: number; h: number; room: Room } | null>(null);
  // Custom opens fitted to the sling and scrolled into view.
  useLayoutEffect(() => {
    fit();
    rootRef.current?.scrollIntoView?.({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Going in or out of full screen fits the sling to the new area (after the first render, which fits already).
  const fullSeen = useRef(full);
  useLayoutEffect(() => {
    if (fullSeen.current === full) return;
    fullSeen.current = full;
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  /** A pointer position in drawing coordinates, wherever it is (for zooming about it). */
  const at = (e: { clientX: number; clientY: number }): Point | undefined => {
    const m = svgRef.current?.getScreenCTM?.();
    if (!m) return undefined;
    const r = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: r.x, y: r.y };
  };
  // When the window is resized (or a tablet turned) the drawing keeps its size and stays on the drawing area, but a sling
  // that showed whole still does: it is fitted again if it would be cut off. The details panel opening or closing isn't a resize: `measure` gives the same size either way, so the view is left alone.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === "undefined") return;
    lastArea.current ??= measure(svg);
    const ro = new ResizeObserver(() => {
      const r = measure(svg);
      const last = lastArea.current;
      if (last && last.w && last.h && r.w && r.h && (Math.abs(r.w - last.w) > 0.5 || Math.abs(r.h - last.h) > 0.5)) {
        const box = drawnBox(svg);
        const shown = !rootRef.current?.classList.contains("cust--details");
        const from = { ...last, room: shown ? last.room : NO_ROOM }, to = { ...r, room: shown ? r.room : NO_ROOM };
        setView((v) => resizeView(v, box && box.w && box.h ? box : null, from, to));
      }
      lastArea.current = r;
      setArea((a) => (a.w === r.w && a.room.right === r.room.right && a.room.bottom === r.room.bottom ? a : { w: r.w, room: r.room }));
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  // Ctrl + wheel (and a trackpad pinch, which the browser sends as one) zooms about the pointer. A wheel listener must be added by hand to be allowed to stop the page zooming.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const about = at(e);
      setView((v) => zoomView(v, Math.exp(-e.deltaY * 0.0015), about));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  /** A pointer position in drawing coordinates. Without layout (tests) it is the middle of the drawing. */
  const pt = (e: { clientX: number; clientY: number }): Point => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM?.();
    if (!svg || !m) return { x: CANVAS.width / 2, y: CANVAS.height / 2 };
    const r = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.round(Math.min(CANVAS.width, Math.max(0, r.x))), y: Math.round(Math.min(CANVAS.height, Math.max(0, r.y))) };
  };

  const done = (next: Graph, select: Target | null, message: string) => {
    edit(next);
    setSel(select);
    setSay(message);
    setNotice(null);
    // one pick places one part, however it was placed: a part still picked would change the next leg end clicked
    setTool(null);
  };
  const putOnEnd = (t: Extract<Tool, { t: "term" | "fit" }>, at: { id: string; which: "a" | "b" }) => {
    const leg = g.legs.find((l) => l.id === at.id);
    if (t.t === "term" && leg?.rope.material === "chain") { warn(CHAIN_NO_TERM); return; }
    const next = t.t === "term" ? putTerm(g, at.id, at.which, t.kind, lists) : putFitting(g, at.id, at.which, t.kind);
    done(next, { type: "end", ...at }, `${toolName(t)} put on leg ${g.legs.findIndex((l) => l.id === at.id) + 1}, ${at.which === "a" ? "top" : "bottom"} end.`);
  };
  /** A shortening clutch on a leg: chain only, just below its top fitting (#56). */
  const putClutchOn = (id: string) => {
    const leg = g.legs.find((l) => l.id === id);
    const no = g.legs.findIndex((l) => l.id === id) + 1;
    if (!leg) return;
    const why = clutchWhyNot(leg, no);
    if (why) { warn(why); return; }
    done(putClutch(g, id, lists), { type: "leg", id }, `Shortening clutch put on leg ${no}.`);
  };
  /** Place what a tool makes at a point (a leg needs two points). */
  const place = (t: Tool, from: Point, to: Point = from) => {
    if (t.t === "node") {
      const r = addNode(g, t.kind, from);
      done(r.graph, { type: "node", id: r.id }, `${NODE_LABEL[t.kind]} placed.`);
    } else if (t.t === "leg") {
      const r = addLeg(g, t.material, from, to);
      done(r.graph, { type: "leg", id: r.id }, `Leg ${r.graph.legs.length} drawn.`);
    } else if (t.t === "clutch") {
      const id = legAt(g, from);
      if (id) putClutchOn(id);
      else warn(missWhy(g, t));
    } else {
      const at = endAt(g, from);
      if (at) putOnEnd(t, at);
      else warn(missWhy(g, t));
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
    } else if (t.t === "clutch") {
      if (selected?.type === "leg" || selected?.type === "end") putClutchOn(selected.id);
      else warn("Select a chain leg first, then press Shortening clutch again.");
    } else if (selected?.type === "end") putOnEnd(t, selected);
    else if (selected?.type === "leg") putOnEnd(t, { id: selected.id, which: "b" });
    else warn(`Select a leg end first, then press ${toolName(t)} again.`);
  };

  /** The latest change a drag asked for, applied at the next frame: pointer moves can come faster than frames. */
  const pending = useRef<{ next: (from: Graph) => Graph; frame: number } | null>(null);
  const applyPending = () => {
    const q = pending.current;
    if (!q) return;
    pending.current = null;
    cancelAnimationFrame(q.frame);
    draftRef.current = q.next(draftRef.current ?? graph);
    setDraft(draftRef.current);
  };
  useEffect(() => () => { if (pending.current) cancelAnimationFrame(pending.current.frame); }, []);
  const dragTo = (next: (from: Graph) => Graph) => {
    if (pending.current) { pending.current.next = next; return; }
    pending.current = { next, frame: requestAnimationFrame(applyPending) };
  };
  /** A drag ends: its last move is applied, and the drawing it made becomes one step on the FW. */
  const endDrag = ({ group, start, target }: { group: string; start: Graph; target?: Target }, last?: (from: Graph) => Graph) => {
    applyPending();
    const base = draftRef.current ?? graph;
    const next = last ? last(base) : base;
    draftRef.current = null;
    setDraft(null);
    editLength(next, group, start, target?.id);
  };

  const holdAt = (e: RPointerEvent): Hold =>
    ({ x: e.clientX, y: e.clientY, slack: e.pointerType === "touch" ? DRAG_START_TOUCH : DRAG_START, scale: svgRef.current?.getScreenCTM?.()?.a || 1, moved: false });
  /** What a press at the pointer would select with a click (`click`), and move with a drag. */
  const under = (e: RPointerEvent, hit: Target): { click: Target; move: Target } => {
    // parts overlap, above all where legs crowd at a masterlink: a click selects the nearest leg, not the one drawn on
    // top, while a drag moves the selected leg if it is within reach
    const onLeg = hit.type !== "node" && !!svgRef.current?.getScreenCTM?.();
    const click = (onLeg && partUnder(g, pt(e))) || hit;
    const own = onLeg && selected && selected.type !== "node" && click.id !== selected.id ? partUnder(g, pt(e), selected.id, OWN_REACH) : null;
    return { click, move: own ?? click };
  };
  /** A loose leg held by an end turns about its other end. */
  const turns = (t: Target) => t.type === "end" && canMove(g, t) === "any" && g.legs.some((l) => l.id === t.id && !("node" in l.a) && !("node" in l.b));
  const letGo = () => { setHolding(false); setPulling(null); setGrip(null); };
  const onItemDown = (e: RPointerEvent, hit: Target) => {
    if (tool) return; // placing: the drawing's own handler takes the click
    e.stopPropagation();
    const { click, move } = under(e, hit);
    if (move === click) setSel(click);
    setHolding(true);
    light(move);
    if (canMove(g, move)) setGrip({ how: turns(move) ? "turn" : "move" });
    drag.current = { target: move, click, start: g, hold: holdAt(e), grab: at(e), group: `drag${++drags.current}` };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onDown = (e: RPointerEvent) => {
    if (!tool) {
      // Dragging the background pans; a click on it lets go of the selection.
      pan.current = { x: e.clientX, y: e.clientY, view, scale: svgRef.current?.getScreenCTM?.()?.a ?? 0, slack: holdAt(e).slack, moved: false };
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    const p = pt(e);
    if (tool.t === "leg") {
      if (!legStart) { setLegStart(p); return; }
      place(tool, legStart, p);
      setLegStart(null);
      return;
    }
    place(tool, p);
  };
  /** A part picked with Enter on the drawing: its details open, and the arrow keys and Delete work on it. */
  const onItemPick = (t: Target) => { setTool(null); setLegStart(null); setSel(t); };
  const onLength: LengthEvents = {
    set: (legs, metres) => {
      const nos = legs.map((id) => g.legs.findIndex((l) => l.id === id) + 1);
      const who = nos.length === 1 ? `Leg ${nos[0]} is` : nos.length === g.legs.length ? "Every leg is" : `Legs ${nos.join(", ")} are`;
      setSay(`${who} now ${metres} m.`);
      editLength(toScale(g, setLengths(g, legs, metres)));
    },
    down: (e, h, along) => {
      if (tool) return; // placing: the drawing's own handler takes the click
      e.stopPropagation();
      lenDrag.current = { h, start: g, hold: holdAt(e), along, key: lengthDragKey(g, h), group: `drag${++drags.current}` };
      setGrip({ how: "size", cursor: (e.currentTarget as SVGElement).style.cursor });
      light(null);
      // on the drawing, not the arrow: the arrow is redrawn as the length changes
      svgRef.current?.setPointerCapture?.(e.pointerId);
    },
    key: (e, h) => {
      const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      // a run of presses on one arrow is one step to undo, like typing in a field
      const run = lenRun.current;
      const going = run && hist.current.group === run.group && h.legs.includes(run.legs[0]!) ? run : { ...h, group: `length:${lengthKey(h)}` };
      lenRun.current = going;
      editLength(toScale(g, nudgeLength(g, going.legs, by * (e.shiftKey ? LENGTH_BIG_STEP : LENGTH_STEP)), h.which), going.group);
      lenFocus.current = `${going.legs[0]}|${going.which}`;
    },
  };
  // a key press that joins legs into one shared dimension (or parts them) redraws the arrow: focus follows it
  useLayoutEffect(() => {
    const want = lenFocus.current;
    lenFocus.current = null;
    const svg = svgRef.current;
    if (!want || !svg || (svg.contains(document.activeElement) && document.activeElement?.matches("[data-len]"))) return;
    const [leg, which] = want.split("|");
    const arrows = [...svg.querySelectorAll<SVGElement>("[data-len]")].map((el) => {
      const [legs, w] = el.dataset.len!.split("|");
      return { el, has: legs!.split(" ").includes(leg!), w };
    });
    (arrows.find((x) => x.has && x.w === which) ?? arrows.find((x) => x.has))?.el.focus();
  });
  /** The part an event landed on, if any. */
  const hitOf = (el: EventTarget): Target | null => {
    const part = (el as Element).closest?.<SVGElement>("[data-part]"), [type, id] = part?.dataset.part?.split(" ") ?? [];
    if (!id) return null;
    if (type === "node") return { type, id };
    const which = (el as Element).closest<SVGElement>("[data-end]")?.dataset.end;
    return which === "a" || which === "b" ? { type: "end", id, which } : { type: "leg", id };
  };
  const onMove = (e: RPointerEvent) => {
    const ld = lenDrag.current;
    if (ld) {
      const held = ld.hold.moved, by = pulledBy(ld.hold, e);
      if (!by) return;
      if (!held) setPulling({ id: ld.h.legs[0]!, which: ld.h.which });
      const distance = by.x * ld.along.x + by.y * ld.along.y;
      const next = dragLength(ld.start, ld.h, distance);
      // only when the length or the drawing changes: the pointer moves far more often than a step
      const key = lengthDragKey(next, ld.h);
      if (key === ld.key) return;
      ld.key = key;
      dragTo(() => next);
      return;
    }
    const p0 = pan.current;
    if (p0) {
      const dx = e.clientX - p0.x, dy = e.clientY - p0.y;
      if (!p0.moved && Math.hypot(dx, dy) < p0.slack) return;
      if (!p0.moved) { p0.moved = true; setPanning(true); }
      // the view is written straight onto the drawing while panning, and kept when the pan ends: no redraw per move
      if (p0.scale) {
        p0.to = clampView({ ...p0.view, x: p0.view.x - dx / p0.scale, y: p0.view.y - dy / p0.scale });
        svgRef.current?.setAttribute("viewBox", viewBoxOf(p0.to));
      }
      return;
    }
    const p = pt(e);
    hover.current = p;
    const line = legLine.current;
    if (line) { line.setAttribute("x2", String(p.x)); line.setAttribute("y2", String(p.y)); line.removeAttribute("visibility"); }
    const d = drag.current;
    if (!d) {
      if (e.pointerType === "touch") return;
      const hit = tool ? null : hitOf(e.target);
      light(hit && under(e, hit).move);
      return;
    }
    const t = d.target, held = d.hold.moved, by = pulledBy(d.hold, e);
    if (!by) return;
    if (!held && t.type !== "node") {
      const l = d.start.legs.find((x) => x.id === t.id);
      if (l && !canMove(d.start, t)) warn(`Leg ${d.start.legs.indexOf(l) + 1} hangs between two masterlinks. Move a masterlink to move it.`);
      // its length beside the end that moves, unchanged
      else if (l) setPulling({ id: l.id, which: "node" in l.b || (t.type === "end" && t.which === "a" && !("node" in l.a)) ? "a" : "b" });
    }
    dragTo(() => dragPart(d.start, t, by, p, d.grab));
  };
  /** A length arrow let go of, by the pointer or by the browser (the pointer taken away): the length stays where it got to, the sling redrawn to scale. */
  const endLength = () => {
    const ld = lenDrag.current;
    if (!ld) return false;
    lenDrag.current = null;
    letGo();
    // a click, or a drag that changed nothing: no step to undo
    if (ld.key === lengthDragKey(ld.start, ld.h)) { applyPending(); draftRef.current = null; setDraft(null); return true; }
    // let go: the sling rescaled if the drag took a leg off the drawing, or left the longest too short (#70)
    endDrag(ld, (from) => toScale(ld.start, from, ld.h.which));
    return true;
  };
  const endPan = () => {
    const p0 = pan.current;
    if (!p0) return false;
    pan.current = null;
    setPanning(false);
    if (p0.to) setView(p0.to);
    return p0;
  };
  const onUp = (e: RPointerEvent) => {
    // a finger leaves nothing under it to light up
    if (e.pointerType === "touch") light(null);
    if (endLength()) return;
    const p0 = endPan();
    if (p0) {
      if (!p0.moved) setSel(null);
      return;
    }
    const d = drag.current;
    drag.current = null;
    letGo();
    if (!d) return;
    // still a click: it selects, and moves nothing
    if (!d.hold.moved) setSel(d.click);
    else endDrag(d);
  };
  /** The browser took the pointer away mid-drag: whatever was being dragged stays where it got to. */
  const onCancel = () => {
    if (endLength() || endPan()) return;
    const d = drag.current;
    drag.current = null;
    letGo();
    light(null);
    if (d?.hold.moved) endDrag(d);
  };
  /** Where the bottom of a leg dropped at a point goes. */
  const legBottom = (p: Point): Point => ({ x: p.x, y: Math.min(CANVAS.height - 40, p.y + LEG_DROP) });
  /** Dropping a part on the drawing. A dropped leg hangs straight down from where it was dropped. */
  const drop = (t: Tool, p: Point) => {
    if (t.t === "leg") place(t, p, legBottom(p));
    else place(t, p);
    setTool(null);
  };

  /*
   * Carrying a part from the list to the drawing, as in drawing apps: a copy of the part follows the pointer; over the
   * drawing it becomes the part itself at the drawing's scale, and the leg end or leg it would go on lights up. Let go
   * on the drawing to place it; let go anywhere else, or press Esc, and it goes back to the list.
   * While carried, the ghost is moved by writing its transform directly: no render on every pointer move.
   * Touch keeps tap a part, then tap the drawing: a drag there scrolls the parts list.
   */
  const [carry, setCarry] = useState<Carry | null>(null);
  const [over, setOver] = useState(false);
  const [hot, setHot] = useState<Hot>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<SVGGElement>(null);
  /** The last pointer position, on screen and in the drawing, so a render puts the ghost where the moves left it. */
  const carryAt = useRef<{ client: Point; p: Point; hang: Point }>({ client: { x: 0, y: 0 }, p: { x: 0, y: 0 }, hang: { x: 0, y: LEG_DROP } });
  /** A drag on a part ends in a click on it when let go over it: that click is not a pick. */
  const noClick = useRef(false);
  const hotKey = useRef("");

  const overDrawing = (x: number, y: number) => {
    const r = svgRef.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  /** Where a carried part would go if let go at this point, or why it can't. Masterlinks and legs go anywhere. */
  const hotFor = (t: Tool, p: Point): Hot => {
    if (t.t === "term" || t.t === "fit") {
      const at = endAt(g, p, CARRY_END_REACH);
      if (!at) return { t: "no", why: missWhy(g, t) };
      const leg = g.legs.find((l) => l.id === at.id)!;
      const point = anchorPoint(g, at.which === "a" ? leg.a : leg.b);
      if (t.t === "term" && leg.rope.material === "chain") return { t: "no", why: CHAIN_NO_TERM, at: point };
      return { t: "end", ...at, at: point };
    }
    if (t.t === "clutch") {
      const id = legAt(g, p, CARRY_LEG_REACH);
      const leg = id ? g.legs.find((l) => l.id === id) : undefined;
      if (!leg) return { t: "no", why: missWhy(g, t) };
      const why = clutchWhyNot(leg, g.legs.indexOf(leg) + 1);
      if (why) return { t: "no", why };
      return { t: "leg", id: leg.id, a: anchorPoint(g, leg.a), b: anchorPoint(g, leg.b) };
    }
    if (t.t === "leg") {
      const n = nodeAt(g, inside(p, "end"));
      if (n) return { t: "node", at: { x: n.x, y: n.y } };
    }
    return null;
  };
  /** Where a carried part is drawn: exactly where it would land, so letting go moves nothing. */
  const landing = (t: Tool, h: Hot, p: Point): { p: Point; hang: Point } => {
    const straight = { x: 0, y: LEG_DROP };
    if (h?.t === "end") return { p: h.at, hang: straight };
    if (t.t === "node") return { p: inside(p, "node"), hang: straight };
    if (t.t === "leg") {
      const r = addLeg(g, t.material, p, legBottom(p));
      const l = r.graph.legs.at(-1)!, a = anchorPoint(r.graph, l.a), b = anchorPoint(r.graph, l.b);
      return { p: a, hang: { x: b.x - a.x, y: b.y - a.y } };
    }
    return { p, hang: straight };
  };
  /** Every leg end or leg a carried part can go on, lit faintly from the moment it is taken: where it can go, at a glance. */
  const targetsFor = (t: Tool): { ends: Point[]; legs: { a: Point; b: Point }[] } => {
    if (t.t === "term" || t.t === "fit") {
      const legs = g.legs.filter((l) => t.t === "fit" || l.rope.material !== "chain");
      return { ends: legs.flatMap((l) => [anchorPoint(g, l.a), anchorPoint(g, l.b)]), legs: [] };
    }
    if (t.t === "clutch") {
      return { ends: [], legs: g.legs.filter((l) => !clutchWhyNot(l, 0)).map((l) => ({ a: anchorPoint(g, l.a), b: anchorPoint(g, l.b) })) };
    }
    return { ends: [], legs: [] };
  };
  /** Move the ghost with the pointer: no easing. */
  const follow = (t: Tool, x: number, y: number) => {
    const p = pt({ clientX: x, clientY: y });
    const within = overDrawing(x, y);
    const chip = chipRef.current;
    if (chip) { chip.style.transform = `translate(${x}px, ${y}px)`; chip.style.opacity = within ? "0" : "1"; }
    setOver(within);
    const h = within ? hotFor(t, p) : null;
    // on a leg end it can go on, the part snaps to it: it shows where it will land
    const to = landing(t, h, p);
    carryAt.current = { client: { x, y }, ...to };
    ghostRef.current?.setAttribute("transform", `translate(${to.p.x} ${to.p.y})`);
    if (t.t === "leg") {
      const line = ghostRef.current?.querySelector(".pd-carry__part line");
      line?.setAttribute("x2", String(to.hang.x));
      line?.setAttribute("y2", String(to.hang.y));
    }
    const key = JSON.stringify(h);
    if (key !== hotKey.current) { hotKey.current = key; setHot(h); }
  };
  const onCarry = (t: Tool, label: string, glyph: React.ReactNode) => (e: RPointerEvent<HTMLButtonElement>) => {
    noClick.current = false;
    if (e.button !== 0 || e.pointerType === "touch") return;
    const from = { x: e.clientX, y: e.clientY };
    const button = e.currentTarget;
    let going = false;
    const move = (ev: PointerEvent) => {
      if (!going) {
        if (Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < DRAG_START) return;
        going = true;
        noClick.current = true;
        setTool(null);
        setLegStart(null);
        setCarry({ tool: t, label, glyph, going: true });
        document.body.classList.add("is-carrying");
        window.getSelection()?.removeAllRanges();
      }
      follow(t, ev.clientX, ev.clientY);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.removeEventListener("keydown", key, true);
      document.body.classList.remove("is-carrying");
      hotKey.current = "";
      setHot(null);
    };
    /** Not placed: the part goes back to where it was taken from, quickly. */
    const back = () => {
      setOver(false);
      setCarry((c) => c && { ...c, going: false });
      const chip = chipRef.current, r = button.getBoundingClientRect();
      if (chip) {
        chip.style.opacity = "1";
        // the next frame, so the chip shows at the pointer before it moves off
        requestAnimationFrame(() => {
          chip.style.transform = `translate(${r.left + 26}px, ${r.top + r.height / 2}px) scale(0.85)`;
          chip.style.opacity = "0";
        });
      }
      window.setTimeout(() => setCarry(null), 200);
    };
    const up = (ev: PointerEvent) => {
      stop();
      // the click that follows a drag let go over its part is not a pick; any later click is
      window.setTimeout(() => { noClick.current = false; }, 0);
      if (!going) return;
      if (overDrawing(ev.clientX, ev.clientY)) {
        const h = hotFor(t, pt(ev));
        // it can't go here: it goes back to the list, and the reason stays on screen a moment
        if (h?.t === "no") { back(); warn(h.why); return; }
        // the ghost is already where the part lands: it is swapped for the part, with nothing to animate
        setCarry(null);
        setOver(false);
        setTool(null);
        if (h?.t === "end" && (t.t === "term" || t.t === "fit")) putOnEnd(t, h);
        else if (h?.t === "leg") putClutchOn(h.id);
        else drop(t, pt(ev));
      } else back();
    };
    const cancel = () => { stop(); if (going) back(); };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      // Esc only puts the part back: it doesn't also let go of the selection or leave full screen
      ev.preventDefault();
      ev.stopPropagation();
      cancel();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    document.addEventListener("keydown", key, true);
  };
  const partProps = (t: Tool, label: string, glyph: React.ReactNode) => ({
    armed: sameTool(tool, t), label, glyph, carried: !!carry && sameTool(carry.tool, t),
    // a key press is always a pick; a click straight after a drag is not
    onPick: (kb: boolean) => { if (noClick.current && !kb) { noClick.current = false; return; } pick(t, kb); },
    onCarry: onCarry(t, label, glyph),
  });

  /** The selected part moved without dragging, by an arrow key. A run of them is one step to undo. */
  const nudge = (way: "left" | "right" | "up" | "down") => {
    if (!selected) return;
    const n = MOVE_STEP;
    const next = nudgePart(g, selected, { left: { x: -n, y: 0 }, right: { x: n, y: 0 }, up: { x: 0, y: -n }, down: { x: 0, y: n } }[way]);
    const what = selected.type === "node" ? NODE_LABEL[g.nodes.find((x) => x.id === selected.id)!.kind] : `Leg ${g.legs.findIndex((l) => l.id === selected.id) + 1}`;
    edit(next, `move:${JSON.stringify(selected)}`);
    setSay(next === g ? `${what} can't go further ${way}.` : `${what} moved ${way}.`);
  };
  const moves = selected ? canMove(g, selected) : null;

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
        // (marked as used either way, so full screen stays open and the FW stays open: Esc there only leaves once nothing is placed or selected)
        if (tool || legStart) { e.preventDefault(); setTool(null); setLegStart(null); } else if (!typing && selected) { e.preventDefault(); setSel(null); }
      }
      if (!typing && (e.key === "Delete" || e.key === "Backspace") && selected) { e.preventDefault(); removeSel(); }
      // the arrow keys move what is selected, unless what has the focus uses them itself (a length arrow, a menu)
      const way = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[e.key];
      if (way && moves && !typing && !drag.current && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey
        && (!el || el === document.body || rootRef.current?.contains(el)) && (moves === "any" || way === "left" || way === "right")) {
        e.preventDefault();
        nudge(way);
      }
      // Ctrl+Z / Ctrl+Y (and Ctrl+Shift+Z); in a field they undo the typing instead, as usual
      const key = e.key.toLowerCase();
      if (!typing && (e.ctrlKey || e.metaKey) && !e.altKey && (key === "z" || key === "y")) {
        e.preventDefault();
        step(key === "z" && !e.shiftKey);
      }
      // Ctrl + and Ctrl − zoom about the middle, Ctrl 0 fits, as in other editors (and not the browser's own zoom)
      if (!typing && (e.ctrlKey || e.metaKey) && !e.altKey) {
        const zoom = key === "=" || key === "+" ? 1.25 : key === "-" || key === "_" ? 0.8 : 0;
        if (zoom) { e.preventDefault(); setView((v) => zoomView(v, zoom)); }
        else if (key === "0") { e.preventDefault(); fit(); }
      }
    };
    // on the document, so it runs before full screen's own Esc on the window
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const node = selected?.type === "node" ? g.nodes.find((n) => n.id === selected.id) : undefined;
  const leg = selected && selected.type !== "node" ? g.legs.find((l) => l.id === selected.id) : undefined;
  const legNo = leg ? g.legs.indexOf(leg) + 1 : 0;
  const start = legStart && tool?.t === "leg" ? legStart : null;
  const touch = byTouch();
  /** The part on its way in, carried or picked: every place it can go is marked. */
  const placing = carry?.going ? carry.tool : tool;
  const title = node ? NODE_LABEL[node.kind] : details?.type === "end" ? `Leg ${legNo}, ${details.which === "a" ? "top" : "bottom"} end` : `Leg ${legNo}`;
  /** An edit in the details panel: typing on in one field is one step to undo. */
  const panelEdit = (field: string) => (next: Graph) => edit(next, `panel:${JSON.stringify(details)}:${field}`);
  /** A length changed in the details panel: only this leg is redrawn. */
  const setLength = (l: Leg, metres: number) => editLength(toScale(g, setLengths(g, [l.id], metres)), `panel:${JSON.stringify(details)}:length`);
  /** Why a leg between two masterlinks won't move, near the top of its details. */
  const fixedNote = moves ? null : <p className="cust__fixed">This leg hangs between two masterlinks. Move a masterlink to move it.</p>;
  const { lists } = usePartLists();
  const setNode = (field: "kind" | "size" | "code", patch: Partial<{ kind: NodeKind; size: string; code: string; notStock: boolean }>) =>
    node && panelEdit(field)({ ...g, nodes: g.nodes.map((n) => {
      if (n.id !== node.id) return n;
      const { notStock: _, ...rest } = { ...n, ...patch };
      return patch.notStock ?? n.notStock ? { ...rest, notStock: true } : rest;
    }) });

  return (
    <div ref={rootRef} className={`cust${details ? " cust--details" : ""}`}>
      <nav className="cust__parts" aria-label={`${label} parts`}>
        <PartGroup title="Top">
          {(["masterlink", "assembly"] as const).map((k) => {
            const t: Tool = { t: "node", kind: k };
            return <PartButton key={k} {...partProps(t, NODE_LABEL[k], <g transform={k === "assembly" ? "scale(0.3) translate(0 -26)" : "scale(0.5)"}><NodeGlyph node={MASTERLINK(k)} /></g>)} />;
          })}
        </PartGroup>
        <PartGroup title="Legs">
          {(["wire", "chain"] as const).map((m) => {
            const t: Tool = { t: "leg", material: m };
            return <PartButton key={m} {...partProps(t, m === "wire" ? "Wire rope" : "Chain", m === "wire" ? <line x1={-24} y1={0} x2={24} y2={0} className="pd-rope" /> : <g>{[-18, -6, 6, 18].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={7} ry={i % 2 ? 1.6 : 4.5} />)}</g>)} />;
          })}
        </PartGroup>
        <PartGroup title="Fittings">
          {FITTINGS.map((k) => {
            const t: Tool = { t: "fit", kind: k };
            return <PartButton key={k} {...partProps(t, FITTING_LABEL[k], <g transform="translate(-18 0) scale(0.75)"><FittingGlyph kind={k} /></g>)} />;
          })}
        </PartGroup>
        <PartGroup title="Rope ends">
          {PLACE_TERMS.map((k) => {
            const t: Tool = { t: "term", kind: k };
            return <PartButton key={k} {...partProps(t, TERM_LABEL[k], <g transform={`translate(${((TERM_LEN[k] + ROPE_STUB) / 2) * 0.75} 0) scale(0.75)`}><TermWithRope kind={k} /></g>)} />;
          })}
        </PartGroup>
        <PartGroup title="Add-ons">
          {(() => {
            const t: Tool = { t: "clutch" };
            return <PartButton {...partProps(t, "Shortening clutch", <g transform="translate(-24 0) scale(0.75)"><ClutchGlyph /><ChainBody x1={CLUTCH_LEN} y1={0} x2={64} y2={0} /></g>)} />;
          })()}
        </PartGroup>
      </nav>

      <div className="cust__main">
        <div className="cust__bar">
          <div className="cust__say">
            {notice
              ? <p className={`cust__hint${notice.calm ? "" : " is-warn"}`} key={notice.n}>{notice.text}</p>
              : <p className="cust__hint">{hintFor(tool, !!start, g.legs.length > 0, touch)}</p>}
            {tool && <Button title="Cancel (Esc)" onClick={() => { setTool(null); setLegStart(null); setNotice(null); }}>Cancel</Button>}
          </div>
          <div className="cust__tools" role="group" aria-label="Drawing tools">
            <IconButton icon="undo" label="Undo" title="Undo (Ctrl+Z)" aria-keyshortcuts="Control+Z" disabled={!canUndo} onClick={() => step(true)} />
            <IconButton icon="redo" label="Redo" title="Redo (Ctrl+Y)" aria-keyshortcuts="Control+Y" disabled={!canRedo} onClick={() => step(false)} />
            <span className="cust__sep" aria-hidden="true" />
            <IconButton icon="zoomOut" label="Zoom out" title="Zoom out (Ctrl −)" aria-keyshortcuts="Control+-" disabled={atOut(view)} onClick={() => setView((v) => zoomView(v, 0.8))} />
            <MenuButton label="Zoom" text={`${zoomPercent(view, pxW)}%`} className="cust__zoom"
              items={[{ id: "fit", label: "Fit" }, ...ZOOM_STEPS.map((p) => ({ id: String(p), label: `${p}%`, disabled: !canZoomTo(p) }))]}
              onAction={(id) => (id === "fit" ? fit() : setView((v) => zoomTo(v, Number(id), pxW)))} />
            <IconButton icon="zoomIn" label="Zoom in" title="Zoom in (Ctrl +)" aria-keyshortcuts="Control+=" disabled={atIn(view)} onClick={() => setView((v) => zoomView(v, 1.25))} />
          </div>
          <Button variant="quiet" onClick={onStartAgain}>Start again</Button>
          <Button variant="primary" onClick={onDone}>{doneLabel}</Button>
        </div>
        <SlingSvg graph={g} selected={selected} hovered={tool ? null : hovered} movingLeg={drag.current ? pulling?.id : undefined} steady={!!grip} onItemDown={onItemDown} onItemPick={onItemPick} onLength={onLength} svgRef={svgRef} viewBox={viewBoxOf(view)}
          backdrop={<rect x={0} y={0} width={CANVAS.width} height={CANVAS.height} className="cust__area" />}
          svgProps={{
            className: `pd-svg pd-svg--edit${tool ? " is-placing" : ""}${panning ? " is-panning" : ""}${grip ? ` is-held is-held--${grip.how}` : ""}`,
            style: grip?.how === "size" ? { "--held": grip.cursor } as React.CSSProperties : undefined,
            onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp,
            onPointerLeave: () => { hover.current = null; if (!drag.current) light(null); legLine.current?.setAttribute("visibility", "hidden"); },
            // a length arrow holds the pointer on the drawing; losing it ends that drag. A part's drag goes on: the
            // part it was taken from may be redrawn under the pointer.
            onPointerCancel: onCancel, onLostPointerCapture: () => { endLength(); },
          }}
          empty={<text x={CANVAS.width / 2} y={CANVAS.height / 2} textAnchor="middle" className="cust__empty">{touch ? EMPTY_TOUCH : "Drag a part here, or pick one and click."}</text>}>
          {drag.current && pulling && <DragMarks g={g} start={drag.current.start} held={drag.current.target} which={pulling.which} />}
          {pulling && <PullLength g={g} {...pulling} onLeg={!!drag.current} />}
          {start && <line ref={legLine} x1={start.x} y1={start.y} x2={hover.current?.x ?? start.x} y2={hover.current?.y ?? start.y} className="pd-ghost" />}
          {placing && (() => {
            const all = targetsFor(placing);
            return (<>
              {all.legs.map((l, i) => <line key={`l${i}`} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} className="pd-can-drop pd-can-drop--leg" />)}
              {all.ends.map((e, i) => <circle key={`e${i}`} cx={e.x} cy={e.y} r={14} className="pd-can-drop" />)}
            </>);
          })()}
          {carry && over && (<>
            {hot?.t === "end" && <circle cx={hot.at.x} cy={hot.at.y} r={24} className="pd-drop-target" />}
            {hot?.t === "node" && <circle cx={hot.at.x} cy={hot.at.y} r={46} className="pd-drop-target pd-drop-target--node" />}
            {hot?.t === "leg" && <line x1={hot.a.x} y1={hot.a.y} x2={hot.b.x} y2={hot.b.y} className="pd-drop-target pd-drop-target--leg" />}
            {hot?.t === "no" && hot.at && <circle cx={hot.at.x} cy={hot.at.y} r={24} className="pd-drop-target is-no" />}
            <g ref={ghostRef} transform={`translate(${carryAt.current.p.x} ${carryAt.current.p.y})`} className={`pd-carry${hot?.t === "no" ? " is-no" : ""}`}>
              <g className="pd-carry__part"><CarryGlyph tool={carry.tool} hang={carryAt.current.hang} /></g>
              {/* why it can't go here, beside the pointer */}
              {hot?.t === "no" && <text x={30} y={-26} className="pd-carry__why">{hot.why}</text>}
            </g>
          </>)}
        </SlingSvg>
        {carry && (
          // the part on its way, outside the drawing; over it, the part is drawn in the drawing instead
          <div ref={chipRef} className={`cust-carry${carry.going ? "" : " is-back"}`} aria-hidden="true"
            style={{ transform: `translate(${carryAt.current.client.x}px, ${carryAt.current.client.y}px)`, opacity: over ? 0 : 1 }}>
            <svg viewBox="-30 -24 60 48" className="cust-part__glyph">{carry.glyph}</svg>
            <span>{carry.label}</span>
          </div>
        )}
        <p className="sr-only" role="status" aria-live="polite">{say}</p>
      </div>

      {details && (
        // keyed by the part, so another part's details start at the top
        <aside key={JSON.stringify(details)} className="cust__details" aria-label="Details">
          <div className="cust__head">
            <h3 className="cust__title">{title}</h3>
            <IconButton icon="close" label="Close" title="Close (Esc)" className="ui-iconbtn cust__close" onClick={() => setSel(null)} />
          </div>
          {node && (<>
            <label>Kind
              <select value={node.kind} onChange={(e) => {
                const kind = e.target.value as NodeKind;
                // each kind has its own size list: the size kept is checked against the new one
                const list = kind === "assembly" ? lists.assemblySizes : lists.masterlinkSizes;
                setNode("kind", { kind, notStock: !!node.size && !list.some((v) => v.toLowerCase() === node.size.trim().toLowerCase()) });
              }}>
                <option value="masterlink">Masterlink</option><option value="assembly">Masterlink assembly</option>
              </select>
            </label>
            <PartPicker list={node.kind === "assembly" ? "assemblySizes" : "masterlinkSizes"} label="Size" value={node.size} notStock={node.notStock} placeholder={node.kind === "assembly" ? "e.g. 25B" : "e.g. 25B7"}
              onChange={(v, notStock) => setNode("size", { size: v, notStock })} />
            <label>Type code<input value={node.code} placeholder="e.g. Gunnebo PO" onChange={(e) => setNode("code", { code: e.target.value })} /></label>
          </>)}
          {leg && details.type === "leg" && (<>
            <div className="cust__len">
              <label>Finished length (m)
                <input type="number" min={0} step={LENGTH_NUDGE} value={leg.length || ""} onChange={(e) => setLength(leg, Number(e.target.value))} />
              </label>
              <IconButton icon="minus" label="0.1 m shorter" disabled={!(leg.length > LENGTH_STEP)} onClick={() => setLength(leg, stepLength(leg.length, -LENGTH_NUDGE))} />
              <IconButton icon="plus" label="0.1 m longer" onClick={() => setLength(leg, stepLength(leg.length, LENGTH_NUDGE))} />
            </div>
            {fixedNote}
            {/* chain takes no rope ends; a clipped eye's clips follow the rope */}
            <RopeFields rope={leg.rope} onChange={(r) => panelEdit("rope")(updateLeg(g, leg.id, (l) => ropeOnLeg(l, r, lists)))} />
            {g.legs.length > 1 && <Button onClick={() => done(toScale(g, ropeForAll(g, leg.id, lists)), details, `Every ${leg.rope.material === "chain" ? "chain" : "wire rope"} leg now uses this ${leg.rope.material === "chain" ? "chain" : "rope"}.`)}>Use this {leg.rope.material === "chain" ? "chain" : "rope"} for all legs</Button>}
            {leg.rope.material === "chain" && (
              <ClutchFields leg={leg} onChange={(c) => panelEdit("clutch")(updateLeg(g, leg.id, (l) => {
                const { clutch: _, ...rest } = l;
                return c ? { ...rest, clutch: c } : rest;
              }))} />
            )}
            <EndFields title="Top end" e={leg.endA} rope={leg.rope} chainSize={leg.rope.material === "chain" ? leg.rope.size : undefined} onChange={(x) => panelEdit("endA")(setEnd(g, leg.id, "a", () => x))} />
            <EndFields title="Bottom end" e={leg.endB} rope={leg.rope} chainSize={leg.rope.material === "chain" ? leg.rope.size : undefined} onChange={(x) => panelEdit("endB")(setEnd(g, leg.id, "b", () => x))} />
          </>)}
          {leg && details.type === "end" && (<>
            {fixedNote}
            <EndFields e={details.which === "a" ? leg.endA : leg.endB} rope={leg.rope} chainSize={leg.rope.material === "chain" ? leg.rope.size : undefined}
              onChange={(x) => panelEdit("end")(setEnd(g, leg.id, details.which, () => x))} />
          </>)}
          <Button variant="danger" onClick={removeSel}>
            {details.type === "end" ? "Clear this end" : details.type === "leg" ? `Delete leg ${legNo}` : `Delete ${node ? NODE_LABEL[node.kind].toLowerCase() : "part"}`}
          </Button>
        </aside>
      )}
    </div>
  );
}

/** The length of the leg being dragged, so the number can be watched: beside its moving end as its arrow is pulled, or on the leg (in place of its dimension) while the leg moves and it stays as it is. */
function PullLength({ g, id, which, onLeg }: { g: Graph; id: string; which: "a" | "b"; onLeg: boolean }) {
  const l = g.legs.find((x) => x.id === id);
  if (!l || !(l.length > 0)) return null;
  const p = anchorPoint(g, which === "a" ? l.a : l.b);
  if (onLeg) {
    const q = anchorPoint(g, which === "a" ? l.b : l.a);
    return <text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 + 5} textAnchor="middle" className="pd-pull-len" aria-hidden="true">{l.length} mtr</text>;
  }
  return <text x={p.x + 22} y={p.y - 18} className="pd-pull-len" aria-hidden="true">{l.length} mtr</text>;
}

/** What a length drag has changed so far: the lengths and ends of the legs it stretches. */
const lengthDragKey = (g: Graph, h: LengthHandle) => JSON.stringify(g.legs.filter((l) => h.legs.includes(l.id)).map((l) => [l.length, l.a, l.b]));

function PartGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="cust__group" role="group" aria-label={title}><h3 className="cust__group-title" aria-hidden="true">{title}</h3>{children}</div>;
}

function RopeFields({ rope, onChange }: { rope: RopeSpec; onChange: (r: RopeSpec) => void }) {
  const { lists } = usePartLists();
  const chain = rope.material === "chain";
  const ns = (f: "size" | "construction" | "finish" | "grade") => !!rope.notStock?.includes(f);
  const set = (f: "construction" | "grade") => (v: string, notStock: boolean) => onChange(flagRope({ ...rope, [f]: v }, f, notStock));
  return (<>
    <label>Made of
      <select value={rope.material} onChange={(e) => {
        const m = e.target.value as Material;
        onChange(m === "chain" ? CHAIN_START : { material: "wire", size: 16, construction: "6x36 IWRC", finish: "galv", grade: "" });
      }}>
        <option value="wire">Wire rope</option><option value="chain">Chain</option>
      </select>
    </label>
    <PartPicker numeric list={chain ? "chainSizes" : ropeSizeList(rope.finish)} label="Size" value={String(rope.size)} notStock={ns("size")}
      onChange={(v, notStock) => { const d = Number(v); if (d) onChange(flagRope({ ...rope, size: d }, "size", notStock)); }} />
    {/* Chain is always alloy chain: no grade to pick (#46). */}
    {!chain && (<>
      <PartPicker list="constructions" label="Construction" value={rope.construction} notStock={ns("construction")} onChange={set("construction")} />
      <PartPicker list="finishes" label="Finish" value={rope.finish} notStock={ns("finish")} onChange={(v, n) => onChange(withFinish(rope, v, n, lists))} />
    </>)}
  </>);
}

/** A chain leg's shortening clutch (#56): on or off, and its size from the Shortening clutch sizes list. */
function ClutchFields({ leg, onChange }: { leg: Leg; onChange: (c: Clutch | undefined) => void }) {
  const c = leg.clutch;
  const { lists } = usePartLists();
  return (
    <fieldset className="cust__end">
      <legend>Shortening clutch</legend>
      <label className="cust__check">
        <input type="checkbox" checked={!!c} onChange={(x) => onChange(x.target.checked ? clutchOnLeg(leg, lists).clutch : undefined)} />
        On this leg
      </label>
      {c && <PartPicker list="clutchSizes" label="Clutch size" value={c.size} notStock={c.notStock} placeholder={String(leg.rope.size || "")}
        onChange={(v, n) => onChange(n ? { size: v, notStock: true } : { size: v })} />}
    </fieldset>
  );
}

/**
 * A soft eye's size in whole millimetres (#51). Optional: left empty, the eye is the workshop's standard size.
 * Only a soft eye is asked: a thimble eye's size comes from the thimble.
 */
export function EyeSizeInput({ e, label, onChange }: { e: End; label?: string; onChange: (e: End) => void }) {
  return (
    <input aria-label={label && `${label} in mm`} type="number" inputMode="numeric" min={1} step={1} placeholder="Standard"
      value={e.eyeSize ?? ""} onChange={(x) => onChange(withEyeSize(e, parseEyeSize(x.target.value)))} />
  );
}
/** A leg end: the rope end (wire only) and any fitting on it, with a shackle or hook's type, the size and the Type code. */
function EndFields({ title, e, rope, chainSize, onChange }: { title?: string; e: End; rope: RopeSpec; chainSize?: number; onChange: (e: End) => void }) {
  const { lists } = usePartLists();
  const chain = chainSize !== undefined;
  const terms: TermKind[] = [...new Set<TermKind>([...WIRE_TERMS, e.term])].filter((t) => t !== "none");
  const body = (<>
    {!chain && (
      <label>Rope end
        <select value={e.term === "none" ? "plain" : e.term} onChange={(x) => onChange(withTerm(e, x.target.value as TermKind, rope, lists))}>
          {terms.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
        </select>
      </label>
    )}
    {/* a soft eye's size, optional: left empty, the eye is the workshop's standard (#51) */}
    {!chain && e.term === "soft-eye" && (
      <label>Eye size (mm)<EyeSizeInput e={e} onChange={onChange} /></label>
    )}
    {/* a clipped eye's clips (#55): 3 by default, their type and size from the rope */}
    {!chain && e.term === "clipped-eye" && <ClipFields e={e} onChange={onChange} />}
    <label>Fitting
      <select value={e.fitting} onChange={(x) => onChange(withFitting(e, x.target.value as FittingKind, chainSize, lists))}>
        {offered(["none", ...FITTINGS], e.fitting).map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
      </select>
    </label>
    {e.fitting !== "none" && (<>
      <TypePicker e={e} label="Type" onChange={onChange} />
      <FittingSizePicker e={e} label="Fitting size" chainSize={chainSize} onChange={onChange} />
      <label>Type code<input value={e.fittingCode} placeholder={variantPartOf(e.fitting) ? "e.g. Gunnebo" : "e.g. + 3 link"} onChange={(x) => onChange({ ...e, fittingCode: x.target.value })} /></label>
    </>)}
  </>);
  return title ? <fieldset className="cust__end"><legend>{title}</legend>{body}</fieldset> : body;
}
