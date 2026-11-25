// PROTOTYPE (ticket #6): three ways to draw a sling inside the FW editor, switchable via ?variant=A|B|C.
// Nothing here is saved: drawings live in memory until the page reloads.
import { useEffect, useState } from "react";
import "./prototype.css";
import { blankSpec, toGraph, type Graph, type Spec } from "./model";
import type { ProtoState } from "./types";
import { VariantA } from "./VariantA";
import { VariantB } from "./VariantB";
import { VariantC } from "./VariantC";

export const VARIANTS = [
  { key: "A", name: "Choose first, then questions" },
  { key: "B", name: "One form beside the drawing" },
  { key: "C", name: "Freehand first" },
] as const;

const read = () => {
  const v = new URLSearchParams(location.search).get("variant")?.toUpperCase();
  return VARIANTS.some((x) => x.key === v) ? v! : "A";
};

export function useVariant(): [string, (v: string) => void] {
  const [v, setV] = useState(read);
  useEffect(() => {
    const on = () => setV(read());
    window.addEventListener("pd-variant", on);
    window.addEventListener("popstate", on);
    return () => { window.removeEventListener("pd-variant", on); window.removeEventListener("popstate", on); };
  }, []);
  const set = (next: string) => {
    const u = new URL(location.href);
    u.searchParams.set("variant", next);
    history.replaceState(null, "", u);
    window.dispatchEvent(new Event("pd-variant"));
  };
  return [v, set];
}

/** The sling's ID tag: what has been decided so far, stamped in as each answer lands. */
function TagHead({ label, state, qty, focus, onFocus }: { label: string; state: ProtoState; qty: string; focus: boolean; onFocus: () => void }) {
  const legs = state.graph.legs;
  const first = legs[0];
  const stamps: string[] = [];
  if (state.source && first) {
    const r = first.rope;
    stamps.push(r.material === "chain" ? `${r.size}mm ${r.grade}` : `${r.size}mm ${r.construction}`.trim());
    stamps.push(`${legs.length} leg${legs.length > 1 ? "s" : ""}`);
    const lens = [...new Set(legs.map((l) => l.length).filter(Boolean))];
    if (lens.length) stamps.push(lens.map((m) => `${m} m`).join(" / "));
  }
  if (qty.trim()) stamps.push(`Qty ${qty.replace(/^1 (set|length)s$/, "1 $1")}`);
  const item = state.source && first ? first.rope.material : null;
  return (
    <div className="pd-tag no-print">
      <span className="pd-tag__label">{label}</span>
      {item && <span className={`pd-tag__item pd-tag__item--${item}`}>{item === "chain" ? "Chain" : "Wire"}</span>}
      <span className="pd-tag__specs">
        {stamps.length === 0 ? <span className="pd-tag__empty">Not drawn yet</span> : stamps.map((s) => <span key={s} className="pd-tag__stamp">{s}</span>)}
      </span>
      <button type="button" className="pd-tag__focus" onClick={onFocus} aria-pressed={focus}>
        {focus
          ? <><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" /></svg>Done</>
          : <><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" /></svg>Full screen</>}
      </button>
    </div>
  );
}

export function DrawingPrototype({ label, qty, onQty, onDescribe }: { label: string; qty: string; onQty: (q: string) => void; onDescribe: (text: string) => void }) {
  const [variant] = useVariant();
  const [state, setState] = useState<ProtoState>(() => { const spec = blankSpec(); return { spec, graph: toGraph(spec), source: null }; });
  const setSpec = (spec: Spec) => setState({ spec, graph: toGraph(spec), source: "guided" });
  const setGraph = (graph: Graph) => setState((s) => ({ ...s, graph, source: "freehand" }));
  const [focus, setFocus] = useState(false);
  // Esc leaves full screen, unless it is cancelling a part that is being placed.
  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector(".pd-svg--edit.is-placing")) return;
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) return;
      setFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);
  const props = { state, setSpec, setGraph, qty, onQty, focus, onDescribe };
  return (
    <div className={`pd${focus ? " is-focus" : ""}`} data-variant={variant} role={focus ? "dialog" : undefined} aria-modal={focus || undefined} aria-label={focus ? `${label} drawing` : undefined}>
      <TagHead label={label} state={state} qty={qty} focus={focus} onFocus={() => setFocus(!focus)} />
      {variant === "A" && <VariantA key="A" {...props} />}
      {variant === "B" && <VariantB key="B" {...props} />}
      {variant === "C" && <VariantC key="C" {...props} />}
    </div>
  );
}

export function PrototypeSwitcher() {
  const [v, set] = useVariant();
  const i = VARIANTS.findIndex((x) => x.key === v);
  const go = (d: number) => set(VARIANTS[(i + d + VARIANTS.length) % VARIANTS.length]!.key);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <div className="pd-switcher no-print" role="toolbar" aria-label="Prototype variant">
      <button type="button" onClick={() => go(-1)} aria-label="Previous variant">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 L5 8 L10 13" /></svg>
      </button>
      <span><strong>{v}</strong> {VARIANTS[i]?.name}</span>
      <button type="button" onClick={() => go(1)} aria-label="Next variant">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3 L11 8 L6 13" /></svg>
      </button>
    </div>
  );
}
