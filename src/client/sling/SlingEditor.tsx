// One sling on the FW: choose Guided or Custom, answer Guided one question at a time, then see the finished drawing and materials.
import { useState } from "react";
import type { SlingDraft } from "../../shared/fw";
import { describe, graphBounds, layout, materials, newSpec, qtyText, START_LISTS, TERM_LABEL, tagStamps, WIRE_TERMS, type Spec, type TermKind } from "../../shared/sling";
import { Button, ChoiceCard, SlingTag, StepRail } from "../ui/controls";
import { SlingSvg, TERM_LEN, TermGlyph } from "./SlingSvg";
import "./sling.css";

const STEPS = ["Legs", "Wire or chain", "Size", "Ends", "Length", "Quantity"] as const;

function TermChoices({ value, onPick, label }: { value: TermKind; onPick: (t: TermKind) => void; label: string }) {
  return (
    <div className="guided__choices guided__choices--dense" role="group" aria-label={label}>
      {WIRE_TERMS.map((t) => (
        <ChoiceCard key={t} selected={value === t} onSelect={() => onPick(t)} title={TERM_LABEL[t]}
          glyph={<svg viewBox="-38 -26 76 52" width="84" height="46" className="sling-glyph"><g transform="translate(26 0)"><line x1={-64} y1={0} x2={-TERM_LEN[t]} y2={0} className="pd-rope" /><TermGlyph kind={t} /></g></svg>} />
      ))}
    </div>
  );
}

export function MaterialsList({ spec, quantity, label = "Materials" }: { spec: Spec; quantity: string; label?: string }) {
  const lines = materials(layout(spec), quantity);
  return (
    <section className="materials" aria-label={label}>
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
  const [step, setStep] = useState(0);
  const drawing = sling.drawing ?? null;
  const spec = drawing?.spec;

  const save = (s: Spec, finished: boolean, extra: Partial<SlingDraft> = {}) =>
    onChange({ ...sling, ...extra, drawing: { source: "guided", spec: s, graph: layout(s), finished } });
  const setSpec = (s: Spec, extra: Partial<SlingDraft> = {}) => save(s, drawing?.finished ?? false, extra);
  const next = () => setStep((i) => Math.min(i + 1, STEPS.length - 1));
  // Finishing fills an empty description from the answers; staff can still edit it.
  const finish = () => spec && save(spec, true, sling.description.trim() ? {} : { description: describe(spec) });

  // Stamp only what has been answered: size once past the Size step, legs once past Legs, lengths once past Length.
  const answered = drawing?.finished ? STEPS.length : step;
  const stamps = spec
    ? tagStamps(spec, sling.quantity).filter((_, i) => (i === 0 ? answered > 2 : i === 1 ? answered > 0 : true))
    : sling.quantity.trim() ? [`Qty ${sling.quantity.trim()}`] : [];
  const item = spec ? spec.rope.material : null;

  // Workspace: the drawing on a canvas, and a side panel with whatever this sling needs next.
  const mode = !drawing || !spec ? "start" : drawing.finished ? "done" : "guided";
  let panel: React.ReactNode;
  if (!drawing || !spec) {
    panel = (
      <div className="sling-start">
        <h3 className="panel__title">How do you want to draw this sling?</h3>
        <div className="sling-start__options">
          <ChoiceCard onSelect={() => { setStep(0); setSpec(newSpec()); }} title="Guided"
            description="Answer a few questions and the drawing builds itself. For 1 to 4 leg slings."
            glyph={<svg viewBox="0 0 48 48" width="36" height="36" className="sling-icon"><circle cx="12" cy="12" r="5" /><circle cx="12" cy="24" r="5" /><circle cx="12" cy="36" r="5" /><path d="M21 12h18M21 24h18M21 36h18" /></svg>} />
          <ChoiceCard onSelect={() => undefined} disabled title="Custom" hint="Coming in the next build"
            description="Drag parts onto a blank drawing, for odd shapes."
            glyph={<svg viewBox="0 0 48 48" width="36" height="36" className="sling-icon"><ellipse cx="24" cy="11" rx="6" ry="8" /><path d="M24 19 12 40M24 19l12 21M8 40h8M32 40h8" /></svg>} />
        </div>
      </div>
    );
  } else if (!drawing.finished) {
    const cur = STEPS[step];
    const qty = parseInt(sling.quantity, 10);
    panel = (
      <div className="guided">
        <div className="guided__main">
          <StepRail steps={[...STEPS]} current={step} onJump={setStep} />
          <div className="guided__question">
            {cur === "Legs" && (<>
              <h3 className="guided__q">How many legs?</h3>
              <div className="guided__choices">
                {[1, 2, 3, 4].map((n) => (
                  <ChoiceCard key={n} selected={spec.legs === n} disabled={n > 1} hint={n > 1 ? "coming next" : undefined}
                    onSelect={() => { setSpec({ ...spec, legs: n }); next(); }} title={`${n} ${n === 1 ? "leg" : "legs"}`} />
                ))}
              </div>
            </>)}
            {cur === "Wire or chain" && (<>
              <h3 className="guided__q">Wire rope or chain?</h3>
              <div className="guided__choices">
                <ChoiceCard selected onSelect={next} title="Wire rope" glyph={<svg viewBox="-34 -26 68 52" width="84" height="46" className="sling-glyph"><line x1={-28} y1={0} x2={28} y2={0} className="pd-rope" /></svg>} />
                <ChoiceCard onSelect={() => undefined} disabled title="Chain" hint="coming next" />
              </div>
            </>)}
            {cur === "Size" && (<>
              <h3 className="guided__q">Rope size and construction</h3>
              <div className="guided__fields">
                <label>Size
                  <select value={spec.rope.size} onChange={(e) => setSpec({ ...spec, rope: { ...spec.rope, size: Number(e.target.value) } })}>
                    {START_LISTS.wireSizes.map((d) => <option key={d} value={d}>{d}mm</option>)}
                  </select>
                </label>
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
              </div>
            </>)}
            {cur === "Ends" && (<>
              <h3 className="guided__q">Top end</h3>
              <TermChoices label="Top end" value={spec.top.term} onPick={(t) => setSpec({ ...spec, top: { ...spec.top, term: t } })} />
              <h3 className="guided__q guided__q--second">Bottom end</h3>
              <TermChoices label="Bottom end" value={spec.bottoms[0]!.term} onPick={(t) => setSpec({ ...spec, bottoms: [{ ...spec.bottoms[0]!, term: t }] })} />
            </>)}
            {cur === "Length" && (<>
              <h3 className="guided__q">Finished length</h3>
              <label className="guided__big">
                <input aria-label="Finished length in metres" type="number" min={0} step={0.5} value={spec.lengths[0] || ""} autoFocus onChange={(e) => setSpec({ ...spec, lengths: [Number(e.target.value)] })} /> m
              </label>
            </>)}
            {cur === "Quantity" && (<>
              <h3 className="guided__q">How many?</h3>
              <label className="guided__big">
                <input aria-label="Quantity" type="number" min={1} value={Number.isNaN(qty) ? "" : qty} autoFocus
                  onChange={(e) => setSpec({ ...spec, qty: e.target.value }, { quantity: qtyText(e.target.value, spec.unit) })} /> {spec.unit}
              </label>
            </>)}
          </div>
          <div className="guided__nav">
            <Button size="big" onClick={() => setStep((i) => Math.max(0, i - 1))} disabled={step === 0}>Back</Button>
            {cur !== "Legs" && (step < STEPS.length - 1
              ? <Button size="big" variant="primary" onClick={next}>Next</Button>
              : <Button size="big" variant="primary" onClick={finish}>Finish drawing</Button>)}
          </div>
        </div>
      </div>
    );
  } else {
    panel = (
      <div className="sling-done">
        <MaterialsList spec={spec} quantity={sling.quantity} />
        <div className="row">
          <Button onClick={() => { setStep(0); onChange({ ...sling, drawing: { ...drawing, finished: false } }); }}>Change answers</Button>
        </div>
      </div>
    );
  }

  return (
    <SlingTag label={label} item={item} stamps={stamps} done={!!drawing?.finished} actions={actions}>
      <div className={`sling-ws sling-ws--${mode}`}>
        <div className="sling-ws__canvas no-print">
          {drawing ? <SlingSvg graph={drawing.graph} /> : <p className="sling-ws__empty">The drawing appears here as you answer.</p>}
        </div>
        <div className="sling-ws__panel">
          <div className="no-print">{panel}</div>
          {/* Print: a finished drawing, then the description and qty, then the materials under them.
              An unfinished Guided drawing still holds default answers, so it doesn't print. */}
          {drawing?.finished && spec && (
            <div className="paper-only sling-print__drawing">
              <SlingSvg graph={drawing.graph} viewBox={graphBounds(drawing.graph) ?? undefined} />
            </div>
          )}
          {children}
          {drawing?.finished && spec && (
            <div className="paper-only sling-print__materials"><MaterialsList spec={spec} quantity={sling.quantity} label="Printed materials" /></div>
          )}
        </div>
      </div>
    </SlingTag>
  );
}
