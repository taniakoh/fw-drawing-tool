// PROTOTYPE (ticket #6). Variant A: choose guided or freehand up front; guided asks one question at a time.
import { useEffect, useRef, useState } from "react";
import { EndFields, MaterialsPanel, RopeFields, SampleLoader } from "./common";
import { FreehandEditor } from "./Freehand";
import {
  end, FITTING_LABEL, TERM_LABEL, withLegs, WIRE_TERMS,
  type End, type FittingKind, type Spec, type TermKind,
} from "./model";
import { FittingGlyph, NodeGlyph, SlingSvg, TermGlyph } from "./SlingSvg";
import type { VariantProps } from "./types";
import { describe, qtyText } from "./model";

type StepId = "legs" | "item" | "size" | "top" | "ends" | "addons" | "length" | "qty";

function Choice({ on, onClick, children, glyph }: { on: boolean; onClick: () => void; children: React.ReactNode; glyph?: React.ReactNode }) {
  return (
    <button type="button" className={`pd-choice${on ? " is-on" : ""}`} aria-pressed={on} onClick={onClick}>
      {glyph && <svg viewBox="-34 -26 68 52" className="pd-choice__glyph" aria-hidden="true">{glyph}</svg>}
      <span>{children}</span>
    </button>
  );
}

function YesNo({ value, onChange, yes, no }: { value: boolean; onChange: (v: boolean) => void; yes: string; no: string }) {
  return (
    <div className="pd-seg" role="group">
      <button type="button" aria-pressed={value} className={value ? "is-on" : ""} onClick={() => onChange(true)}>{yes}</button>
      <button type="button" aria-pressed={!value} className={!value ? "is-on" : ""} onClick={() => onChange(false)}>{no}</button>
    </div>
  );
}

const chainBottoms: FittingKind[] = ["clevis-hook", "grab-hook", "eye-hook", "shackle", "none"];

export function VariantA({ state, setSpec, setGraph, qty, onQty, focus, onDescribe }: VariantProps) {
  const { spec, graph, source } = state;
  const [mode, setMode] = useState<"choose" | "guided" | "freehand" | "done">(source === "freehand" ? "freehand" : source === "guided" ? "done" : "choose");
  const [step, setStep] = useState(0);
  const [sameBottom, setSameBottom] = useState(true);
  const [sameLen, setSameLen] = useState(true);
  const chain = spec.rope.material === "chain";
  const here = useRef<HTMLDivElement>(null);
  // Opening Custom brings the sling to the top of the screen so the drawing area is in view.
  useEffect(() => { if (mode === "freehand" && !focus) here.current?.closest(".sling")?.scrollIntoView({ block: "start" }); }, [mode]);
  const loseCustom = (what: string) => source !== "freehand" || confirm(`${what} redraws the sling and drops your Custom changes. Continue?`);

  const steps: StepId[] = ["legs", "item", "size", ...(spec.legs > 1 ? (["top"] as const) : []), "ends", ...(!chain ? (["addons"] as const) : []), "length", "qty"];
  const cur = steps[Math.min(step, steps.length - 1)]!;
  const set = (s: Spec) => setSpec(s);
  const setBottoms = (f: (e: End, i: number) => End) => set({ ...spec, bottoms: spec.bottoms.map(f) });

  if (mode === "choose") {
    return (
      <div className="pd-start">
        <h3 className="pd-start__q">How do you want to draw this sling?</h3>
        <div className="pd-start__options">
          <button type="button" className="pd-bigchoice" onClick={() => { setMode("guided"); setStep(0); set(spec); }}>
            <svg viewBox="0 0 48 48" className="pd-bigchoice__icon" aria-hidden="true"><circle cx="12" cy="12" r="5" /><path d="M21 12h18M12 24h0" /><circle cx="12" cy="36" r="5" /><path d="M21 36h18M21 24h18" /><circle cx="12" cy="24" r="5" /></svg>
            <strong>Guided</strong>
            <span>Answer a few questions and the drawing builds itself. For 1 to 4 leg slings.</span>
          </button>
          <button type="button" className="pd-bigchoice" onClick={() => { setGraph({ nodes: [], legs: [] }); setMode("freehand"); }}>
            <svg viewBox="0 0 48 48" className="pd-bigchoice__icon" aria-hidden="true"><ellipse cx="24" cy="11" rx="6" ry="8" /><path d="M24 19 L12 40 M24 19 L36 40" /><path d="M8 40h8M32 40h8" /></svg>
            <strong>Custom</strong>
            <span>Drag parts onto a blank drawing. For shapes the questions don't cover.</span>
          </button>
        </div>
        <SampleLoader onLoad={(s) => { set(s); setSameBottom(s.bottoms.every((b) => JSON.stringify(b) === JSON.stringify(s.bottoms[0]))); setSameLen(new Set(s.lengths).size === 1); onQty(qtyText(s)); onDescribe(describe(s)); setMode("done"); }} />
      </div>
    );
  }

  if (mode === "freehand") {
    return (
      <div className="pd-stack" ref={here}>
        <FreehandEditor graph={graph} setGraph={setGraph} focus={focus} />
        <div className="pd-row">
          <button type="button" className="link" onClick={() => { if (!graph.legs.length || confirm("Start again? This clears the drawing.")) setMode("choose"); }}><svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 L7 10 L12.5 15.5" /></svg>Start again</button>
        </div>
        <MaterialsPanel graph={graph} qty={qty} />
      </div>
    );
  }

  if (mode === "done") {
    return (
      <div className="pd-done">
        <div className="pd-done__drawing"><SlingSvg graph={graph} /></div>
        <div className="pd-done__side">
          <MaterialsPanel graph={graph} qty={qty} />
          <div className="pd-row">
            <button type="button" onClick={() => { if (loseCustom("Changing answers")) { setMode("guided"); setStep(0); } }}>Change answers</button>
            <button type="button" onClick={() => setMode("freehand")}>Edit in Custom</button>
          </div>
          <p className="muted pd-small">Edit in Custom keeps this drawing so you can move parts, add legs or change one end. Changing answers afterwards redraws it.</p>
        </div>
      </div>
    );
  }

  const next = () => (step >= steps.length - 1 ? setMode("done") : setStep(step + 1));

  return (
    <div className="pd-wizard">
      <div className="pd-wizard__main">
        <ol className="pd-steps" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s} className={i === step ? "is-cur" : i < step ? "is-done" : ""} aria-current={i === step ? "step" : undefined}>
              <button type="button" disabled={i > step} onClick={() => setStep(i)} title={STEP_NAME[s]} aria-label={`Step ${i + 1}: ${STEP_NAME[s]}`}>
                <span className="pd-steps__n" aria-hidden="true">{i < step ? <svg viewBox="0 0 16 16"><path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" /></svg> : i + 1}</span>
                <span className="pd-steps__name">{STEP_NAME[s]}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="pd-question">
          {cur === "legs" && (
            <>
              <h3>How many legs?</h3>
              <div className="pd-choices">
                {[1, 2, 3, 4].map((n) => <Choice key={n} on={spec.legs === n} onClick={() => { set(withLegs(spec, n)); setStep(1); }}>{n} {n === 1 ? "leg" : "legs"}</Choice>)}
                <Choice on={false} onClick={() => { setGraph({ nodes: [], legs: [] }); setMode("freehand"); }}>Other shape (Custom)</Choice>
              </div>
            </>
          )}
          {cur === "item" && (
            <>
              <h3>Wire rope or chain?</h3>
              <div className="pd-choices">
                <Choice on={!chain} onClick={() => { set({ ...spec, rope: { ...spec.rope, material: "wire", size: 20, grade: "", construction: spec.rope.construction || "6x24 FC", finish: spec.rope.finish || "galv" }, top: end("thimble-eye"), bottoms: spec.bottoms.map(() => end("thimble-eye")) }); next(); }}
                  glyph={<line x1={-28} y1={0} x2={28} y2={0} className="pd-rope" />}>Wire rope</Choice>
                <Choice on={chain} onClick={() => { set({ ...spec, rope: { ...spec.rope, material: "chain", size: 16, grade: "G100" }, top: end("none", spec.legs > 1 ? "hammerlock" : "none", "16"), bottoms: spec.bottoms.map(() => end("none", "clevis-hook", "16")) }); next(); }}
                  glyph={<g>{[-21, -7, 7, 21].map((x, i) => <ellipse key={x} cx={x} cy={0} rx={8} ry={i % 2 ? 1.6 : 4.5} />)}</g>}>Chain</Choice>
              </div>
            </>
          )}
          {cur === "size" && (
            <>
              <h3>{chain ? "Chain size and grade" : "Rope size and construction"}</h3>
              <RopeFields rope={spec.rope} onChange={(r) => set({
                ...spec, rope: r,
                ...(r.material === "chain" ? { top: { ...spec.top, fittingSize: String(r.size) }, bottoms: spec.bottoms.map((b) => ({ ...b, fittingSize: b.fitting === "shackle" ? b.fittingSize : String(r.size) })) } : {}),
              })} />
            </>
          )}
          {cur === "top" && (
            <>
              <h3>What joins the legs at the top?</h3>
              <div className="pd-choices">
                {(["masterlink", "assembly"] as const).map((k) => (
                  <Choice key={k} on={spec.head === k} onClick={() => set({ ...spec, head: k })}
                    glyph={<g transform={k === "assembly" ? "scale(0.32) translate(0 -24)" : "scale(0.55)"}><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} /></g>}>
                    {k === "assembly" ? "Masterlink assembly" : "Masterlink"}{(spec.legs > 2) === (k === "assembly") && <em className="pd-rec">usual for {spec.legs} legs</em>}
                  </Choice>
                ))}
              </div>
              <div className="pd-fields">
                <label>Size<input value={spec.headSize} onChange={(e) => set({ ...spec, headSize: e.target.value })} placeholder="e.g. 25B7" /></label>
                <label>Type code<input value={spec.headCode} onChange={(e) => set({ ...spec, headCode: e.target.value })} placeholder="e.g. Gunnebo" /></label>
              </div>
              {chain && (
                <>
                  <h4 className="pd-subq">Joined to the chain with</h4>
                  <div className="pd-choices">
                    {(["hammerlock", "link", "none"] as const).map((f) => (
                      <Choice key={f} on={spec.top.fitting === f} onClick={() => set({ ...spec, top: { ...spec.top, fitting: f, fittingSize: String(spec.rope.size) } })}
                        glyph={f !== "none" ? <g transform="translate(-12 0)"><FittingGlyph kind={f} /></g> : undefined}>{f === "none" ? "Nothing" : FITTING_LABEL[f]}</Choice>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {cur === "ends" && !chain && (
            <>
              <h3>{spec.legs > 1 ? "Top end of each leg" : "First end"}</h3>
              <TermChoices value={spec.top.term} onPick={(t) => set({ ...spec, top: { ...spec.top, term: t } })} />
              <h3 className="pd-q2">{spec.legs > 1 ? "Bottom end" : "Other end"}</h3>
              {spec.legs > 1 && <YesNo value={sameBottom} onChange={setSameBottom} yes="Same for every leg" no="Different per leg" />}
              {sameBottom ? (
                <TermChoices value={spec.bottoms[0]!.term} onPick={(t) => setBottoms((b) => ({ ...b, term: t }))} />
              ) : (
                <div className="pd-perleg">
                  {spec.bottoms.map((b, i) => (
                    <label key={i}>Leg {i + 1}
                      <select value={b.term} onChange={(e) => setBottoms((x, j) => (j === i ? { ...x, term: e.target.value as TermKind } : x))}>
                        {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          {cur === "ends" && chain && (
            <>
              <h3>What's on the bottom of each leg?</h3>
              {spec.legs > 1 && <YesNo value={sameBottom} onChange={setSameBottom} yes="Same for every leg" no="Different per leg" />}
              {sameBottom ? (
                <>
                  <div className="pd-choices">
                    {chainBottoms.map((f) => (
                      <Choice key={f} on={spec.bottoms[0]!.fitting === f} onClick={() => setBottoms((b) => ({ ...b, fitting: f, fittingSize: b.fittingSize || String(spec.rope.size) }))}
                        glyph={f !== "none" ? <g transform="translate(-18 -6)"><FittingGlyph kind={f} /></g> : undefined}>{f === "none" ? "Nothing" : FITTING_LABEL[f]}</Choice>
                    ))}
                  </div>
                  {spec.bottoms[0]!.fitting !== "none" && (
                    <div className="pd-fields">
                      <label>Size<input value={spec.bottoms[0]!.fittingSize} onChange={(e) => setBottoms((b) => ({ ...b, fittingSize: e.target.value }))} /></label>
                      <label>Type code<input value={spec.bottoms[0]!.fittingCode} onChange={(e) => setBottoms((b) => ({ ...b, fittingCode: e.target.value }))} placeholder="e.g. Bk" /></label>
                    </div>
                  )}
                </>
              ) : (
                <div className="pd-perleg pd-perleg--wide">
                  {spec.bottoms.map((b, i) => (
                    <EndFields key={i} label={`Leg ${i + 1}`} e={b} chain onChange={(e) => setBottoms((x, j) => (j === i ? e : x))} />
                  ))}
                </div>
              )}
            </>
          )}
          {cur === "addons" && (
            <>
              <h3>Anything on the bottom ends?</h3>
              <p className="muted pd-small">Shackles or hooks fitted through the {spec.bottoms[0] ? TERM_LABEL[spec.bottoms[0].term].toLowerCase() : "end"}.</p>
              {spec.legs > 1 && <YesNo value={sameBottom} onChange={setSameBottom} yes="Same for every leg" no="Different per leg" />}
              {sameBottom ? (
                <>
                  <div className="pd-choices">
                    {(["none", "shackle", "eye-hook", "clevis-hook"] as const).map((f) => (
                      <Choice key={f} on={spec.bottoms[0]!.fitting === f} onClick={() => setBottoms((b) => ({ ...b, fitting: f }))}
                        glyph={f !== "none" ? <g transform="translate(-18 -6)"><FittingGlyph kind={f} /></g> : undefined}>{f === "none" ? "Nothing" : FITTING_LABEL[f]}</Choice>
                    ))}
                  </div>
                  {spec.bottoms[0]!.fitting !== "none" && (
                    <div className="pd-fields">
                      <label>Size<input value={spec.bottoms[0]!.fittingSize} onChange={(e) => setBottoms((b) => ({ ...b, fittingSize: e.target.value }))} placeholder="4.75T" /></label>
                      <label>Type code<input value={spec.bottoms[0]!.fittingCode} onChange={(e) => setBottoms((b) => ({ ...b, fittingCode: e.target.value }))} placeholder="e.g. Bow Sp" /></label>
                    </div>
                  )}
                </>
              ) : (
                <div className="pd-perleg pd-perleg--wide">
                  {spec.bottoms.map((b, i) => <EndFields key={i} label={`Leg ${i + 1}`} e={b} chain={false} onChange={(e) => setBottoms((x, j) => (j === i ? e : x))} />)}
                </div>
              )}
            </>
          )}
          {cur === "length" && (
            <>
              <h3>Finished length</h3>
              {spec.legs > 1 && <YesNo value={sameLen} onChange={setSameLen} yes="Same for all legs" no="Different per leg" />}
              {sameLen || spec.legs === 1 ? (
                <label className="pd-big-input"><input type="number" min={0} step={0.5} value={spec.lengths[0] || ""} autoFocus
                  onChange={(e) => set({ ...spec, lengths: spec.lengths.map(() => Number(e.target.value)) })} /> m</label>
              ) : (
                <div className="pd-perleg">
                  {spec.lengths.map((m, i) => (
                    <label key={i}>Leg {i + 1}<span className="pd-unit"><input type="number" min={0} step={0.5} value={m || ""} onChange={(e) => set({ ...spec, lengths: spec.lengths.map((x, j) => (j === i ? Number(e.target.value) : x)) })} /> m</span></label>
                  ))}
                </div>
              )}
            </>
          )}
          {cur === "qty" && (
            <>
              <h3>How many?</h3>
              <label className="pd-big-input"><input type="number" min={1} value={parseInt(qty, 10) || ""} autoFocus onChange={(e) => onQty(qtyText({ qty: e.target.value, unit: spec.unit }))} /> {spec.unit}</label>
            </>
          )}
        </div>

        <div className="pd-row pd-wizard__nav">
          <button type="button" onClick={() => (step === 0 ? setMode("choose") : setStep(step - 1))}>Back</button>
          {cur !== "legs" && <button type="button" className="primary" onClick={next} disabled={cur === "qty" && !parseInt(qty, 10)}>{step >= steps.length - 1 ? "Finish drawing" : "Next"}</button>}
        </div>
      </div>
      <div className="pd-wizard__preview">
        <SlingSvg graph={graph} />
      </div>
    </div>
  );
}

const STEP_NAME: Record<StepId, string> = { legs: "Legs", item: "Wire or chain", size: "Size", top: "Top", ends: "Ends", addons: "Add-ons", length: "Length", qty: "Quantity" };

function TermChoices({ value, onPick }: { value: TermKind; onPick: (t: TermKind) => void }) {
  return (
    <div className="pd-choices pd-choices--dense">
      {WIRE_TERMS.map((t) => (
        <Choice key={t} on={value === t} onClick={() => onPick(t)} glyph={<g transform="translate(22 0)"><line x1={-60} y1={0} x2={t === "plain" ? 0 : -40} y2={0} className="pd-rope" /><TermGlyph kind={t} /></g>}>{TERM_LABEL[t]}</Choice>
      ))}
    </div>
  );
}

