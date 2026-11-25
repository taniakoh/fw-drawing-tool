// PROTOTYPE (ticket #6). Variant B: no upfront choice. One compact form beside the drawing;
// click a leg in the drawing to jump to its row. Freehand is an escape hatch, not a starting point.
import { useState } from "react";
import { MaterialsPanel, RopeFields, SampleLoader } from "./common";
import { FreehandEditor } from "./Freehand";
import { FITTING_LABEL, MASTERLINK_SIZES, suggestedHead, TERM_LABEL, withLegs, WIRE_TERMS, type End, type FittingKind, type TermKind } from "./model";
import { SlingSvg, type Target } from "./SlingSvg";
import type { VariantProps } from "./types";
import { FITTINGS } from "./common";

export function VariantB({ state, setSpec, setGraph, qty, onQty }: VariantProps) {
  const { spec, graph, source } = state;
  const [free, setFree] = useState(source === "freehand");
  const [row, setRow] = useState<number | null>(null);
  const chain = spec.rope.material === "chain";
  const setBottom = (i: number, f: (e: End) => End) => setSpec({ ...spec, bottoms: spec.bottoms.map((b, j) => (j === i ? f(b) : b)) });
  const allBottoms = (f: (e: End) => End) => setSpec({ ...spec, bottoms: spec.bottoms.map(f) });
  const hint = suggestedHead(spec);

  if (free) {
    return (
      <div className="pd-stack">
        <FreehandEditor graph={graph} setGraph={setGraph}
          header={<div className="pd-row between"><strong>Freehand</strong><button type="button" className="link" onClick={() => { setSpec(spec); setFree(false); }}>Back to the form (drops freehand changes)</button></div>} />
        <MaterialsPanel graph={graph} qty={qty} />
      </div>
    );
  }

  const legIndex = (t: Target) => graph.legs.findIndex((l) => l.id === t.id);
  const selected: Target | null = row !== null && graph.legs[row] ? { type: "leg", id: graph.legs[row]!.id } : null;

  return (
    <div className="pd-sheet">
      <form className="pd-sheet__form" onSubmit={(e) => e.preventDefault()}>
        <div className="pd-row between">
          <div className="pd-seg" role="group" aria-label="Legs">
            {[1, 2, 3, 4].map((n) => (
              <button key={n} type="button" aria-pressed={spec.legs === n} className={spec.legs === n ? "is-on" : ""} onClick={() => setSpec(withLegs(spec, n))}>{n} leg{n > 1 ? "s" : ""}</button>
            ))}
          </div>
          <SampleLoader onLoad={(s) => { setSpec(s); onQty(`${s.qty} ${s.unit}`); }} />
        </div>

        <RopeFields rope={spec.rope} onChange={(r) => setSpec({
          ...spec, rope: r,
          top: r.material === "chain" ? { term: "none", fitting: spec.legs > 1 ? "hammerlock" : "none", fittingSize: String(r.size), fittingCode: "" } : { ...spec.top, term: spec.top.term === "none" ? "thimble-eye" : spec.top.term },
          bottoms: spec.bottoms.map((b) => (r.material === "chain" ? { term: "none", fitting: b.fitting === "none" ? "clevis-hook" : b.fitting, fittingSize: String(r.size), fittingCode: b.fittingCode } : { ...b, term: b.term === "none" ? "thimble-eye" : b.term })),
        })} />

        {spec.legs > 1 && (
          <fieldset className="pd-fs">
            <legend>Top</legend>
            <div className="pd-fields">
              <label>Part
                <select value={spec.head} onChange={(e) => setSpec({ ...spec, head: e.target.value as typeof spec.head })}>
                  <option value="masterlink">Masterlink</option><option value="assembly">Masterlink assembly</option>
                </select>
              </label>
              <label>Size
                <input list="pd-ml-b" value={spec.headSize} placeholder={hint} onChange={(e) => setSpec({ ...spec, headSize: e.target.value })} />
                <datalist id="pd-ml-b">{MASTERLINK_SIZES.map((s) => <option key={s} value={s} />)}</datalist>
              </label>
              <label>Type code<input value={spec.headCode} onChange={(e) => setSpec({ ...spec, headCode: e.target.value })} /></label>
              {chain ? (
                <label>Joined with
                  <select value={spec.top.fitting} onChange={(e) => setSpec({ ...spec, top: { ...spec.top, fitting: e.target.value as FittingKind } })}>
                    {(["hammerlock", "link", "none"] as const).map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
                  </select>
                </label>
              ) : (
                <label>Top end
                  <select value={spec.top.term} onChange={(e) => setSpec({ ...spec, top: { ...spec.top, term: e.target.value as TermKind } })}>
                    {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
                  </select>
                </label>
              )}
            </div>
            {hint && spec.head !== "none" && spec.headSize !== hint && (
              <p className="pd-suggest">Suggested {hint} (placeholder table). <button type="button" className="link" onClick={() => setSpec({ ...spec, headSize: hint })}>Use it</button>
                {spec.legs > 2 && spec.head === "masterlink" && <> · 3 or 4 legs usually take an assembly. <button type="button" className="link" onClick={() => setSpec({ ...spec, head: "assembly" })}>Switch</button></>}
              </p>
            )}
          </fieldset>
        )}

        <fieldset className="pd-fs">
          <legend>{spec.legs > 1 ? "Legs" : "Leg"}</legend>
          <table className="pd-legtable">
            <thead>
              <tr>
                <th>{spec.legs > 1 ? "Leg" : ""}</th>
                <th>Length (m)</th>
                {spec.legs === 1 && !chain && <th>First end</th>}
                {!chain && <th>{spec.legs > 1 ? "Bottom end" : "Other end"}</th>}
                <th>{chain ? "Bottom fitting" : "Add-on"}</th>
                <th>Size</th>
                <th>Code</th>
              </tr>
            </thead>
            <tbody>
              {spec.bottoms.map((b, i) => (
                <tr key={i} className={row === i ? "is-sel" : ""} onFocus={() => setRow(i)}>
                  <td>{spec.legs > 1 ? i + 1 : ""}</td>
                  <td><input type="number" min={0} step={0.5} value={spec.lengths[i] || ""} aria-label={`Leg ${i + 1} length`}
                    onChange={(e) => setSpec({ ...spec, lengths: spec.lengths.map((x, j) => (j === i ? Number(e.target.value) : x)) })} /></td>
                  {spec.legs === 1 && !chain && (
                    <td><select value={spec.top.term} onChange={(e) => setSpec({ ...spec, top: { ...spec.top, term: e.target.value as TermKind } })}>
                      {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
                    </select></td>
                  )}
                  {!chain && (
                    <td><select value={b.term} onChange={(e) => setBottom(i, (x) => ({ ...x, term: e.target.value as TermKind }))}>
                      {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
                    </select></td>
                  )}
                  <td><select value={b.fitting} onChange={(e) => setBottom(i, (x) => ({ ...x, fitting: e.target.value as FittingKind, fittingSize: x.fittingSize || (chain ? String(spec.rope.size) : "") }))}>
                    {FITTINGS.map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
                  </select></td>
                  <td><input className="pd-narrow" value={b.fittingSize} disabled={b.fitting === "none"} onChange={(e) => setBottom(i, (x) => ({ ...x, fittingSize: e.target.value }))} /></td>
                  <td><input className="pd-narrow" value={b.fittingCode} disabled={b.fitting === "none"} onChange={(e) => setBottom(i, (x) => ({ ...x, fittingCode: e.target.value }))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {spec.legs > 1 && (
            <div className="pd-row pd-small">
              <button type="button" className="link" onClick={() => setSpec({ ...spec, lengths: spec.lengths.map(() => spec.lengths[0] ?? 0) })}>Copy leg 1 length to all</button>
              <button type="button" className="link" onClick={() => allBottoms(() => ({ ...spec.bottoms[0]! }))}>Copy leg 1 ends to all</button>
            </div>
          )}
        </fieldset>

        <div className="pd-row">
          <label className="pd-inline">Quantity <input type="number" min={1} className="pd-narrow" value={parseInt(qty, 10) || ""} onChange={(e) => onQty(`${e.target.value} ${spec.unit}`)} /> {spec.unit}</label>
          <span className="pd-grow" />
          <button type="button" className="link" onClick={() => setFree(true)}>Draw it freehand instead</button>
        </div>
      </form>

      <div className="pd-sheet__right">
        <SlingSvg graph={graph} selected={selected} onItemDown={(_, t) => { const i = legIndex(t); if (i >= 0) setRow(i); }} />
        <p className="muted pd-small">Click a leg to edit its row.</p>
        <MaterialsPanel graph={graph} qty={qty} />
      </div>
    </div>
  );
}
