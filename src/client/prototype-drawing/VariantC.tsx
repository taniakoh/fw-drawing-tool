// PROTOTYPE (ticket #6). Variant C: freehand first. A template is an optional quick start.
import { MaterialsPanel, SampleLoader } from "./common";
import { FreehandEditor } from "./Freehand";
import { blankSpec, end, withLegs } from "./model";
import type { VariantProps } from "./types";
import { describe, qtyText } from "./model";

export function VariantC({ state, setSpec, setGraph, qty, onQty, focus, onDescribe }: VariantProps) {
  const start = (n: number, chain: boolean) => {
    const s = withLegs(blankSpec(), n);
    if (chain) {
      s.rope = { material: "chain", size: 16, construction: "", finish: "", grade: "G100" };
      s.top = end("none", n > 1 ? "hammerlock" : "none", "16");
      s.bottoms = s.bottoms.map(() => end("none", "clevis-hook", "16"));
    }
    s.headSize = "";
    setSpec(s);
  };
  const header = (
    <div className="pd-quickstart">
      <span className="muted pd-small">Start from</span>
      {[1, 2, 3, 4].map((n) => <button key={n} type="button" onClick={() => start(n, false)}>{n}-leg wire</button>)}
      {[2, 4].map((n) => <button key={`c${n}`} type="button" onClick={() => start(n, true)}>{n}-leg chain</button>)}
      <button type="button" className="link" onClick={() => setGraph({ nodes: [], legs: [] })}>Clear</button>
      <span className="pd-grow" />
      <SampleLoader onLoad={(s) => { setSpec(s); onQty(qtyText(s)); onDescribe(describe(s)); }} />
    </div>
  );
  return (
    <div className="pd-stack">
      <FreehandEditor graph={state.graph} setGraph={setGraph} header={header} focus={focus} />
      <div className="pd-row">
        <label className="pd-inline">Quantity <input type="number" min={1} className="pd-narrow" value={parseInt(qty, 10) || ""} onChange={(e) => onQty(`${e.target.value} ${state.spec.legs > 1 ? "sets" : "lengths"}`)} /></label>
      </div>
      <MaterialsPanel graph={state.graph} qty={qty} />
    </div>
  );
}

