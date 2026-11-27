// One sling on the FW: answer Guided one question at a time, then see the finished drawing and materials.
import { useState } from "react";
import type { SlingDraft } from "../../shared/fw";
import {
  advice, fixGraph, fixSpec, CHAIN_BOTTOMS, CHAIN_TOPS, description, FITTING_LABEL, layout, materials, NODE_LABEL, newSpec, qtyText, START_LISTS, TERM_LABEL, tagStamps,
  WIRE_ADDONS, WIRE_TERMS, withLegs, withMaterial, withRopeSize,
  type Advice, type End, type Fix, type FittingKind, type Graph, type NodeKind, type Spec, type TermKind,
} from "../../shared/sling";
import { useConfirm } from "../ui/aria";
import { Button, ChoiceCard, Note, SlingTag, StepRail, type Stamp } from "../ui/controls";
import { FittingGlyph, NodeGlyph, SlingSvg, steadyViewBox, TermGlyph } from "./SlingSvg";
import "./sling.css";

type StepId = "legs" | "item" | "size" | "head" | "top" | "bottom" | "addons" | "length" | "qty";
const STEP_NAME: Record<StepId, string> = {
  legs: "Legs", item: "Wire or chain", size: "Size", head: "Masterlink", top: "Top end", bottom: "Bottom end", addons: "Add-ons", length: "Length", qty: "Quantity",
};

/** The answers Guided starts from: the usual defaults, with any quantity already typed ("2 sets"). */
function startSpec(quantity: string): Spec {
  const s = newSpec();
  const n = parseInt(quantity, 10);
  return Number.isNaN(n) ? s : { ...s, qty: String(n), unit: /set/i.test(quantity) ? "sets" : "lengths" };
}

/** True when the description was typed by someone, not written by Guided for these answers. */
const isOwnText = (text: string, spec: Spec | null) => text.trim() !== "" && (!spec || text !== description(spec));

/** The questions for these answers, one at a time: multi-leg slings ask what joins the legs; wire asks for add-ons after its ends. */
function stepsFor(s: Spec): StepId[] {
  const chain = s.rope.material === "chain";
  return ["legs", "item", "size", ...(s.legs > 1 ? (["head"] as const) : []), "top", "bottom", ...(chain ? [] : (["addons"] as const)), "length", "qty"];
}

/** A grid of answer cards that never leaves one card alone on a row: 4 answers sit 2 x 2, 5 sit 3 + 2. */
const Choices = ({ count, label, children }: { count: number; label?: string; children: React.ReactNode }) => (
  <div className="guided__choices" role={label ? "group" : undefined} aria-label={label}
    style={{ "--cols": count === 4 ? 2 : Math.min(count, 3) } as React.CSSProperties}>{children}</div>
);

const glyphBox = (children: React.ReactNode, viewBox = "-38 -26 76 52", big = false) => (
  <svg viewBox={viewBox} width={big ? 132 : 84} height={big ? 72 : 46} className="sling-glyph">{children}</svg>
);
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

function FittingChoices({ options, value, onPick, label, usual }: { options: FittingKind[]; value: FittingKind; onPick: (f: FittingKind) => void; label: string; usual?: boolean }) {
  return (
    <Choices count={options.length} label={label}>
      {options.map((f) => (
        <ChoiceCard key={f} selected={!usual && value === f} hint={usual && value === f ? "Usual" : undefined} onSelect={() => onPick(f)} title={FITTING_LABEL[f]} glyph={fittingGlyph(f)} />
      ))}
    </Choices>
  );
}

/** Size and type code of a fitting, e.g. "4.75T" and "Bow Sp". */
function FittingFields({ e, onChange, label, sizeHint }: { e: End; onChange: (e: End) => void; label: string; sizeHint?: string }) {
  return (
    <div className="guided__fields">
      <label>Size<input aria-label={`${label} size`} value={e.fittingSize} placeholder={sizeHint} onChange={(x) => onChange({ ...e, fittingSize: x.target.value })} /></label>
      <label>Type code<input aria-label={`${label} type code`} value={e.fittingCode} placeholder="e.g. Bk, Bow Sp" onChange={(x) => onChange({ ...e, fittingCode: x.target.value })} /></label>
    </div>
  );
}

/** One row per leg when the bottom ends differ: the termination (wire) or the fitting with its size and code. */
function PerLegEnds({ spec, part, onChange }: { spec: Spec; part: "term" | "fitting"; onChange: (i: number, e: End) => void }) {
  const fittings = spec.rope.material === "chain" ? CHAIN_BOTTOMS : WIRE_ADDONS;
  return (
    <div className={`perleg perleg--${part}`}>
      {/* Column heads said once, so the rows line up; each field still names its leg for screen readers. */}
      <div className="perleg__head" aria-hidden="true">
        <span />{part === "term" ? <span>Bottom end</span> : <><span>Fitting</span><span>Size</span><span>Type code</span></>}
      </div>
      {spec.bottoms.map((b, i) => (
        <div key={i} className="perleg__row" role="group" aria-label={`Leg ${i + 1}`}>
          <span className="perleg__leg">Leg {i + 1}</span>
          {part === "term" ? (
            <select aria-label={`Leg ${i + 1} bottom end`} value={b.term} onChange={(x) => onChange(i, { ...b, term: x.target.value as TermKind })}>
              {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
            </select>
          ) : (<>
            <select aria-label={`Leg ${i + 1} fitting`} value={b.fitting} onChange={(x) => onChange(i, { ...b, fitting: x.target.value as FittingKind })}>
              {fittings.map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
            </select>
            {b.fitting !== "none" && (<>
              <input aria-label={`Leg ${i + 1} size`} value={b.fittingSize} onChange={(x) => onChange(i, { ...b, fittingSize: x.target.value })} />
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
    case "head": return "head";
    case "top": return "top";
    case "bottom": return chain ? "bottom" : "addons";
    case "terminations": return "bottom";
    case "length": return "length";
    case "quantity": return "qty";
  }
}

/** Rule notes with their one-click fixes. Screen only: they never print and never block saving or printing. */
function RuleNotes({ notes, onFix, label }: { notes: Advice[]; onFix: (fix: Fix) => void; label?: string }) {
  if (!notes.length) return null;
  return (
    <section className="rule-notes no-print" aria-label={label}>
      {label && <h2 className="materials__title">{label}</h2>}
      {notes.map((n, i) => (
        <Note key={`${i}:${n.text}`} level={n.level}>
          {n.text}
          {n.fix && <div className="rule-notes__fix"><Button onClick={() => onFix(n.fix!)}>{n.fix.label}</Button></div>}
        </Note>
      ))}
    </section>
  );
}

export function MaterialsList({ graph, quantity }: { graph: Graph; quantity: string }) {
  const lines = materials(graph, quantity);
  return (
    <section className="materials" aria-label="Materials">
      <h2 className="materials__title">Materials <span className="muted">for {quantity.trim() || "1 (no quantity yet)"}</span></h2>
      <table className="materials__table">
        <tbody>
          {lines.map((l) => (
            <tr key={l.item}><td>{l.item}{l.note && <div className="muted materials__note">{l.note}</div>}</td><td className="materials__qty">{l.qty}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SlingEditor({ label, sling, onChange, actions, children }: {
  label: string;
  sling: SlingDraft;
  onChange: (next: SlingDraft) => void;
  actions?: React.ReactNode;
  /** The sling's own fields (description, quantity, remove), shown under the drawing. */
  children?: React.ReactNode;
}) {
  const confirm = useConfirm();
  const [stepId, setStepId] = useState<StepId>("legs");
  const drawing = sling.drawing ?? null;
  /** The furthest question reached; "all" once every answer has been given (a saved sling, or Change answers). */
  const [reached, setReached] = useState<StepId | "all">(drawing ? "all" : "legs");
  /** Questions answered on purpose (a card picked or a field changed), so their answer no longer shows as "Usual". */
  const [picked, setPicked] = useState<ReadonlySet<StepId>>(new Set());
  /** Questions where Next was pressed while they had notes: their notes now show. */
  const [tried, setTried] = useState<ReadonlySet<StepId>>(new Set());
  /** A sling with no drawing opens straight in Guided; nothing is saved until the first answer. */
  const spec = drawing ? drawing.spec ?? null : startSpec(sling.quantity);
  /** A description someone wrote themselves is kept on Finish; one Guided wrote is rewritten. */
  const [ownText, setOwnText] = useState(() => isOwnText(sling.description, drawing ? spec : null));
  const steps = spec ? stepsFor(spec) : [];
  const step = Math.max(0, steps.indexOf(stepId));
  const reachedIdx = reached === "all" ? steps.length - 1 : Math.max(step, steps.indexOf(reached));
  const cur = steps[step];

  const save = (s: Spec, finished: boolean, extra: Partial<SlingDraft> = {}) =>
    onChange({ ...sling, ...extra, drawing: { source: "guided", spec: s, graph: layout(s), finished } });
  const setSpec = (s: Spec, extra: Partial<SlingDraft> = {}) => {
    if (cur && !picked.has(cur)) setPicked(new Set(picked).add(cur));
    save(s, drawing?.finished ?? false, extra);
  };
  /** Move on from the current question; the questions that follow depend on the answers so far. */
  const advance = (s: Spec) => {
    const next = stepsFor(s);
    const to = next[Math.min(next.indexOf(steps[step]!) + 1, next.length - 1)]!;
    setStepId(to);
    setReached((r) => (r === "all" || next.indexOf(to) <= next.indexOf(r) ? r : to));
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
    const autoText = drawing.finished && sling.description === description(spec);
    setSpec(fixed, autoText ? { description: description(fixed) } : {});
  };
  const finish = () => spec && save(spec, true, ownText ? {} : { description: description(spec) });
  const changeAnswers = async () => {
    if (!spec) return;
    if (drawing?.source === "custom") {
      const ok = await confirm({
        title: "Change answers?",
        body: "The drawing is redrawn from your answers. Changes you made in Custom are lost.",
        confirm: "Discard Custom changes",
        danger: true,
      });
      if (!ok) return;
    }
    setOwnText(isOwnText(sling.description, spec));
    // Every question stays open, with its answer picked, so one answer can be changed without walking every step again.
    setReached("all");
    setStepId("legs");
    save(spec, false);
  };

  // Stamp only what has been answered: size once past the Size step, legs once past Legs; going back keeps them.
  // Keys name the slot, not the text, so editing a length or quantity doesn't re-stamp it.
  const answered = new Set<StepId>(drawing?.finished || reached === "all" ? steps : steps.slice(0, reachedIdx));
  const stamps: Stamp[] = spec && drawing
    ? (() => {
        const raw = tagStamps(spec, sling.quantity);
        const keys = ["size", "legs", ...(spec.lengths.some(Boolean) ? ["length"] : []), "qty"];
        return raw.map((text, i) => ({ key: keys[i]!, text })).filter((s) => (s.key === "size" ? answered.has("size") : s.key === "legs" ? answered.has("legs") : true));
      })()
    : sling.quantity.trim() ? [{ key: "qty", text: `Qty ${sling.quantity.trim()}` }] : [];
  const item = !drawing || (spec && !answered.has("item")) ? null : spec ? spec.rope.material : drawing.graph.legs[0]?.rope.material ?? null;

  let body: React.ReactNode;
  if ((!drawing || (drawing.source === "guided" && !drawing.finished)) && spec) {
    const cur = steps[step]!;
    /** A question seen for the first time: its answer is only the usual one, so it shows as "Usual", not as picked. */
    const usual = reached !== "all" && step === reachedIdx && !picked.has(cur);
    const chain = spec.rope.material === "chain";
    const multi = spec.legs > 1;
    const perLeg = !!spec.bottomsPerLeg && multi;
    const setBottoms = (f: (e: End, i: number) => End) => setSpec({ ...spec, bottoms: spec.bottoms.map(f) });
    const setPerLeg = (on: boolean) => setSpec({ ...spec, bottomsPerLeg: on, bottoms: on ? spec.bottoms : spec.bottoms.map(() => spec.bottoms[0]!) });
    const pickFitting = (e: End, f: FittingKind): End => ({ ...e, fitting: f, fittingSize: chain && !e.fittingSize ? String(spec.rope.size) : e.fittingSize });
    const sizes = chain ? START_LISTS.chainSizes : START_LISTS.wireSizes;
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
    /** Until legs and wire or chain are answered the drawing would only show guesses, so the questions stand alone. */
    const preview = answered.has("item");
    const anyway = showNotes && stepNotes.some((n) => n.level !== "info") ? " anyway" : "";
    body = (
      <div className={`guided${multi && preview ? "" : " guided--one"}`}>
        {/* A form, so Enter in any field means Next */}
        <form className="guided__main" noValidate onSubmit={(e) => { e.preventDefault(); if (cur !== "legs" && cur !== "item") go(); }}>
          <StepRail steps={steps.map((s) => STEP_NAME[s])} current={step} reached={reachedIdx} onJump={(i) => setStepId(steps[i]!)} />
          <div className="guided__question">
            {cur === "legs" && (<>
              <h2 className="guided__q">How many legs?</h2>
              <Choices count={4}>
                {[1, 2, 3, 4].map((n) => (
                  <ChoiceCard key={n} selected={!usual && spec.legs === n} onSelect={() => { const s = withLegs(spec, n); answerAndAdvance(s, { quantity: qtyText(s.qty, s.unit) }); }} title={`${n} ${n === 1 ? "leg" : "legs"}`} glyph={legsGlyph(n)} />
                ))}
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
              <h2 className="guided__q">{chain ? "Chain size and grade" : "Rope size and construction"}</h2>
              <div className="guided__fields">
                <label>Size
                  <select value={spec.rope.size} onChange={(e) => setSpec(withRopeSize(spec, Number(e.target.value)))}>
                    {[...new Set([...sizes, spec.rope.size])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d}mm</option>)}
                  </select>
                </label>
                {chain ? (
                  <label>Grade
                    <select value={spec.rope.grade} onChange={(e) => setSpec({ ...spec, rope: { ...spec.rope, grade: e.target.value } })}>
                      {START_LISTS.chainGrades.map((g) => <option key={g}>{g}</option>)}
                    </select>
                  </label>
                ) : (<>
                  <label>Construction
                    <select value={spec.rope.construction} onChange={(e) => setSpec({ ...spec, rope: { ...spec.rope, construction: e.target.value } })}>
                      {START_LISTS.constructions.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <label>Finish
                    <select value={spec.rope.finish} onChange={(e) => setSpec({ ...spec, rope: { ...spec.rope, finish: e.target.value } })}>
                      {START_LISTS.finishes.map((f) => <option key={f}>{f}</option>)}
                    </select>
                  </label>
                </>)}
              </div>
            </>)}
            {cur === "head" && (<>
                <h2 className="guided__q">What joins the legs at the top?</h2>
                <Choices count={2}>
                  {(["masterlink", "assembly"] as const).map((k: NodeKind) => (
                    <ChoiceCard key={k} selected={!usual && spec.head === k} onSelect={() => setSpec({ ...spec, head: k })} title={NODE_LABEL[k]}
                      hint={(spec.legs > 2) === (k === "assembly") ? `Usual for ${spec.legs} legs` : undefined}
                      glyph={glyphBox(<g transform={k === "assembly" ? "scale(0.3) translate(0 -24)" : "scale(0.55)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>, "-34 -26 68 52")} />
                  ))}
                </Choices>
                {spec.head !== "none" && (
                  <div className="guided__fields guided__fields--after">
                    <label>Size<input aria-label={`${NODE_LABEL[spec.head]} size`} value={spec.headSize} placeholder="e.g. 38" onChange={(e) => setSpec({ ...spec, headSize: e.target.value })} /></label>
                    <label>Type code<input aria-label={`${NODE_LABEL[spec.head]} type code`} value={spec.headCode} placeholder="e.g. Gunnebo PO" onChange={(e) => setSpec({ ...spec, headCode: e.target.value })} /></label>
                  </div>
                )}
            </>)}
            {cur === "top" && chain && (<>
                <h2 className="guided__q">{multi && spec.head !== "none" ? `What joins each chain leg to the ${NODE_LABEL[spec.head].toLowerCase()}?` : "What's on the top of the chain?"}</h2>
                <FittingChoices usual={usual} label="Top fitting" options={CHAIN_TOPS} value={spec.top.fitting} onPick={(f) => setSpec({ ...spec, top: pickFitting(spec.top, f) })} />
                {spec.top.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[spec.top.fitting]} e={spec.top} sizeHint={String(spec.rope.size)} onChange={(e) => setSpec({ ...spec, top: e })} />
                )}
            </>)}
            {cur === "top" && !chain && (<>
              <h2 className="guided__q">{multi ? "Top end of each leg" : "Top end"}</h2>
              <TermChoices key="top" usual={usual} label="Top end" value={spec.top.term} onPick={(t) => setSpec({ ...spec, top: { ...spec.top, term: t } })} />
            </>)}
            {cur === "bottom" && !chain && (<>
              <h2 className="guided__q">{multi ? "Bottom end of each leg" : "Bottom end"}</h2>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg
                ? <PerLegEnds spec={spec} part="term" onChange={(i, e) => setBottoms((x, j) => (j === i ? e : x))} />
                : <TermChoices key="bottom" usual={usual} label="Bottom end" value={b0.term} onPick={(t) => setBottoms((b) => ({ ...b, term: t }))} />}
            </>)}
            {(cur === "bottom" && chain) || cur === "addons" ? (<>
              <h2 className="guided__q">{chain ? `What's on the bottom of ${multi ? "each leg" : "the chain"}?` : "Anything fitted to the bottom end?"}</h2>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg ? (
                <PerLegEnds spec={spec} part="fitting" onChange={(i, e) => setBottoms((x, j) => (j === i ? pickFitting(e, e.fitting) : x))} />
              ) : (<>
                <FittingChoices usual={usual} label="Bottom fitting" options={chain ? CHAIN_BOTTOMS : WIRE_ADDONS} value={b0.fitting} onPick={(f) => setBottoms((b) => pickFitting(b, f))} />
                {b0.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[b0.fitting]} e={b0} sizeHint={chain ? String(spec.rope.size) : "e.g. 4.75T"}
                    onChange={(e) => setBottoms((b) => ({ ...b, fittingSize: e.fittingSize, fittingCode: e.fittingCode }))} />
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
                  onChange={(e) => { const unit = e.target.value as Spec["unit"]; setSpec({ ...spec, unit }, { quantity: qtyText(spec.qty, unit) }); }}>
                  <option value="lengths">lengths</option>
                  <option value="sets">sets</option>
                </select>
              </label>
            </>)}
            {showNotes && <RuleNotes notes={stepNotes} onFix={applyFix} />}
          </div>
          <div className="guided__nav">
            {step > 0 && <Button size="big" onClick={() => setStepId(steps[step - 1]!)}>Back</Button>}
            {cur !== "legs" && cur !== "item" && (
              <Button size="big" variant="primary" type="submit">{last ? `Finish drawing${anyway}` : `Next${anyway}`}</Button>
            )}
          </div>
        </form>
        {preview && <div className="guided__preview"><SlingSvg graph={drawing?.graph ?? layout(spec)} viewBox={steadyViewBox(spec.legs)} /></div>}
      </div>
    );
  } else if (drawing) {
    body = (
      <div className={`sling-done${(spec?.legs ?? drawing.graph.legs.length) === 1 ? " sling-done--one" : ""}`}>
        {/* Same frame as Guided, so the drawing and its labels keep their size when the sling is finished. */}
        <div className="sling-done__drawing"><SlingSvg graph={drawing.graph} viewBox={spec ? steadyViewBox(spec.legs) : undefined} /></div>
        <div className="sling-done__side">
          <MaterialsList graph={drawing.graph} quantity={sling.quantity} />
          <RuleNotes label="Notes" notes={notes} onFix={applyFix} />
          {spec && <div className="row"><Button onClick={() => void changeAnswers()}>Change answers</Button></div>}
        </div>
      </div>
    );
  }

  return (
    <SlingTag label={label} item={item} stamps={stamps} done={!!drawing?.finished} actions={actions}>
      <div className="no-print">{body}</div>
      {children}
    </SlingTag>
  );
}
