// One sling on the FW: choose Guided or Custom, answer Guided one question at a time, then see the finished drawing and materials.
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

type StepId = "legs" | "item" | "size" | "top" | "ends" | "addons" | "length" | "qty";
const STEP_NAME: Record<StepId, string> = {
  legs: "Legs", item: "Wire or chain", size: "Size", top: "Top", ends: "Ends", addons: "Add-ons", length: "Length", qty: "Quantity",
};

/** The questions for these answers: multi-leg and chain slings ask what is at the top; wire asks for add-ons after its ends. */
function stepsFor(s: Spec): StepId[] {
  const chain = s.rope.material === "chain";
  return ["legs", "item", "size", ...(s.legs > 1 || chain ? (["top"] as const) : []), "ends", ...(chain ? [] : (["addons"] as const)), "length", "qty"];
}

const glyphBox = (children: React.ReactNode, viewBox = "-38 -26 76 52") => (
  <svg viewBox={viewBox} width="84" height="46" className="sling-glyph">{children}</svg>
);
const fittingGlyph = (f: FittingKind) =>
  f === "none" ? undefined : glyphBox(<g transform="translate(-20 -4)"><FittingGlyph kind={f} /></g>, "-34 -26 68 56");

function TermChoices({ value, onPick, label }: { value: TermKind; onPick: (t: TermKind) => void; label: string }) {
  return (
    <div className="guided__choices guided__choices--dense" role="group" aria-label={label}>
      {WIRE_TERMS.map((t) => (
        <ChoiceCard key={t} selected={value === t} onSelect={() => onPick(t)} title={TERM_LABEL[t]}
          glyph={glyphBox(<g transform="translate(26 0)"><line x1={-64} y1={0} x2={t === "plain" ? 0 : -40} y2={0} className="pd-rope" /><TermGlyph kind={t} /></g>)} />
      ))}
    </div>
  );
}

function FittingChoices({ options, value, onPick, label }: { options: FittingKind[]; value: FittingKind; onPick: (f: FittingKind) => void; label: string }) {
  return (
    <div className="guided__choices guided__choices--dense" role="group" aria-label={label}>
      {options.map((f) => <ChoiceCard key={f} selected={value === f} onSelect={() => onPick(f)} title={FITTING_LABEL[f]} glyph={fittingGlyph(f)} />)}
    </div>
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
    <div className="perleg">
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
              <label className="perleg__field">Size<input aria-label={`Leg ${i + 1} size`} value={b.fittingSize} onChange={(x) => onChange(i, { ...b, fittingSize: x.target.value })} /></label>
              <label className="perleg__field">Type code<input aria-label={`Leg ${i + 1} type code`} placeholder="e.g. Bk" value={b.fittingCode} onChange={(x) => onChange(i, { ...b, fittingCode: x.target.value })} /></label>
            </>)}
          </>)}
        </div>
      ))}
    </div>
  );
}

function SameOrPerLeg({ perLeg, onChange, same = "Same for every leg", per = "Different per leg" }: { perLeg: boolean; onChange: (perLeg: boolean) => void; same?: string; per?: string }) {
  return (
    <div className="guided__seg" role="group" aria-label="Same or different per leg">
      <ChoiceCard selected={!perLeg} onSelect={() => onChange(false)} title={same} />
      <ChoiceCard selected={perLeg} onSelect={() => onChange(true)} title={per} />
    </div>
  );
}

/** Which Guided question a rule note sits beside. */
function stepOf(a: Advice, chain: boolean): StepId {
  switch (a.about) {
    case "head": case "top": return "top";
    case "bottom": return chain ? "ends" : "addons";
    case "terminations": return "ends";
    case "length": return "length";
    case "quantity": return "qty";
  }
}

/** Rule notes with their one-click fixes. Screen only: they never print and never block saving or printing. */
function RuleNotes({ notes, onFix, label }: { notes: Advice[]; onFix: (fix: Fix) => void; label?: string }) {
  if (!notes.length) return null;
  return (
    <section className="rule-notes no-print" aria-label={label}>
      {label && <h4 className="materials__title">{label}</h4>}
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
      <h4 className="materials__title">Materials <span className="muted">for {quantity.trim() || "1 (no quantity yet)"}</span></h4>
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
  const spec = drawing?.spec ?? null;
  const steps = spec ? stepsFor(spec) : [];
  const step = Math.max(0, steps.indexOf(stepId));

  const save = (s: Spec, finished: boolean, extra: Partial<SlingDraft> = {}) =>
    onChange({ ...sling, ...extra, drawing: { source: "guided", spec: s, graph: layout(s), finished } });
  const setSpec = (s: Spec, extra: Partial<SlingDraft> = {}) => save(s, drawing?.finished ?? false, extra);
  /** Move on from the current question; the questions that follow depend on the answers so far. */
  const advance = (s: Spec) => {
    const next = stepsFor(s);
    setStepId(next[Math.min(next.indexOf(steps[step]!) + 1, next.length - 1)]!);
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
  const finish = () => spec && save(spec, true, { description: description(spec) });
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
    setStepId("legs");
    save(spec, false);
  };

  // Stamp only what has been answered: size once past the Size step, legs once past Legs.
  // Keys name the slot, not the text, so editing a length or quantity doesn't re-stamp it.
  const answered = new Set<StepId>(drawing?.finished ? steps : steps.slice(0, step));
  const stamps: Stamp[] = spec
    ? (() => {
        const raw = tagStamps(spec, sling.quantity);
        const keys = ["size", "legs", ...(spec.lengths.some(Boolean) ? ["length"] : []), "qty"];
        return raw.map((text, i) => ({ key: keys[i]!, text })).filter((s) => (s.key === "size" ? answered.has("size") : s.key === "legs" ? answered.has("legs") : true));
      })()
    : sling.quantity.trim() ? [{ key: "qty", text: `Qty ${sling.quantity.trim()}` }] : [];
  const item = spec ? spec.rope.material : drawing?.graph.legs[0]?.rope.material ?? null;

  let body: React.ReactNode;
  if (!drawing) {
    body = (
      <div className="sling-start">
        <h3 className="guided__q">How do you want to draw this sling?</h3>
        <div className="sling-start__options">
          <ChoiceCard onSelect={() => { setStepId("legs"); setSpec(newSpec()); }} title="Guided"
            description="Answer a few questions and the drawing builds itself. For 1 to 4 leg slings."
            glyph={<svg viewBox="0 0 48 48" width="52" height="52" className="sling-icon"><circle cx="12" cy="12" r="5" /><circle cx="12" cy="24" r="5" /><circle cx="12" cy="36" r="5" /><path d="M21 12h18M21 24h18M21 36h18" /></svg>} />
          <ChoiceCard onSelect={() => undefined} disabled title="Custom"
            description="Drag parts onto a blank drawing. Coming with the next build."
            glyph={<svg viewBox="0 0 48 48" width="52" height="52" className="sling-icon"><ellipse cx="24" cy="11" rx="6" ry="8" /><path d="M24 19 12 40M24 19l12 21M8 40h8M32 40h8" /></svg>} />
        </div>
      </div>
    );
  } else if (drawing.source === "guided" && !drawing.finished && spec) {
    const cur = steps[step]!;
    const chain = spec.rope.material === "chain";
    const multi = spec.legs > 1;
    const perLeg = !!spec.bottomsPerLeg && multi;
    const setBottoms = (f: (e: End, i: number) => End) => setSpec({ ...spec, bottoms: spec.bottoms.map(f) });
    const setPerLeg = (on: boolean) => setSpec({ ...spec, bottomsPerLeg: on, bottoms: on ? spec.bottoms : spec.bottoms.map(() => spec.bottoms[0]!) });
    const pickFitting = (e: End, f: FittingKind): End => ({ ...e, fitting: f, fittingSize: chain && !e.fittingSize ? String(spec.rope.size) : e.fittingSize });
    const sizes = chain ? START_LISTS.chainSizes : START_LISTS.wireSizes;
    const qty = parseInt(sling.quantity, 10);
    const b0 = spec.bottoms[0]!;
    body = (
      <div className="guided">
        <div className="guided__main">
          <StepRail steps={steps.map((s) => STEP_NAME[s])} current={step} onJump={(i) => setStepId(steps[i]!)} />
          <div className="guided__question">
            {cur === "legs" && (<>
              <h3 className="guided__q">How many legs?</h3>
              <div className="guided__choices">
                {[1, 2, 3, 4].map((n) => (
                  <ChoiceCard key={n} selected={spec.legs === n} onSelect={() => { const s = withLegs(spec, n); answerAndAdvance(s, { quantity: qtyText(s.qty, s.unit) }); }} title={`${n} ${n === 1 ? "leg" : "legs"}`} />
                ))}
              </div>
            </>)}
            {cur === "item" && (<>
              <h3 className="guided__q">Wire rope or chain?</h3>
              <div className="guided__choices">
                <ChoiceCard selected={!chain} onSelect={() => answerAndAdvance(withMaterial(spec, "wire"))} title="Wire rope"
                  glyph={glyphBox(<line x1={-28} y1={0} x2={28} y2={0} className="pd-rope" />, "-34 -26 68 52")} />
                <ChoiceCard selected={chain} onSelect={() => answerAndAdvance(withMaterial(spec, "chain"))} title="Chain"
                  glyph={glyphBox(<g>{[-21, -7, 7, 21].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={8} ry={i % 2 ? 1.6 : 4.5} />)}</g>, "-34 -26 68 52")} />
              </div>
            </>)}
            {cur === "size" && (<>
              <h3 className="guided__q">{chain ? "Chain size and grade" : "Rope size and construction"}</h3>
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
            {cur === "top" && (<>
              {multi && (<>
                <h3 className="guided__q">What joins the legs at the top?</h3>
                <div className="guided__choices">
                  {(["masterlink", "assembly"] as const).map((k: NodeKind) => (
                    <ChoiceCard key={k} selected={spec.head === k} onSelect={() => setSpec({ ...spec, head: k })} title={NODE_LABEL[k]}
                      hint={(spec.legs > 2) === (k === "assembly") ? `usual for ${spec.legs} legs` : undefined}
                      glyph={glyphBox(<g transform={k === "assembly" ? "scale(0.3) translate(0 -24)" : "scale(0.55)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>, "-34 -26 68 52")} />
                  ))}
                </div>
                {spec.head !== "none" && (
                  <div className="guided__fields guided__fields--after">
                    <label>Size<input aria-label={`${NODE_LABEL[spec.head]} size`} value={spec.headSize} placeholder="e.g. 38" onChange={(e) => setSpec({ ...spec, headSize: e.target.value })} /></label>
                    <label>Type code<input aria-label={`${NODE_LABEL[spec.head]} type code`} value={spec.headCode} placeholder="e.g. Gunnebo PO" onChange={(e) => setSpec({ ...spec, headCode: e.target.value })} /></label>
                  </div>
                )}
              </>)}
              {chain && (<>
                <h3 className={`guided__q${multi ? " guided__q--second" : ""}`}>{multi ? "Joined to the chain with" : "What's on the top of the chain?"}</h3>
                <FittingChoices label="Top fitting" options={CHAIN_TOPS} value={spec.top.fitting} onPick={(f) => setSpec({ ...spec, top: pickFitting(spec.top, f) })} />
                {spec.top.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[spec.top.fitting]} e={spec.top} sizeHint={String(spec.rope.size)} onChange={(e) => setSpec({ ...spec, top: e })} />
                )}
              </>)}
            </>)}
            {cur === "ends" && !chain && (<>
              <h3 className="guided__q">{multi ? "Top end of each leg" : "Top end"}</h3>
              <TermChoices label="Top end" value={spec.top.term} onPick={(t) => setSpec({ ...spec, top: { ...spec.top, term: t } })} />
              <h3 className="guided__q guided__q--second">Bottom end</h3>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg
                ? <PerLegEnds spec={spec} part="term" onChange={(i, e) => setBottoms((x, j) => (j === i ? e : x))} />
                : <TermChoices label="Bottom end" value={b0.term} onPick={(t) => setBottoms((b) => ({ ...b, term: t }))} />}
            </>)}
            {(cur === "ends" && chain) || cur === "addons" ? (<>
              <h3 className="guided__q">{chain ? `What's on the bottom of ${multi ? "each leg" : "the chain"}?` : "Anything fitted to the bottom end?"}</h3>
              {multi && <SameOrPerLeg perLeg={perLeg} onChange={setPerLeg} />}
              {perLeg ? (
                <PerLegEnds spec={spec} part="fitting" onChange={(i, e) => setBottoms((x, j) => (j === i ? pickFitting(e, e.fitting) : x))} />
              ) : (<>
                <FittingChoices label="Bottom fitting" options={chain ? CHAIN_BOTTOMS : WIRE_ADDONS} value={b0.fitting} onPick={(f) => setBottoms((b) => pickFitting(b, f))} />
                {b0.fitting !== "none" && (
                  <FittingFields label={FITTING_LABEL[b0.fitting]} e={b0} sizeHint={chain ? String(spec.rope.size) : "e.g. 4.75T"}
                    onChange={(e) => setBottoms((b) => ({ ...b, fittingSize: e.fittingSize, fittingCode: e.fittingCode }))} />
                )}
              </>)}
            </>) : null}
            {cur === "length" && (<>
              <h3 className="guided__q">Finished length</h3>
              {multi && (
                <SameOrPerLeg perLeg={!!spec.lengthsPerLeg} same="Same length for all legs" per="One length per leg"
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
              <h3 className="guided__q">How many?</h3>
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
            <RuleNotes notes={notes.filter((n) => stepOf(n, chain) === cur)} onFix={applyFix} />
          </div>
          <div className="guided__nav">
            <Button size="big" onClick={() => setStepId(steps[Math.max(0, step - 1)]!)} disabled={step === 0}>Back</Button>
            {cur !== "legs" && cur !== "item" && (step < steps.length - 1
              ? <Button size="big" variant="primary" onClick={() => advance(spec)}>Next</Button>
              : <Button size="big" variant="primary" onClick={finish}>Finish drawing</Button>)}
          </div>
        </div>
        <div className="guided__preview"><SlingSvg graph={drawing.graph} viewBox={steadyViewBox(spec.legs)} /></div>
      </div>
    );
  } else {
    body = (
      <div className="sling-done">
        <div className="sling-done__drawing"><SlingSvg graph={drawing.graph} /></div>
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
