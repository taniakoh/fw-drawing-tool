// One sling on the FW: choose Guided or Custom, answer Guided one question at a time or draw in Custom, then see the finished drawing and materials.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SlingDraft } from "../../shared/fw";
import {
  advice, fixGraph, fixSpec, CHAIN_BOTTOMS, CHAIN_TOPS, description, drawingStamps, FITTING_LABEL, flagRope, isGuidedLine, isPerLeg, layout, layoutAgain, lengthsFromGraph, lineAfterLengths, offered, variantPartOf, withFitting, materials, NODE_LABEL, newSpec, qtyText, quantityIn, withQuantity, TERM_LABEL, tagStamps,
  WIRE_ADDONS, WIRE_TERMS, withClutch, withClutchSize, withEyeSize, withFinish, withLegs, withMaterial, withPerLeg, withRope, withRopeSize, withTerm,
  type Advice, type End, type EndQuestion, type Fix, type FittingKind, type Graph, type NodeKind, type Spec, type TermKind,
} from "../../shared/sling";
import { useConfirm } from "../ui/aria";
import { Icon } from "../ui/Icon";
import { useScreenEscape } from "../ui/escape";
import { Button, ChoiceCard, Note, SlingTag, StepRail, type Stamp } from "../ui/controls";
import { ChainBody, CLUTCH_LEN, ClutchGlyph, FittingGlyph, NodeGlyph, SlingSvg, steadyViewBox, TermGlyph } from "./SlingSvg";
import { CustomEditor, EyeSizeInput } from "./CustomEditor";
import { EMPTY_GRAPH } from "../../shared/custom";
import { PartPicker, usePartLists } from "../parts";
import { ClipCount, ClipFields, FittingSizePicker, TypePicker } from "./FittingPickers";
import { ropeSizeList } from "../../shared/parts";
import "./sling.css";

/** Masterlinks and masterlink assemblies each have their own size list. */
const headList = (k: NodeKind) => (k === "assembly" ? "assemblySizes" as const : "masterlinkSizes" as const);

/** One question per step. top = what joins the legs (multi-leg); join = the chain's top fitting; ends = chain bottom fittings. */
type StepId = "legs" | "item" | "size" | "top" | "join" | "clutch" | "topEnd" | "bottomEnd" | "ends" | "addons" | "length" | "qty";
const STEP_NAME: Record<StepId, string> = {
  legs: "Legs", item: "Wire or chain", size: "Size", top: "Top", join: "Joined with", clutch: "Clutch", topEnd: "Top end", bottomEnd: "Bottom end",
  ends: "Ends", addons: "Add-ons", length: "Length", qty: "Quantity",
};
/** A 1-leg chain has no masterlink step, so its top fitting is simply "Top". */
const stepName = (id: StepId, s: Spec) => (id === "join" && s.legs === 1 ? "Top" : STEP_NAME[id]);

/** The answers Guided starts from: the usual defaults, with any quantity already typed ("2 sets"). */
function startSpec(quantity: string): Spec {
  return withQuantity(newSpec(), quantity);
}

/** The questions for these answers: multi-leg slings ask what joins the legs; chain asks its top fitting, a shortening clutch and bottom fittings;
 *  wire asks each end on its own step, then add-ons. */
function stepsFor(s: Spec): StepId[] {
  const chain = s.rope.material === "chain";
  return [
    "legs", "item", "size",
    ...(s.legs > 1 ? (["top"] as const) : []),
    ...(chain ? (["join", "clutch", "ends"] as const) : (["topEnd", "bottomEnd", "addons"] as const)),
    "length", "qty",
  ];
}

/** A grid of answer cards that never leaves one card alone on a row: 4 answers sit 2 x 2, 5 sit 3 + 2. */
const Choices = ({ count, label, children }: { count: number; label?: string; children: React.ReactNode }) => (
  <div className="guided__choices" role={label ? "group" : undefined} aria-label={label} data-count={count}
    style={{ "--cols": count === 4 ? 2 : Math.min(count, 3) } as React.CSSProperties}>{children}</div>
);

/** A small drawing in an answer card, centred on what is actually drawn: the part shapes are drawn from where they
 *  join the rope, not from their middle, so a fixed viewBox leaves them off to one side. */
function CentredGlyph({ viewBox, big, children }: { viewBox: string; big: boolean; children: React.ReactNode }) {
  const ref = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState(viewBox);
  useLayoutEffect(() => {
    const svg = ref.current;
    if (!svg || typeof svg.getBBox !== "function") return;
    const b = svg.getBBox();
    if (!b.width && !b.height) return;
    const [, , w, h] = viewBox.split(" ").map(Number) as [number, number, number, number];
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    setBox(`${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
  }, [viewBox]);
  return <svg ref={ref} viewBox={box} width={big ? 132 : 84} height={big ? 72 : 46} className="sling-glyph">{children}</svg>;
}
const glyphBox = (children: React.ReactNode, viewBox = "-38 -26 76 52", big = false) => (
  <CentredGlyph viewBox={viewBox} big={big}>{children}</CentredGlyph>
);
/** Copy one end's fitting (kind, type, size, code) onto another, keeping that end's termination. */
const withFittingOf = (b: End, e: End): End => {
  const { notStock: _, variant: __, ...rest } = b;
  return { ...rest, fitting: e.fitting, fittingSize: e.fittingSize, fittingCode: e.fittingCode, ...(e.notStock ? { notStock: true } : {}), ...(e.variant ? { variant: e.variant } : {}) };
};
const fittingGlyph = (f: FittingKind) =>
  f === "none" ? undefined : glyphBox(<g transform="translate(-20 -4)"><FittingGlyph kind={f} /></g>, "-27 -20 54 42", true);

/** A sling seen from the front: one rope with an eye at each end, or legs fanning down from a masterlink. */
const legsGlyph = (n: number) => glyphBox(n === 1
  ? <g><line x1={-22} y1={0} x2={22} y2={0} className="pd-rope" /><ellipse cx={-27} cy={0} rx={5} ry={3.5} /><ellipse cx={27} cy={0} rx={5} ry={3.5} /></g>
  : <g><ellipse cx={0} cy={-17} rx={4} ry={5.5} />{Array.from({ length: n }, (_, i) => (
      <line key={i} x1={0} y1={-11} x2={(i - (n - 1) / 2) * (36 / (n - 1))} y2={18} className="pd-rope" />
    ))}</g>, "-34 -26 68 52", true);

/** The ends most slings use; the rest wait behind "More ends". */
const COMMON_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble", "plain"];

/** `usual`: the question is new, so the value is the usual answer, shown with a "Usual" hint rather than as picked. */
function TermChoices({ value, onPick, label, usual }: { value: TermKind; onPick: (t: TermKind) => void; label: string; usual?: boolean }) {
  const [more, setMore] = useState(!COMMON_TERMS.includes(value));
  const shown = more ? WIRE_TERMS : COMMON_TERMS;
  return (<>
    <Choices count={shown.length} label={label}>
      {shown.map((t) => (
        <ChoiceCard key={t} selected={!usual && value === t} hint={usual && value === t ? "Usual" : undefined} onSelect={() => onPick(t)} title={TERM_LABEL[t]}
          glyph={glyphBox(<g transform="translate(26 0)"><line x1={-64} y1={0} x2={t === "plain" ? 0 : -40} y2={0} className="pd-rope" /><TermGlyph kind={t} /></g>, undefined, true)} />
      ))}
    </Choices>
    {!more && <div className="guided__more"><Button variant="quiet" onClick={() => setMore(true)}>More ends…</Button></div>}
  </>);
}

function FittingChoices({ options: given, value, onPick, label, usual }: { options: FittingKind[]; value: FittingKind; onPick: (f: FittingKind) => void; label: string; usual?: boolean }) {
  const options = offered(given, value);
  return (
    <Choices count={options.length} label={label}>
      {options.map((f) => (
        <ChoiceCard key={f} selected={!usual && value === f} hint={usual && value === f ? "Usual" : undefined} onSelect={() => onPick(f)} title={FITTING_LABEL[f]} glyph={fittingGlyph(f)} />
      ))}
    </Choices>
  );
}

/** A fitting's type (shackles and hooks, #54), size and Type code, e.g. "Bow SP", "4.75T" and "Gunnebo". */
function FittingFields({ e, onChange, label, chainSize }: { e: End; onChange: (e: End) => void; label: string; chainSize?: number }) {
  return (
    <div className="guided__fields">
      <TypePicker e={e} label={`${label} type`} onChange={onChange} />
      <FittingSizePicker e={e} label={`${label} size`} chainSize={chainSize} onChange={onChange} />
      <label>Type code<input aria-label={`${label} type code`} value={e.fittingCode} placeholder={variantPartOf(e.fitting) ? "e.g. Gunnebo" : "e.g. + 3 link"} onChange={(x) => onChange({ ...e, fittingCode: x.target.value })} /></label>
    </div>
  );
}

function EyeSizeField({ e, label, onChange }: { e: End; label: string; onChange: (e: End) => void }) {
  return (
    <div className="guided__fields guided__fields--after">
      <label>{label} (mm)<EyeSizeInput e={e} label={label} onChange={onChange} /></label>
    </div>
  );
}

/** A shortening clutch on the chain under a top fitting, for the Yes card. */
const clutchCardGlyph = glyphBox(<g transform="translate(-30 0)"><ClutchGlyph /><ChainBody x1={CLUTCH_LEN} y1={0} x2={60} y2={0} /></g>, undefined, true);

/** One row per leg when the bottom ends differ: whether the leg has a shortening clutch, and its size. */
function PerLegClutches({ spec, onChange }: { spec: Spec; onChange: (s: Spec) => void }) {
  const { lists } = usePartLists();
  return (
    <div className="perleg perleg--term perleg--clutch">
      <div className="perleg__head" aria-hidden="true"><span /><span>Shortening clutch</span><span>Size</span></div>
      {spec.bottoms.map((_, i) => {
        const c = spec.clutches?.[i];
        return (
          <div key={i} className="perleg__row" role="group" aria-label={`Leg ${i + 1}`}>
            <span className="perleg__leg">Leg {i + 1}</span>
            <select aria-label={`Leg ${i + 1} shortening clutch`} value={c ? "yes" : "no"} onChange={(x) => onChange(withClutch(spec, i, x.target.value === "yes", lists))}>
              <option value="no">No</option><option value="yes">Yes</option>
            </select>
            {c ? <PartPicker hideLabel list="clutchSizes" label={`Leg ${i + 1} clutch size`} value={c.size} notStock={c.notStock} placeholder={String(spec.rope.size || "")}
              onChange={(v, n) => onChange(withClutchSize(spec, i, v, n))} /> : <span />}
          </div>
        );
      })}
    </div>
  );
}

/** One row per leg when the bottom ends differ: the termination (wire) or the fitting with its size and code. */
function PerLegEnds({ spec, part, onChange }: { spec: Spec; part: "term" | "fitting"; onChange: (i: number, e: End) => void }) {
  const { lists } = usePartLists();
  const chain = spec.rope.material === "chain";
  const fittings = chain ? CHAIN_BOTTOMS : WIRE_ADDONS;
  // an eye size column once any leg has a soft eye at the bottom
  const eyes = part === "term" && spec.bottoms.some((b) => b.term === "soft-eye");
  // and a clip count column once any has a clipped eye (#55); its clips' type and size follow the rope
  const clips = part === "term" && spec.bottoms.some((b) => b.term === "clipped-eye");
  return (
    <div className={`perleg perleg--${part}${eyes ? " perleg--eyes" : ""}${clips ? " perleg--clips" : ""}`}>
      {/* Column heads said once, so the rows line up; each field still names its leg for screen readers. */}
      <div className="perleg__head" aria-hidden="true">
        <span />{part === "term" ? <><span>Bottom end</span>{eyes && <span>Eye size (mm)</span>}{clips && <span>Clips</span>}</> : <><span>Fitting</span><span>Type</span><span>Size</span><span>Type code</span></>}
      </div>
      {spec.bottoms.map((b, i) => (
        <div key={i} className="perleg__row" role="group" aria-label={`Leg ${i + 1}`}>
          <span className="perleg__leg">Leg {i + 1}</span>
          {part === "term" ? (
            <>
              <select aria-label={`Leg ${i + 1} bottom end`} value={b.term} onChange={(x) => onChange(i, withTerm(b, x.target.value as TermKind, spec.rope, lists))}>
                {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
              </select>
              {eyes && (b.term === "soft-eye" ? <EyeSizeInput e={b} label={`Leg ${i + 1} eye size`} onChange={(e) => onChange(i, e)} /> : <span />)}
              {clips && (b.term === "clipped-eye" ? <ClipCount hideLabel e={b} label={`Leg ${i + 1} clips`} onChange={(e) => onChange(i, e)} /> : <span />)}
            </>
          ) : (<>
            <select aria-label={`Leg ${i + 1} fitting`} value={b.fitting} onChange={(x) => onChange(i, { ...b, fitting: x.target.value as FittingKind })}>
              {offered(fittings, b.fitting).map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
            </select>
            {b.fitting !== "none" && (<>
              {variantPartOf(b.fitting) ? <TypePicker hideLabel e={b} label={`Leg ${i + 1} type`} onChange={(e) => onChange(i, e)} /> : <span />}
              <FittingSizePicker hideLabel e={b} label={`Leg ${i + 1} size`} chainSize={chain ? spec.rope.size : undefined} onChange={(e) => onChange(i, e)} />
              <input aria-label={`Leg ${i + 1} type code`} placeholder="e.g. Bk" value={b.fittingCode} onChange={(x) => onChange(i, { ...b, fittingCode: x.target.value })} />
            </>)}
          </>)}
        </div>
      ))}
    </div>
  );
}

function SameOrPerLeg({ perLeg, onChange, same = "Same for every leg", per = "Different per leg" }: { perLeg: boolean; onChange: (perLeg: boolean) => void; same?: string; per?: string }) {
  return (
    // A small two-way switch, not answer cards: it changes how the question is asked, it isn't an answer.
    <div className="guided__seg" role="group" aria-label="Same or different per leg">
      <button type="button" aria-pressed={!perLeg} onClick={() => onChange(false)}>{same}</button>
      <button type="button" aria-pressed={perLeg} onClick={() => onChange(true)}>{per}</button>
    </div>
  );
}

/** Which Guided question a rule note sits beside. */
function stepOf(a: Advice, chain: boolean): StepId {
  switch (a.about) {
    case "size": return "size";
    case "head": return "top";
    case "top": return chain ? "join" : "top";
    case "bottom": return chain ? "ends" : "addons";
    case "topEnd": return chain ? "ends" : "topEnd";
    case "bottomEnd": return chain ? "ends" : "bottomEnd";
    case "clutch": return "clutch";
    case "terminations": return chain ? "ends" : "bottomEnd";
    case "length": return "length";
    case "quantity": return "qty";
  }
}

/** Rule notes with their one-click fixes. Screen only: they never print and never block saving or printing. */
function RuleNotes({ notes, onFix, onGoto, label }: {
  notes: Advice[];
  onFix: (fix: Fix) => void;
  /** On a finished sling: a Check with no one-click Fix links to the question it is about. */
  onGoto?: (a: Advice) => { name: string; go: () => void } | null;
  label?: string;
}) {
  if (!notes.length) return null;
  return (
    <section className="rule-notes no-print" aria-label={label}>
      {label && <h2 className="materials__title">{label}</h2>}
      {notes.map((n, i) => {
        const to = !n.fix && n.level === "warn" ? onGoto?.(n) : null;
        return (
          <Note key={`${i}:${n.text}`} level={n.level}>
            {n.text}
            {n.fix && <div className="rule-notes__fix"><Button onClick={() => onFix(n.fix!)}>{n.fix.label}</Button></div>}
            {to && <div className="rule-notes__fix"><Button variant="quiet" onClick={to.go}>Go to {to.name}</Button></div>}
          </Note>
        );
      })}
    </section>
  );
}

/** How many to build, edited on the finished sling (Guided asks it as its last question). */
function QtyField({ spec, quantity, onSpec, onText }: { spec: Spec | null; quantity: string; onSpec: (s: Spec) => void; onText: (q: string) => void }) {
  if (!spec) {
    return <label className="materials__qty-field">Quantity<input aria-label="Quantity" value={quantity} placeholder="2 lengths" onChange={(e) => onText(e.target.value)} /></label>;
  }
  const n = parseInt(quantity, 10);
  return (
    <div className="materials__qty-field" role="group" aria-label="Quantity">
      <span aria-hidden="true">Quantity</span>
      <input aria-label="Quantity" type="number" min={1} value={Number.isNaN(n) ? "" : n} onChange={(e) => onSpec({ ...spec, qty: e.target.value })} />
      <select aria-label="Counted in" value={spec.unit} onChange={(e) => onSpec({ ...spec, unit: e.target.value as Spec["unit"] })}>
        <option value="lengths">lengths</option>
        <option value="sets">sets</option>
      </select>
    </div>
  );
}

export function MaterialsList({ graph, quantity, qtyField, label = "Materials" }: { graph: Graph; quantity: string; qtyField?: React.ReactNode; label?: string }) {
  const lines = materials(graph, quantity);
  return (
    <section className="materials" aria-label={label}>
      <h2 className="materials__title">Materials <span className="muted">for {quantity.trim() || "1 (no quantity yet)"}</span></h2>
      {qtyField}
      <table className="materials__table">
        <tbody>
          {lines.map((l) => (
            <tr key={l.item}>
              <td>{l.item}{l.notStock && <span className="materials__flag">Not on list</span>}{l.note && <div className="muted materials__note">{l.note}</div>}</td>
              <td className="materials__qty">{l.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SlingEditor({ label, sling, onChange, actions, children, active = true }: {
  label: string;
  /** False for slings switched off screen: only the sling on screen pins its Back / Next bar. */
  active?: boolean;
  sling: SlingDraft;
  onChange: (next: SlingDraft) => void;
  actions?: React.ReactNode;
  /** The sling's own fields (description, quantity, remove), shown under the drawing. */
  children?: React.ReactNode;
}) {
  const confirm = useConfirm();
  const formId = useId();
  /** Full screen: the tag takes the whole window. It is the same tag, made fixed, so nothing in it starts over. */
  const [full, setFull] = useState(false);
  const [tagEl, setTagEl] = useState<HTMLElement | null>(null);
  const fullBtn = useRef<HTMLButtonElement>(null);
  const wasFull = useRef(false);
  // While in full screen everything else on the page is inert, so keyboard focus (and clicks) stay inside.
  // Pop-ups and dialogs render outside the app root and stay usable.
  useLayoutEffect(() => {
    if (!full || !tagEl) return;
    const root = tagEl.closest("#root") ?? document.body;
    const made: Element[] = [];
    for (let el: Element = tagEl; el !== root && el.parentElement; el = el.parentElement) {
      for (const sib of Array.from(el.parentElement.children)) {
        if (sib !== el && !sib.hasAttribute("inert")) { sib.setAttribute("inert", ""); made.push(sib); }
      }
    }
    document.documentElement.classList.add("has-full");
    return () => {
      for (const el of made) el.removeAttribute("inert");
      document.documentElement.classList.remove("has-full");
    };
  }, [full, tagEl]);
  // Leaving full screen puts focus back on the Full screen button.
  useEffect(() => {
    if (wasFull.current && !full) fullBtn.current?.focus();
    wasFull.current = full;
  }, [full]);
  // Esc leaves full screen, unless something inside used it first: Custom cancelling a part being placed or letting
  // go of a part, a confirm dialog closing, or a part list closing.
  useScreenEscape(() => setFull(false), { enabled: full });
  const [stepId, setStepId] = useState<StepId>("legs");
  /** The furthest step reached: steps up to here are ticked and can be jumped to. Change answers opens them all. */
  const [reached, setReached] = useState(0);
  const drawing = sling.drawing ?? null;
  /** Questions answered on purpose (a card picked or a field changed), so their answer no longer shows as "Usual". */
  const [picked, setPicked] = useState<ReadonlySet<StepId>>(new Set());
  /** Questions where Next was pressed while they had notes: their notes now show. */
  const [tried, setTried] = useState<ReadonlySet<StepId>>(new Set());
  /** A sling with no drawing first asks how to draw it. Picking Guided saves nothing: the first answer does. */
  const [method, setMethod] = useState<"guided" | null>(null);
  /** Custom is open on a finished drawing ("Edit in Custom"). An unfinished Custom drawing is always open. */
  const [editing, setEditing] = useState(false);
  /** Guided is open on a finished sling ("Change answers"). The sling stays finished meanwhile, each answer saved straight
   *  into it, so a Save or Print before "Finish drawing" still has the drawing (the printed FW leaves out an unfinished one). */
  const [changing, setChanging] = useState(false);
  const spec = !drawing ? startSpec(sling.quantity) : drawing.spec ? withQuantity(drawing.spec, sling.quantity) : null;
  const steps = spec ? stepsFor(spec) : [];
  const step = Math.max(0, steps.indexOf(stepId));
  /** Whether Guided may write the description: only while it is empty or still what Guided wrote from these answers. A typed one is kept (#95). */
  const autoDesc = !sling.description.trim() || (!!drawing?.spec && isGuidedLine(sling.description, drawing.spec));
  const reachedIdx = Math.max(step, reached);
  const cur = steps[step];

  const save = (s: Spec, finished: boolean, extra: Partial<SlingDraft> = {}) =>
    onChange({ ...sling, ...extra, drawing: { source: "guided", spec: s, graph: layoutAgain(drawing?.source === "guided" ? drawing.graph : undefined, s), finished } });
  const { lists } = usePartLists();
  const setSpec = (s: Spec, extra: Partial<SlingDraft> = {}) => {
    if (cur && !picked.has(cur)) setPicked(new Set(picked).add(cur));
    // While changing a finished sling, a description Guided wrote follows the answers, as Finish would leave it
    const desc = changing && autoDesc && !("description" in extra) ? { description: description(s) } : {};
    save(s, drawing?.finished ?? false, { ...desc, ...extra });
  };
  const goTo = (id: StepId, s: Spec) => {
    setStepId(id);
    setReached((r) => Math.max(r, stepsFor(s).indexOf(id)));
  };
  /** Move on from the current question; the questions that follow depend on the answers so far. */
  const advance = (s: Spec) => {
    const next = stepsFor(s);
    goTo(next[Math.min(next.indexOf(steps[step]!) + 1, next.length - 1)]!, s);
  };
  const answerAndAdvance = (s: Spec, extra: Partial<SlingDraft> = {}) => { setSpec(s, extra); advance(s); };
  const notes = drawing ? advice(drawing.graph, sling.quantity) : [];
  /** Apply a note's Fix. A description still as Guided wrote it is rewritten to match. */
  const applyFix = (fix: Fix) => {
    if (!drawing) return;
    if (drawing.source === "custom" || !spec) {
      onChange({ ...sling, drawing: { ...drawing, graph: fixGraph(drawing.graph, fix) } });
      return;
    }
    const fixed = fixSpec(spec, fix);
    const autoText = drawing.finished && isGuidedLine(sling.description, spec);
    setSpec(fixed, autoText ? { description: description(fixed) } : {});
  };
  const finish = () => {
    if (!spec) return;
    save(spec, true, autoDesc ? { description: description(spec) } : {});
    setChanging(false);
  };
  /** Reopen Guided without starting over: every step stays ticked and clickable. Lands on `at`, else the first open Check's step, else Legs. */
  const changeAnswers = async (at?: StepId) => {
    if (!spec || !drawing) return;
    if (drawing.source === "custom") {
      const ok = await confirm({
        title: "Change answers?",
        body: "The drawing is redrawn from your answers. The quantity stays, and so do lengths if the legs are the same. Other changes you made in Custom are lost.",
        confirm: "Discard Custom changes",
        danger: true,
      });
      if (!ok) return;
    }
    const chain = spec.rope.material === "chain";
    const check = notes.find((n) => n.level === "warn" && n.about !== "quantity");
    // Every answer was given, so none shows as "Usual"
    setPicked(new Set(stepsFor(spec)));
    setStepId(at ?? (check ? stepOf(check, chain) : "legs"));
    setReached(stepsFor(spec).length - 1);
    // Custom changes are given up for the answers' drawing; the sling stays finished (see `changing`)
    if (drawing.source === "custom") save(spec, true);
    setChanging(true);
  };
  /** A finished sling's Check links to its question; quantity is edited right on the Materials list instead. */
  const gotoFor = (a: Advice) => {
    if (!spec || a.about === "quantity") return null;
    const id = stepOf(a, spec.rope.material === "chain");
    return { name: stepName(id, spec), go: () => void changeAnswers(id) };
  };

  /** Dropping the drawing drops the line Guided wrote for it too, or it would print beside the next drawing (#95). A typed line stays. */
  const lineDropped: Partial<SlingDraft> = drawing?.spec && isGuidedLine(sling.description, drawing.spec) ? { description: "" } : {};
  /** A blank Custom drawing: from the start screen, or Guided's "Other shape". */
  const startCustom = () => {
    onChange({ ...sling, ...lineDropped, drawing: { source: "custom", spec: null, graph: EMPTY_GRAPH, finished: false } });
    setEditing(true);
    setChanging(false);
  };
  /** Guided's "Other shape": answers past Legs would be lost, so it asks first. */
  const otherShape = async () => {
    if (drawing && reached > 0) {
      const ok = await confirm({ title: "Draw another shape in Custom?", body: "Your answers so far are cleared and you start from a blank drawing.", confirm: "Draw in Custom" });
      if (!ok) return;
    }
    startCustom();
  };
  /** "Edit in Custom": the finished drawing opens as it is, every part movable and editable, and stays finished.
   *  A Guided drawing becomes a Custom one at the first change, so just looking changes nothing. */
  const editInCustom = () => setEditing(true);
  const startAgain = async () => {
    const ok = await confirm({ title: `Start ${label} again?`, body: "The drawing is cleared and you choose Guided or Custom again. Saved versions keep it.", confirm: "Clear drawing", danger: true });
    if (!ok) return;
    onChange({ ...sling, ...lineDropped, drawing: null });
    // Guided starts from its first question, with nothing answered yet
    setStepId("legs");
    setReached(0);
    setPicked(new Set());
    setTried(new Set());
    setMethod(null);
    setEditing(false);
    setChanging(false);
  };

  // Stamp only what has been answered: size once past the Size step, legs once past Legs; going back keeps them.
  // Keys name the slot, not the text, so editing a length or quantity doesn't re-stamp it.
  const answered = new Set<StepId>(drawing?.finished ? steps : steps.slice(0, Math.max(step, reached)));
  const stamps: Stamp[] = drawing?.source === "custom"
    ? (() => {
        const raw = drawingStamps(drawing, sling.quantity);
        const keys = ["size", "legs", ...(drawing.graph.legs.some((l) => l.length) ? ["length"] : []), "qty"];
        return raw.map((text, i) => ({ key: keys[i]!, text }));
      })()
    : spec && drawing
    ? (() => {
        const raw = tagStamps(spec, sling.quantity);
        const keys = ["size", "legs", ...(spec.lengths.some(Boolean) ? ["length"] : []), "qty"];
        return raw.map((text, i) => ({ key: keys[i]!, text })).filter((s) => (s.key === "size" ? answered.has("size") : s.key === "legs" ? answered.has("legs") : true));
      })()
    : sling.quantity.trim() ? [{ key: "qty", text: `Qty ${sling.quantity.trim()}` }] : [];
  const item = !drawing ? null : drawing.source === "custom" ? drawing.graph.legs[0]?.rope.material ?? null
    : spec && !answered.has("item") ? null : spec ? spec.rope.material : null;

  let body: React.ReactNode;
  /** the finished-sling view, whose side panel carries the FW's own fields (the printed line) */
  let doneView = false;
  if (!drawing && method === null) {
    body = (
      <div className="sling-start">
        <h3 className="panel__title">How do you want to draw this sling?</h3>
        <div className="sling-start__options">
          <ChoiceCard onSelect={() => setMethod("guided")} title="Guided"
            description="Answer a few questions and the drawing builds itself. For 1 to 4 leg slings."
            glyph={<Icon name="guided" size={36} className="sling-icon" />} />
          <ChoiceCard onSelect={startCustom} title="Custom"
            description="Drag parts onto a blank drawing, for odd shapes."
            glyph={<Icon name="custom" size={36} className="sling-icon" />} />
        </div>
      </div>
    );
  } else if (drawing && ((drawing.source === "custom" && !drawing.finished) || (drawing.finished && editing))) {
    body = (
      <CustomEditor graph={drawing.graph} label={label} active={active} full={full}
        onGraph={(graph) => {
          // A Guided sling's lengths follow the drawing, and so does the length in its printed line
          const followed = drawing.spec ? lengthsFromGraph(drawing.spec, graph) : null;
          const text = followed ? { description: lineAfterLengths(sling.description, drawing.spec!, followed) } : {};
          onChange({ ...sling, ...text, drawing: { ...drawing, source: "custom", graph, ...(followed ? { spec: followed } : {}) } });
        }}
        onStartAgain={() => void startAgain()}
        onDone={() => { onChange({ ...sling, drawing: { ...drawing, finished: true } }); setEditing(false); }}
        doneLabel="Done" />
    );
  } else if ((!drawing || (drawing.source === "guided" && (!drawing.finished || changing))) && spec) {
    const cur = steps[step]!;
    /** A question seen for the first time: its answer is only the usual one, so it shows as "Usual", not as picked. */
    const usual = step === reachedIdx && !picked.has(cur);
    const chain = spec.rope.material === "chain";
    const multi = spec.legs > 1;
    /** Which part of the legs' bottoms this question asks about, and whether it asks leg by leg. */
    const about: EndQuestion = cur === "bottomEnd" ? "term" : cur === "clutch" ? "clutch" : "fitting";
    const perLeg = isPerLeg(spec, about);
    const setBottoms = (f: (e: End, i: number) => End) => setSpec({ ...spec, bottoms: spec.bottoms.map(f) });
    // Same for every leg changes this question's answers only
    const setPerLeg = (on: boolean) => setSpec(withPerLeg(spec, about, on));
    // Another kind of fitting takes its size from another list, so whether it is stock is worked out again.
    const pickFitting = (e: End, f: FittingKind): End => withFitting(e, f, chain ? spec.rope.size : undefined, lists);
    const ns = (f: "size" | "construction" | "finish" | "grade") => !!spec.rope.notStock?.includes(f);
    // A masterlink and an assembly have their own size lists: the size kept across the switch is checked against the new one.
    const withHead = (sp: Spec, k: NodeKind): Spec => {
      const { headNotStock: _, ...rest } = sp;
      const off = !!sp.headSize && !lists[headList(k)].some((v) => v.toLowerCase() === sp.headSize.trim().toLowerCase());
      return off ? { ...rest, head: k, headNotStock: true } : { ...rest, head: k };
    };
    const setRope = (f: "construction" | "finish" | "grade", v: string, notStock: boolean) =>
      setSpec({ ...spec, rope: flagRope({ ...spec.rope, [f]: v }, f, notStock) });
    const qty = parseInt(sling.quantity, 10);
    const b0 = spec.bottoms[0]!;
    // Notes wait until Next is pressed (or the question is visited again), so nobody is told off mid-answer.
    const stepNotes = notes.filter((n) => stepOf(n, chain) === cur);
    const showNotes = tried.has(cur) || step < reachedIdx;
    const holdFor = stepNotes.some((n) => n.level !== "info") && !showNotes;
    const last = step === steps.length - 1;
    /** Next (or Finish): the first press on a question with Check or Suggestion notes shows them and stays; the next press goes on. */
    const go = () => {
      if (holdFor) { setTried(new Set(tried).add(cur)); return; }
      if (last) finish(); else advance(spec);
    };
    /** The drawing shows once legs are answered: on "Wire rope or chain?" it draws that many legs as wire rope until
     *  chain is picked. Before that it would only be a guess, so "How many legs?" stands alone. */
    const preview = answered.has("legs");
    /** The size has no usual value: it is picked before anything else goes on. */
    const needSize = cur === "size" && !spec.rope.size;
    /** Legs and Wire or chain move on when picked, so they have no Next unless someone came back to them. */
    const canGo = ((cur !== "legs" && cur !== "item") || reached > step) && !needSize;
    body = (
      <div className={`guided${preview ? "" : " guided--solo"}`}>
        {/* the step after this one does what Next does (notes first, if any); the rest jump straight there */}
        <StepRail steps={steps.map((s) => stepName(s, spec))} current={step} reached={reached} canNext={canGo}
          onJump={(i) => (i === step + 1 && canGo ? go() : setStepId(steps[i]!))} />
        <div className="guided__body">
          <form id={formId} className="guided__question" noValidate onSubmit={(e) => { e.preventDefault(); if (canGo) go(); }}>
            {cur === "legs" && (<>
              <h2 className="guided__q">How many legs?</h2>
              <Choices count={5}>
                {[1, 2, 3, 4].map((n) => (
                  <ChoiceCard key={n} selected={!usual && spec.legs === n} onSelect={() => { const s = withLegs(spec, n); answerAndAdvance(s, s.unit === spec.unit ? {} : { quantity: quantityIn(sling.quantity, s.unit) }); }} title={`${n} ${n === 1 ? "leg" : "legs"}`} glyph={legsGlyph(n)} />
                ))}
                {/* anything Guided doesn't ask about: draw it by hand */}
                <ChoiceCard onSelect={() => void otherShape()} title="Other shape" hint="Draw in Custom" plainHint
                  glyph={<span className="ui-choice__icon"><Icon name="custom" size={40} className="sling-icon" /></span>} />
              </Choices>
            </>)}
            {cur === "item" && (<>
              <h2 className="guided__q">Wire rope or chain?</h2>
              <Choices count={2}>
                <ChoiceCard selected={!usual && !chain} onSelect={() => answerAndAdvance(withMaterial(spec, "wire"))} title="Wire rope"
                  glyph={glyphBox(<line x1={-28} y1={0} x2={28} y2={0} className="pd-rope" />, "-34 -26 68 52", true)} />
                <ChoiceCard selected={!usual && chain} onSelect={() => answerAndAdvance(withMaterial(spec, "chain"))} title="Chain"
                  glyph={glyphBox(<g>{[-21, -7, 7, 21].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={8} ry={i % 2 ? 1.6 : 4.5} />)}</g>, "-34 -26 68 52", true)} />
              </Choices>
            </>)}
            {cur === "size" && (<>
              <h2 className="guided__q">{chain ? "Chain size" : "Rope size and construction"}</h2>
              <div className="guided__fields">
                <PartPicker numeric list={chain ? "chainSizes" : ropeSizeList(spec.rope.finish)} label="Size" value={spec.rope.size ? String(spec.rope.size) : ""} notStock={ns("size")}
                  placeholder="Pick a size"
                  onChange={(v, notStock) => {
                    // a size has to be a number of mm; anything else leaves the size as it was
                    const d = Number(v);
                    if (!d) return;
                    const s = withRopeSize(spec, d, lists);
                    setSpec({ ...s, rope: flagRope(s.rope, "size", notStock) });
                  }} />
                {/* Chain is always alloy chain: no grade to pick (#46). */}
                {!chain && (<>
                  <PartPicker list="constructions" label="Construction" value={spec.rope.construction} notStock={ns("construction")} onChange={(v, n) => setRope("construction", v, n)} />
                  <PartPicker list="finishes" label="Finish" value={spec.rope.finish} notStock={ns("finish")} onChange={(v, n) => setSpec(withRope(spec, withFinish(spec.rope, v, n, lists), lists))} />
                </>)}
              </div>
              {/* the size is always picked; construction and finish start as the usual ones, and say so */}
              {!chain && usual && <p className="guided__usual">{spec.rope.construction} {spec.rope.finish} is the usual rope. Change it if this sling is different.</p>}
            </>)}
            {cur === "top" && (<>
                <h2 className="guided__q">What joins the legs at the top?</h2>
                <Choices count={2}>
                  {(["masterlink", "assembly"] as const).map((k: NodeKind) => (
                    <ChoiceCard key={k} selected={!usual && spec.head === k} onSelect={() => setSpec(withHead(spec, k))} title={NODE_LABEL[k]}
                      hint={(spec.legs > 2) === (k === "assembly") ? `Usual for ${spec.legs} legs` : undefined}
                      glyph={glyphBox(<g transform={k === "assembly" ? "scale(0.3) translate(0 -24)" : "scale(0.55)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>, "-34 -26 68 52")} />
                  ))}
                </Choices>
                {spec.head !== "none" && (
                  <div className="guided__fields guided__fields--after">
                    <PartPicker list={headList(spec.head)} label={`${NODE_LABEL[spec.head]} size`} value={spec.headSize} notStock={spec.headNotStock} placeholder={spec.head === "assembly" ? "e.g. 25B" : "e.g. 25B7"}
                      onChange={(v, n) => { const { headNotStock: _, ...rest } = spec; setSpec(n ? { ...rest, headSize: v, headNotStock: true } : { ...rest, headSize: v }); }} />
                    <label>Type code<input aria-label={`${NODE_LABEL[spec.head]} type code`} value={spec.headCode} placeholder="e.g. Gunnebo PO" onChange={(e) => setSpec({ ...spec, headCode: e.target.value })} /></label>
                  </div>
                )}
            </>)}
            {cur === "join" && (<>
                <h2 className="guided__q">{multi ? `What joins each chain leg to the ${spec.head === "none" ? "masterlink" : NODE_LABEL[spec.head].toLowerCase()}?` : "What's on the top of the chain?"}</h2>
                <FittingChoices usual={usual} label="Top fitting" options={CHAIN_TOPS} value={spec.top.fitting} onPick={(f) => setSpec({ ...spec, top: pickFitting(spec.top, f) })} />
                {spec.top.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[spec.top.fitting]} e={spec.top} chainSize={spec.rope.size} onChange={(e) => setSpec({ ...spec, top: e })} />
                )}
            </>)}
            {cur === "clutch" && (<>
              <h2 className="guided__q">Shortening clutch?</h2>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg ? <PerLegClutches spec={spec} onChange={setSpec} /> : (<>
                <Choices count={2} label="Shortening clutch">
                  {([false, true] as const).map((on) => (
                    <ChoiceCard key={String(on)} title={on ? "Yes" : "No"} selected={!usual && !!spec.clutches?.[0] === on}
                      hint={usual && !on && !spec.clutches?.[0] ? "Usual" : undefined}
                      onSelect={() => setSpec(withClutch(spec, "all", on, lists))} glyph={on ? clutchCardGlyph : undefined} />
                  ))}
                </Choices>
                {spec.clutches?.[0] && (
                  <div className="guided__fields guided__fields--after">
                    <PartPicker list="clutchSizes" label="Clutch size" value={spec.clutches[0].size} notStock={spec.clutches[0].notStock} placeholder={String(spec.rope.size || "")}
                      onChange={(v, n) => setSpec(withClutchSize(spec, "all", v, n))} />
                  </div>
                )}
              </>)}
            </>)}
            {cur === "topEnd" && (<>
              <h2 className="guided__q">{multi ? "What's on the top end of each leg?" : "What's on the top end?"}</h2>
              <TermChoices key="top" usual={usual} label="Top end" value={spec.top.term} onPick={(t) => setSpec({ ...spec, top: withTerm(spec.top, t, spec.rope, lists) })} />
              {spec.top.term === "soft-eye" && <EyeSizeField label="Top eye size" e={spec.top} onChange={(e) => setSpec({ ...spec, top: e })} />}
              {spec.top.term === "clipped-eye" && <div className="guided__fields guided__fields--after"><ClipFields label="Top" e={spec.top} onChange={(e) => setSpec({ ...spec, top: e })} /></div>}
            </>)}
            {cur === "bottomEnd" && (<>
              <h2 className="guided__q">What's on the bottom end?</h2>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg
                ? <PerLegEnds spec={spec} part="term" onChange={(i, e) => setBottoms((x, j) => (j === i ? e : x))} />
                : <TermChoices key="bottom" usual={usual} label="Bottom end" value={b0.term} onPick={(t) => setBottoms((b) => withTerm(b, t, spec.rope, lists))} />}
              {!perLeg && b0.term === "soft-eye" && <EyeSizeField label="Bottom eye size" e={b0} onChange={(e) => setBottoms((b) => withEyeSize(b, e.eyeSize))} />}
              {!perLeg && b0.term === "clipped-eye" && (
                <div className="guided__fields guided__fields--after">
                  <ClipFields label="Bottom" e={b0} onChange={(e) => setBottoms((b) => (b.term === "clipped-eye" ? { ...b, clips: e.clips } : b))} />
                </div>
              )}
            </>)}
            {cur === "ends" || cur === "addons" ? (<>
              <h2 className="guided__q">{chain ? `What's on the bottom of ${multi ? "each leg" : "the chain"}?` : "Anything fitted to the bottom end?"}</h2>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg ? (
                <PerLegEnds spec={spec} part="fitting" onChange={(i, e) => setBottoms((x, j) => (j !== i ? x : e.fitting !== x.fitting ? pickFitting(x, e.fitting) : e))} />
              ) : (<>
                <FittingChoices usual={usual} label="Bottom fitting" options={chain ? CHAIN_BOTTOMS : WIRE_ADDONS} value={b0.fitting} onPick={(f) => setBottoms((b) => pickFitting(b, f))} />
                {b0.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[b0.fitting]} e={b0} chainSize={chain ? spec.rope.size : undefined}
                    onChange={(e) => setBottoms((b) => withFittingOf(b, e))} />
                )}
              </>)}
            </>) : null}
            {cur === "length" && (<>
              <h2 className="guided__q">Finished length</h2>
              {multi && (
                <SameOrPerLeg perLeg={!!spec.lengthsPerLeg} same="Same length" per="Length per leg"
                  onChange={(on) => setSpec({ ...spec, lengthsPerLeg: on, lengths: on ? spec.lengths : spec.lengths.map(() => spec.lengths[0] ?? 0) })} />
              )}
              {multi && spec.lengthsPerLeg ? (
                <div className="perleg">
                  {spec.lengths.map((m, i) => (
                    <label key={i} className="perleg__row guided__big">
                      <span className="perleg__leg">Leg {i + 1}</span>
                      <input aria-label={`Leg ${i + 1} length in metres`} type="number" min={0} step={0.5} value={m || ""}
                        onChange={(e) => setSpec({ ...spec, lengths: spec.lengths.map((x, j) => (j === i ? Number(e.target.value) : x)) })} /> m
                    </label>
                  ))}
                </div>
              ) : (
                <label className="guided__big">
                  <input aria-label="Finished length in metres" type="number" min={0} step={0.5} value={spec.lengths[0] || ""} autoFocus
                    onChange={(e) => setSpec({ ...spec, lengths: spec.lengths.map(() => Number(e.target.value)) })} /> m
                </label>
              )}
            </>)}
            {cur === "qty" && (<>
              <h2 className="guided__q">How many?</h2>
              <label className="guided__big">
                <input aria-label="Quantity" type="number" min={1} value={Number.isNaN(qty) ? "" : qty} autoFocus
                  onChange={(e) => setSpec({ ...spec, qty: e.target.value }, { quantity: qtyText(e.target.value, spec.unit) })} />
                <select aria-label="Counted in" title="Counted in" value={spec.unit}
                  onChange={(e) => { const unit = e.target.value as Spec["unit"]; setSpec({ ...spec, unit }, { quantity: quantityIn(sling.quantity, unit) }); }}>
                  <option value="lengths">lengths</option>
                  <option value="sets">sets</option>
                </select>
              </label>
            </>)}
            {showNotes && <RuleNotes notes={stepNotes} onFix={applyFix} />}
          </form>
          {preview && <div className="guided__preview"><SlingSvg graph={drawing?.graph ?? layout(spec)} viewBox={steadyViewBox(spec.legs)} /></div>}
        </div>
        {/* Pinned to the bottom of the screen while a question is open, so it never moves or scrolls away. */}
        {active && createPortal(
          <nav className="guided__nav no-print" aria-label={`${label} steps`}>
            <div className="guided__nav-in">
              {step > 0 && <Button size="big" icon="back" onClick={() => setStepId(steps[step - 1]!)}>Back: {stepName(steps[step - 1]!, spec)}</Button>}
              {/* Legs and Wire or chain move on when picked; Next shows there only when coming back to them. */}
              {needSize && <span className="guided__nav-wait">Pick a size to go on</span>}
              {canGo && (
                <Button size="big" variant="primary" type="submit" form={formId} iconEnd={last ? undefined : "chevron"}>
                  {last ? "Finish drawing" : `Next: ${stepName(steps[step + 1]!, spec)}`}
                </Button>
              )}
            </div>
          </nav>,
          // in full screen the bar goes inside the tag, so it stays reachable while the rest of the page is inert
          full && tagEl ? tagEl : document.body,
        )}
      </div>
    );
  } else if (drawing) {
    doneView = true;
    body = (
      <div className={`sling-done${(spec?.legs ?? drawing.graph.legs.length) === 1 ? " sling-done--one" : ""}`}>
        {/* Same frame as Guided, so the drawing and its labels keep their size when the sling is finished. */}
        <div className="sling-done__drawing"><SlingSvg graph={drawing.graph} viewBox={spec ? steadyViewBox(spec.legs) : undefined} /></div>
        {/* what you do next, then what prints, then what it's made of */}
        <div className="sling-done__side">
          <div className="row sling-done__actions">
            {spec && <Button onClick={() => void changeAnswers()}>Change answers</Button>}
            <Button onClick={editInCustom}>Edit in Custom</Button>
          </div>
          {!full && children}
          <MaterialsList graph={drawing.graph} quantity={sling.quantity}
            qtyField={<QtyField spec={drawing.source === "guided" ? spec : null} quantity={sling.quantity}
              onSpec={(s) => setSpec(s, { quantity: s.unit === spec?.unit ? qtyText(s.qty, s.unit) : quantityIn(sling.quantity, s.unit) })} onText={(q) => onChange({ ...sling, quantity: q })} />} />
          <RuleNotes label="Notes" notes={notes} onFix={applyFix} onGoto={gotoFor} />
        </div>
      </div>
    );
  }

  return (
    <SlingTag label={label} item={item} stamps={stamps} done={!!drawing?.finished} missing={notes.filter((n) => n.missing).length}
      onMissing={doneView ? () => tagEl?.querySelector(".rule-notes")?.scrollIntoView?.({ block: "center" }) : undefined} className={full ? "is-full" : undefined} showLabel tagRef={setTagEl}
      actions={<>
        {actions}
        {/* icon only: the corners say what it does, the tooltip and the accessible name say it in words */}
        <Button ref={fullBtn} className="no-print ui-tag__full ui-btn--icon" icon={full ? "exitFullscreen" : "fullscreen"} onClick={() => setFull(!full)}
          aria-label={full ? `Exit full screen, back to the FW` : `Full screen ${label}`} title={full ? "Exit full screen (Esc)" : "Full screen"} />
      </>}>
      <div className="no-print">{body}</div>
      {/* The FW's own fields stay on the FW: full screen is for the drawing. A drawn sling shows them in its side panel. */}
      {!full && !doneView && children}
    </SlingTag>
  );
}
