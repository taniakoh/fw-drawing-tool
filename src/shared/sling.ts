/**
 * The sling domain: Guided answers (Spec), what is drawn (Graph) and what the workshop needs (materials).
 * Pure functions, no UI. Terms follow CONTEXT.md. Shapes carried over from the prototype (branch prototype/drawing).
 */

export type Material = "wire" | "chain";
export type TermKind =
  | "none" | "thimble-eye" | "soft-eye" | "solid-thimble" | "closed-socket" | "open-socket"
  | "fused-tapered" | "seizing" | "plain" | "stopper";
export type FittingKind = "none" | "hammerlock" | "link" | "eye-hook" | "clevis-hook" | "grab-hook" | "shackle";
export type NodeKind = "masterlink" | "assembly";

export type RopeSpec = { material: Material; size: number; construction: string; finish: string; grade: string };
/** One end of a leg: the termination on the rope, and any fitting through it. */
export type End = { term: TermKind; fitting: FittingKind; fittingSize: string; fittingCode: string };
/** A leg end is either attached to a node (masterlink) or free at a point. */
export type Anchor = { node: string; slot: number } | { x: number; y: number };
export type Leg = { id: string; a: Anchor; b: Anchor; endA: End; endB: End; rope: RopeSpec; length: number };
export type GNode = { id: string; kind: NodeKind; size: string; code: string; x: number; y: number };
export type Graph = { nodes: GNode[]; legs: Leg[] };

/** The answers a Guided drawing collects. Per-leg arrays let legs differ. */
export type Spec = {
  legs: number;
  rope: RopeSpec;
  head: "none" | NodeKind;
  headSize: string;
  headCode: string;
  top: End;
  bottoms: End[];
  lengths: number[];
  qty: string;
  unit: "lengths" | "sets";
};

export type MaterialLine = { item: string; qty: string; note?: string };

export const TERM_LABEL: Record<TermKind, string> = {
  none: "No termination", "thimble-eye": "Thimble eye", "soft-eye": "Soft eye", "solid-thimble": "Solid thimble",
  "closed-socket": "Closed spelter socket", "open-socket": "Open spelter socket", "fused-tapered": "Fused & tapered",
  seizing: "Seizing", plain: "Plain", stopper: "Stopper",
};
export const FITTING_LABEL: Record<FittingKind, string> = {
  none: "Nothing", hammerlock: "Hammerlock", link: "Link", "eye-hook": "Eye hook", "clevis-hook": "Clevis hook",
  "grab-hook": "Clevis grab hook", shackle: "Shackle",
};
/** Wire rope terminations offered in Guided, in the order the paper form lists them. */
export const WIRE_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "plain", "stopper"];
/** Every eye takes one ferrule, drawn or not. */
const EYES: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble"];

/** Where a leg hangs from a node: an assembly splits its legs between its two intermediate links. */
export function attachPoint(node: GNode, slot: number, legCount: number) {
  if (node.kind === "assembly") {
    const left = legCount <= 2 ? slot === 0 : slot < legCount / 2;
    return { x: node.x + (left ? -17 : 17), y: node.y + 72 };
  }
  return { x: node.x, y: node.y + 36 };
}

/** The drawing position of a leg end. */
export function anchorPoint(g: Graph, a: Anchor) {
  if ("node" in a) {
    const node = g.nodes.find((n) => n.id === a.node);
    if (!node) return { x: 0, y: 0 };
    const count = g.legs.filter((l) => ("node" in l.a && l.a.node === node.id) || ("node" in l.b && l.b.node === node.id)).length;
    return attachPoint(node, a.slot, count);
  }
  return a;
}

/** Lay a Guided spec out as a drawing. Not to scale: lengths are labels. */
export function layout(s: Spec): Graph {
  const legs: Leg[] = [];
  if (s.legs === 1 && s.head === "none") {
    legs.push({ id: "l1", a: { x: 70, y: 150 }, b: { x: 530, y: 150 }, endA: s.top, endB: s.bottoms[0]!, rope: s.rope, length: s.lengths[0] ?? 0 });
  }
  return { nodes: [], legs };
}

const ropeName = (r: RopeSpec) => `Wire rope ${r.size}mm ${r.construction} ${r.finish}`.trim();
const metres = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} m`;

/** Materials for one sling, multiplied by its quantity. Ferrules and thimbles are added for every eye. */
export function materials(g: Graph, qtyText: string): MaterialLine[] {
  const qty = Math.max(1, parseInt(qtyText, 10) || 1);
  const lines: MaterialLine[] = [];
  const count = new Map<string, number>();
  const add = (k: string) => count.set(k, (count.get(k) ?? 0) + 1);

  const byRope = new Map<string, number[]>();
  for (const l of g.legs) byRope.set(ropeName(l.rope), [...(byRope.get(ropeName(l.rope)) ?? []), l.length]);
  for (const [name, lens] of byRope) {
    const groups = new Map<number, number>();
    lens.forEach((m) => groups.set(m, (groups.get(m) ?? 0) + 1));
    const desc = [...groups].map(([m, c]) => `${c} × ${metres(m)}`).join(" + ");
    const total = lens.reduce((a, b) => a + b, 0) * qty;
    lines.push({ item: name, qty: `${metres(total)} finished`, note: `${desc}${qty > 1 ? `, × ${qty}` : ""}` });
  }
  for (const l of g.legs) {
    const d = l.rope.size;
    for (const e of [l.endA, l.endB]) {
      if (e.term === "thimble-eye") add(`Thimble ${d}mm (JIS)`);
      else if (e.term === "solid-thimble") add(`Solid thimble for ${d}mm rope`);
      else if (e.term === "closed-socket" || e.term === "open-socket") add(`${TERM_LABEL[e.term]} for ${d}mm rope`);
      else if (e.term === "stopper") add(`Stopper ${d}mm`);
      if (EYES.includes(e.term)) add(`Ferrule ${d}mm aluminium`);
    }
  }
  for (const [k, c] of count) lines.push({ item: k, qty: String(c * qty) });
  return lines;
}

/** A sling's drawing as saved in the FW: how it was made, what is drawn, and whether it is finished. */
export type SlingDrawing = { source: "guided"; spec: Spec; graph: Graph; finished: boolean };

export const end = (term: TermKind, fitting: FittingKind = "none", fittingSize = "", fittingCode = ""): End =>
  ({ term, fitting, fittingSize, fittingCode });
const wire = (size: number, construction: string, finish = "galv"): RopeSpec => ({ material: "wire", size, construction, finish, grade: "" });

/** The real sample FWs (docs/source/sample-worksheets.md) as Guided answers: test fixtures and "Try a sample". */
export const SAMPLE_SPECS = {
  singmar: { legs: 1, rope: wire(20, "6x24 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [4], qty: "2", unit: "lengths" },
  sms: { legs: 1, rope: wire(10, "6x37 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("plain")], lengths: [6], qty: "1", unit: "lengths" },
} satisfies Record<string, Spec>;

/** Starting part lists, from C&C's requirements spreadsheet. (Editable part lists arrive with the Part lists ticket.) */
export const START_LISTS = {
  wireSizes: [6, 8, 9, 10, 12, 14, 16, 18, 19, 20, 22, 24, 26, 28, 32, 36, 38, 40],
  constructions: ["6x24 FC", "6x36 IWRC", "6x37 FC", "6x19 FC"],
  finishes: ["galv", "ungalv", "stainless"],
};

/** A fresh Guided spec: one wire rope leg with thimble eyes, nothing else decided. */
export function newSpec(): Spec {
  return {
    legs: 1, rope: wire(20, "6x24 FC"), head: "none", headSize: "", headCode: "",
    top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [0], qty: "", unit: "lengths",
  };
}

/** "2 lengths", "1 length", "4 sets", "1 set". */
export const qtyText = (qty: string, unit: Spec["unit"]) => (qty.trim() ? `${qty.trim()} ${qty.trim() === "1" ? unit.replace(/s$/, "") : unit}` : "");

/** A box around everything drawn, for cropping a drawing without measuring the page (e.g. in print). Padding leaves room for labels. */
export function graphBounds(g: Graph, padX = 60, padY = 50): string | null {
  const pts = [
    ...g.nodes.flatMap((n) => [{ x: n.x, y: n.y - 40 }, { x: n.x, y: n.y + (n.kind === "assembly" ? 80 : 40) }]),
    ...g.legs.flatMap((l) => [anchorPoint(g, l.a), anchorPoint(g, l.b)]),
  ];
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs) - padX, y0 = Math.min(...ys) - padY;
  return `${x0} ${y0} ${Math.max(...xs) + padX - x0} ${Math.max(...ys) + padY - y0}`;
}

/** The sling's description line, worded like the paper FW: "20mm (6x24 FC) galv, thimble eye both ends, 4 mtr". */
export function describe(s: Spec): string {
  const term = (t: TermKind) => (t === "none" ? "no termination" : TERM_LABEL[t].toLowerCase());
  const top = s.top.term, bottom = s.bottoms[0]?.term ?? "none";
  const ends = top === bottom ? `${term(top)} both ends` : `${term(top)} one end, ${term(bottom)} other end`;
  const lens = [...new Set(s.lengths.filter(Boolean))].map((m) => `${m}`).join(" / ");
  const rope = `${s.rope.size}mm${s.rope.construction ? ` (${s.rope.construction})` : ""} ${s.rope.finish}`.trim();
  return [`${s.legs > 1 ? `${s.legs}-leg ` : ""}${rope}`, ends, lens && `${lens} mtr`].filter(Boolean).join(", ");
}

/** What the sling tag stamps: size and construction, legs, lengths, quantity. */
export function tagStamps(s: Spec, quantity: string): string[] {
  const out = [`${s.rope.size}mm ${s.rope.construction}`.trim(), `${s.legs} leg${s.legs > 1 ? "s" : ""}`];
  const lens = [...new Set(s.lengths.filter(Boolean))];
  if (lens.length) out.push(lens.map((m) => `${m} m`).join(" / "));
  if (quantity.trim()) out.push(`Qty ${quantity.trim()}`);
  return out;
}
