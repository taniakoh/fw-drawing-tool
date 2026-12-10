// The parts reference sheet: open /?parts. Every part drawing at print size, beside the picture it was drawn from
// (docs/source/spreadsheet-images) where there is one. "Hide names" turns it into a quiz: can the workshop name each part?
import { useState, type ReactNode } from "react";
import { FITTING_LABEL, NODE_LABEL, TERM_LABEL, TERM_LEN, type FittingKind, type NodeKind, type TermKind } from "../../shared/sling";
import { ChainBody, CLUTCH_LEN, ClutchGlyph, FittingGlyph, NodeGlyph, TermGlyph } from "./SlingSvg";
import { SHAPE_LABEL, type Shape } from "../../shared/parts";
import "./sling.css";

const img = (name: string) => new URL(`../../../docs/source/spreadsheet-images/${name}.png`, import.meta.url).href;

/**
 * Millimetres of paper per drawing unit on the printed FW with four slings (a quarter of the drawing box): measured
 * from the 4-sling sample (FW-5) at A4, where the 4-leg drawings print at 0.097 to 0.119. One or two slings print
 * larger, so this is about the smallest a part ever prints.
 */
export const PRINT_MM_PER_UNIT = 0.1;

type Part = { name: string; source?: string; box: string; glyph: ReactNode };

const rope = (x1: number, x2: number) => <line x1={x1} y1={0} x2={x2} y2={0} className="pd-rope" />;
const term = (k: TermKind, source?: string): Part => ({
  name: TERM_LABEL[k], source, box: "-84 -20 92 40",
  // a termination is drawn back from the outer end by its own length; the rope runs up to it
  glyph: <>{rope(-80, -TERM_LEN[k])}<TermGlyph kind={k} /></>,
});
const fitting = (k: FittingKind, source?: string, shape?: Shape): Part => ({
  // shown on the end of a thimble eye, as on a sling
  name: shape ? `${SHAPE_LABEL[shape]} ${FITTING_LABEL[k].toLowerCase()}` : FITTING_LABEL[k], source, box: "-62 -20 116 48",
  glyph: <>{rope(-58, -40)}<TermGlyph kind="thimble-eye" /><FittingGlyph kind={k} shape={shape} /></>,
});
const node = (k: NodeKind, source: string): Part => ({
  name: NODE_LABEL[k], source, box: k === "assembly" ? "-44 -40 88 136" : "-30 -44 60 104",
  glyph: <><NodeGlyph node={{ id: "", kind: k, size: "", code: "", x: 0, y: 0 }} />
    {k === "assembly" ? <><line x1={-17} y1={72} x2={-30} y2={94} className="pd-rope" /><line x1={17} y1={72} x2={30} y2={94} className="pd-rope" /></>
      : <line x1={0} y1={36} x2={0} y2={58} className="pd-rope" />}</>,
});

const GROUPS: { title: string; parts: Part[] }[] = [
  {
    title: "Wire rope terminations",
    parts: [
      term("thimble-eye", "thimble-eye"), term("soft-eye", "soft-eye"), term("clipped-eye", "wire-rope-clip"), term("solid-thimble", "solid-thimble"),
      term("closed-socket", "closed-spelter-socket"), term("open-socket", "open-spelter-socket"),
      term("fused-tapered", "fused-and-tapered"), term("seizing"), term("stopper", "stopper"),
    ],
  },
  {
    title: "Fittings",
    parts: [
      // a shackle or hook is drawn by its type's shape (#54); SP and B/N shackles look the same
      fitting("hammerlock", "hammerlock"), fitting("link"), fitting("shackle", "shackle-bow", "bow"), fitting("shackle", "shackle-dee", "dee"),
      fitting("hook", "hook", "eye"), fitting("hook", undefined, "clevis"), fitting("hook", undefined, "swivel"), fitting("hook", undefined, "grab"),
    ],
  },
  { title: "Top fittings", parts: [node("masterlink", "masterlink"), node("assembly", "masterlink-assembly")] },
  {
    title: "Rope and chain",
    parts: [
      { name: "Wire rope", box: "-4 -20 108 40", glyph: rope(0, 100) },
      { name: "Chain", box: "-4 -20 108 40", glyph: <ChainBody x1={0} y1={0} x2={100} y2={0} /> },
      // a chain-only add-on, on the chain just below the top fitting (#56)
      { name: "Shortening clutch", box: "-4 -20 108 40", glyph: <><ClutchGlyph /><ChainBody x1={CLUTCH_LEN} y1={0} x2={100} y2={0} /></> },
    ],
  },
];

const unit = (box: string) => box.split(" ").map(Number) as [number, number, number, number];

export function PartSheet() {
  const [hide, setHide] = useState(false);
  let n = 0;
  return (
    <main className="page part-sheet">
      <div className="part-sheet__head">
        <h1>Part drawings</h1>
        <label className="part-sheet__hide"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Hide names</label>
      </div>
      <p className="muted">Each part at the size it prints with four slings on an A4 FW (the smallest it prints), then three times that size, beside the picture it was drawn from. Print this page to check it on paper.</p>
      {GROUPS.map((g) => (
        <section key={g.title} className="part-sheet__group">
          <h2>{g.title}</h2>
          <div className="part-sheet__grid">
            {g.parts.map((p) => {
              const [, , w, h] = unit(p.box);
              const no = ++n;
              return (
                <figure key={p.name} className="part-sheet__part">
                  <figcaption>{hide ? `Part ${no}` : p.name}</figcaption>
                  <div className="part-sheet__row">
                    <svg className="pd-svg part-sheet__print" viewBox={p.box} style={{ width: `${w * PRINT_MM_PER_UNIT}mm`, height: `${h * PRINT_MM_PER_UNIT}mm` }} role="img" aria-label={hide ? `Part ${no} at print size` : `${p.name} at print size`}>{p.glyph}</svg>
                    <svg className="pd-svg part-sheet__big" viewBox={p.box} style={{ width: `${w * PRINT_MM_PER_UNIT * 3}mm`, height: `${h * PRINT_MM_PER_UNIT * 3}mm` }} aria-hidden="true">{p.glyph}</svg>
                    {p.source && !hide
                      ? <img className="part-sheet__src" src={img(p.source)} alt={`Source picture: ${p.source}`} />
                      : !hide && <span className="part-sheet__nosrc muted">No source picture</span>}
                  </div>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
