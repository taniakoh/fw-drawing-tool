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

export function DrawingPrototype({ qty, onQty }: { qty: string; onQty: (q: string) => void }) {
  const [variant] = useVariant();
  const [state, setState] = useState<ProtoState>(() => { const spec = blankSpec(); return { spec, graph: toGraph(spec), source: null }; });
  const setSpec = (spec: Spec) => setState({ spec, graph: toGraph(spec), source: "guided" });
  const setGraph = (graph: Graph) => setState((s) => ({ ...s, graph, source: "freehand" }));
  const props = { state, setSpec, setGraph, qty, onQty };
  return (
    <div className="pd" data-variant={variant}>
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
