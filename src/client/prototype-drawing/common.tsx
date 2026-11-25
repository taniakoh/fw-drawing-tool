// PROTOTYPE (ticket #6). Small pieces shared by the variants: materials panel, sample loader, end editor.
import type { ReactNode } from "react";
import {
  CHAIN_SIZES, CONSTRUCTIONS, FITTING_LABEL, materials, SAMPLES, TERM_LABEL, WIRE_SIZES, WIRE_TERMS,
  type End, type FittingKind, type Graph, type RopeSpec, type Spec,
} from "./model";

export function MaterialsPanel({ graph, qty, unit }: { graph: Graph; qty: string; unit?: string }) {
  const { lines, advice } = materials(graph, qty);
  return (
    <section className="pd-materials" aria-label="Materials">
      <header className="pd-materials__head">
        <h4>Materials</h4>
        <span className="muted">{qty.trim() ? `for ${qty.replace(/^1 (set|length)s$/, "1 $1")}` : "for 1 (no quantity yet)"}</span>
      </header>
      {lines.length === 0 ? <p className="muted pd-small">Nothing drawn yet.</p> : (
        <table className="pd-mtable">
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}><td>{l.item}{l.note && <div className="muted pd-small">{l.note}</div>}</td><td className="pd-num">{l.qty}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {advice.length > 0 && (
        <ul className="pd-advice">
          {advice.map((a, i) => (
            <li key={i} className={`pd-advice__${a.level}`}>
              <svg viewBox="0 0 20 20" className="pd-advice__icon" aria-hidden="true">
                {a.level === "warn" ? <><path d="M10 2.5 L18.5 17 H1.5 Z" /><path d="M10 8v4M10 14.5v.5" /></> : a.level === "suggest" ? <><circle cx="10" cy="10" r="8" /><path d="M10 9v5M10 6v.5" /></> : <><circle cx="10" cy="10" r="8" /><path d="M10 9v5M10 6v.5" /></>}
              </svg>
              <span className="pd-advice__tag">{a.level === "warn" ? "Check" : a.level === "suggest" ? "Suggestion" : "Note"}</span>
              <span>{a.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SampleLoader({ onLoad }: { onLoad: (s: Spec) => void }) {
  return (
    <label className="pd-sample">
      <span className="muted pd-small">Try a sample FW</span>
      <select value="" onChange={(e) => { const s = SAMPLES.find((x) => x.name === e.target.value); if (s) onLoad(structuredClone(s.spec)); }}>
        <option value="">Choose…</option>
        {SAMPLES.map((s) => <option key={s.name}>{s.name}</option>)}
      </select>
    </label>
  );
}

export function RopeFields({ rope, onChange }: { rope: RopeSpec; onChange: (r: RopeSpec) => void }) {
  const chain = rope.material === "chain";
  return (
    <div className="pd-fields">
      <label>Item
        <select value={rope.material} onChange={(e) => onChange({ ...rope, material: e.target.value as RopeSpec["material"], size: e.target.value === "chain" ? 16 : 20, grade: e.target.value === "chain" ? "G100" : "", construction: rope.construction || "6x24 FC", finish: rope.finish || "galv" })}>
          <option value="wire">Wire rope</option><option value="chain">Chain</option>
        </select>
      </label>
      <label>Size
        <select value={rope.size} onChange={(e) => onChange({ ...rope, size: Number(e.target.value) })}>
          {(chain ? CHAIN_SIZES : WIRE_SIZES).map((s) => <option key={s} value={s}>{s}mm</option>)}
        </select>
      </label>
      {chain ? (
        <label>Grade
          <select value={rope.grade} onChange={(e) => onChange({ ...rope, grade: e.target.value })}>
            {["G80", "G100", "Alloy"].map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
      ) : (
        <>
          <label>Construction
            <input list="pd-constructions" value={rope.construction} onChange={(e) => onChange({ ...rope, construction: e.target.value })} />
            <datalist id="pd-constructions">{CONSTRUCTIONS.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <label>Finish
            <select value={rope.finish} onChange={(e) => onChange({ ...rope, finish: e.target.value })}>
              <option value="galv">Galvanised</option><option value="ungalv">Ungalvanised</option><option value="stainless">Stainless</option>
            </select>
          </label>
        </>
      )}
    </div>
  );
}

export const FITTINGS: FittingKind[] = ["none", "hammerlock", "link", "eye-hook", "clevis-hook", "grab-hook", "shackle"];

export function EndFields({ e, chain, onChange, label }: { e: End; chain: boolean; onChange: (e: End) => void; label?: ReactNode }) {
  return (
    <div className="pd-fields pd-fields--end">
      {label && <div className="pd-fields__label">{label}</div>}
      {!chain && (
        <label>Termination
          <select value={e.term} onChange={(x) => onChange({ ...e, term: x.target.value as End["term"] })}>
            {WIRE_TERMS.map((t) => <option key={t} value={t}>{TERM_LABEL[t]}</option>)}
          </select>
        </label>
      )}
      <label>{chain ? "Fitting" : "Add-on"}
        <select value={e.fitting} onChange={(x) => onChange({ ...e, fitting: x.target.value as FittingKind })}>
          {FITTINGS.map((f) => <option key={f} value={f}>{FITTING_LABEL[f]}</option>)}
        </select>
      </label>
      {e.fitting !== "none" && (
        <>
          <label>Size<input value={e.fittingSize} onChange={(x) => onChange({ ...e, fittingSize: x.target.value })} placeholder={chain ? "16" : "4.75T"} /></label>
          <label>Type code<input value={e.fittingCode} onChange={(x) => onChange({ ...e, fittingCode: x.target.value })} placeholder="e.g. Bk" /></label>
        </>
      )}
    </div>
  );
}
