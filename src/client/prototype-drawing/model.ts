// PROTOTYPE (ticket #6). Throwaway: in-memory sling drawing model, materials and rules.
// Guided answers become a drawing graph; freehand edits the graph directly.

export type Material = "wire" | "chain";
export type TermKind =
  | "none" | "thimble-eye" | "soft-eye" | "solid-thimble" | "closed-socket" | "open-socket"
  | "fused-tapered" | "seizing" | "plain" | "stopper";
export type FittingKind = "none" | "hammerlock" | "link" | "eye-hook" | "clevis-hook" | "grab-hook" | "shackle";
export type NodeKind = "masterlink" | "assembly";

export const TERM_LABEL: Record<TermKind, string> = {
  none: "No termination", "thimble-eye": "Thimble eye", "soft-eye": "Soft eye", "solid-thimble": "Solid thimble",
  "closed-socket": "Closed spelter socket", "open-socket": "Open spelter socket", "fused-tapered": "Fused & tapered",
  seizing: "Seizing", plain: "Plain", stopper: "Stopper",
};
export const WIRE_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble", "closed-socket", "open-socket", "fused-tapered", "seizing", "plain", "stopper"];
export const FITTING_LABEL: Record<FittingKind, string> = {
  none: "Nothing", hammerlock: "Hammerlock", link: "Link", "eye-hook": "Eye hook", "clevis-hook": "Clevis hook",
  "grab-hook": "Clevis grab hook", shackle: "Shackle",
};
export const NODE_LABEL: Record<NodeKind, string> = { masterlink: "Masterlink", assembly: "Masterlink assembly" };

export const WIRE_SIZES = [6, 8, 9, 10, 12, 14, 16, 18, 19, 20, 22, 24, 26, 28, 32, 36, 38, 40];
export const CHAIN_SIZES = [6, 7, 8, 10, 13, 16, 18, 20, 22, 26, 32];
export const CONSTRUCTIONS = ["6x24 FC", "6x36 IWRC", "6x37 FC", "6x19 FC"];
export const MASTERLINK_SIZES = ["16B7", "20B7", "22B7", "25B7", "28B7", "32B7", "38B7", "45"];

export type RopeSpec = { material: Material; size: number; construction: string; finish: string; grade: string };
export type End = { term: TermKind; fitting: FittingKind; fittingSize: string; fittingCode: string };
export type Anchor = { node: string; slot: number } | { x: number; y: number };
export type Leg = { id: string; a: Anchor; b: Anchor; endA: End; endB: End; rope: RopeSpec; length: number };
export type GNode = { id: string; kind: NodeKind; size: string; code: string; x: number; y: number };
export type Graph = { nodes: GNode[]; legs: Leg[] };

// The answers a guided flow collects. Per-leg arrays let each leg differ (Altech's LHS grab hooks).
export type Spec = {
  legs: number;
  rope: RopeSpec;
  head: "none" | NodeKind;
  headSize: string;
  headCode: string;
  top: End;         // top end of every leg (wire termination, or chain joining fitting)
  bottoms: End[];   // per leg
  lengths: number[]; // per leg, metres
  qty: string;
  unit: "lengths" | "sets";
};

export const end = (term: TermKind, fitting: FittingKind = "none", fittingSize = "", fittingCode = ""): End =>
  ({ term, fitting, fittingSize, fittingCode });

export function blankSpec(): Spec {
  return {
    legs: 1,
    rope: { material: "wire", size: 20, construction: "6x24 FC", finish: "galv", grade: "G100" },
    head: "none", headSize: "", headCode: "",
    top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [0], qty: "", unit: "lengths",
  };
}

/** Resize per-leg arrays when the leg count changes, copying the first leg's answers. */
export function withLegs(s: Spec, n: number): Spec {
  const fill = <T,>(arr: T[], d: T) => Array.from({ length: n }, (_, i) => arr[i] ?? arr[0] ?? d);
  const head = n > 1 && s.head === "none" ? (n > 2 ? "assembly" : "masterlink") : n === 1 ? "none" : s.head;
  return { ...s, legs: n, head, bottoms: fill(s.bottoms, end("thimble-eye")), lengths: fill(s.lengths, 0), unit: n > 1 ? "sets" : "lengths" };
}

export function suggestedHead(s: Spec): string {
  const d = s.rope.size;
  if (s.legs <= 1) return "";
  const idx = d <= 10 ? 0 : d <= 13 ? 1 : d <= 16 ? 3 : d <= 20 ? 4 : d <= 24 ? 5 : 6;
  return MASTERLINK_SIZES[Math.min(idx + (s.legs > 2 ? 1 : 0), MASTERLINK_SIZES.length - 1)]!;
}

let seq = 0;
export const uid = (p: string) => `${p}${++seq}`;

/** Lay out a guided spec as a drawing graph. Not to scale: lengths are labels. */
export function toGraph(s: Spec): Graph {
  const n = s.legs;
  const legs: Leg[] = [];
  const nodes: GNode[] = [];
  if (s.head === "none" && n === 1) {
    legs.push({ id: uid("l"), a: { x: 70, y: 150 }, b: { x: 530, y: 150 }, endA: s.top, endB: s.bottoms[0]!, rope: s.rope, length: s.lengths[0] ?? 0 });
    return { nodes, legs };
  }
  const head: GNode = { id: uid("n"), kind: s.head === "none" ? "masterlink" : s.head, size: s.headSize, code: s.headCode, x: 300, y: 70 };
  nodes.push(head);
  const spread = n >= 4 ? 130 : n === 3 ? 160 : 190;
  for (let i = 0; i < n; i++) {
    const len = s.lengths[i] ?? 0;
    const x = 300 + (i - (n - 1) / 2) * spread;
    const y = Math.max(300, Math.min(440, 200 + len * 22));
    legs.push({ id: uid("l"), a: { node: head.id, slot: i }, b: { x, y }, endA: s.top, endB: s.bottoms[i]!, rope: s.rope, length: len });
  }
  return { nodes, legs };
}

// ---- geometry shared by the renderer and the freehand editor ----

export function attachPoint(node: GNode, slot: number, legCount: number) {
  if (node.kind === "assembly") {
    const left = legCount <= 2 ? slot === 0 : slot < legCount / 2;
    return { x: node.x + (left ? -17 : 17), y: node.y + 72 };
  }
  return { x: node.x, y: node.y + 36 };
}

export function anchorPoint(g: Graph, a: Anchor) {
  if ("node" in a) {
    const node = g.nodes.find((n) => n.id === a.node);
    if (!node) return { x: 0, y: 0 };
    const count = g.legs.filter((l) => ("node" in l.a && l.a.node === node.id) || ("node" in l.b && l.b.node === node.id)).length;
    return attachPoint(node, a.slot, count);
  }
  return a;
}

// ---- materials and rules ----

export type MaterialLine = { item: string; qty: string; note?: string };
export type Advice = { level: "warn" | "suggest" | "info"; text: string };

const EYE_TERMS: TermKind[] = ["thimble-eye", "soft-eye", "solid-thimble"];
const ropeName = (r: RopeSpec) => r.material === "wire"
  ? `Wire rope ${r.size}mm ${r.construction} ${r.finish}`.trim()
  : `Chain ${r.size}mm ${r.grade}`.trim();
const fmtM = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} m`;

export function materials(g: Graph, qtyText: string): { lines: MaterialLine[]; advice: Advice[] } {
  const qty = Math.max(1, parseInt(qtyText, 10) || 1);
  const lines: MaterialLine[] = [];
  const advice: Advice[] = [];
  const count = new Map<string, number>();
  const add = (k: string, n = 1) => count.set(k, (count.get(k) ?? 0) + n);

  const byRope = new Map<string, number[]>();
  for (const l of g.legs) byRope.set(ropeName(l.rope), [...(byRope.get(ropeName(l.rope)) ?? []), l.length]);
  for (const [name, lens] of byRope) {
    const groups = new Map<number, number>();
    lens.forEach((m) => groups.set(m, (groups.get(m) ?? 0) + 1));
    const desc = [...groups].map(([m, c]) => `${c} × ${fmtM(m)}`).join(" + ");
    const total = lens.reduce((a, b) => a + b, 0) * qty;
    lines.push({ item: name, qty: `${fmtM(total)} finished`, note: `${desc}${qty > 1 ? `, × ${qty}` : ""}` });
  }

  let eyes = 0;
  g.legs.forEach((l, i) => {
    for (const e of [l.endA, l.endB]) {
      const d = l.rope.size;
      if (l.rope.material === "wire" && e.term !== "none" && e.term !== "plain") {
        if (e.term === "thimble-eye") add(`Thimble ${d}mm (JIS)`);
        else if (e.term === "solid-thimble") add(`Solid thimble for ${d}mm rope`);
        else if (e.term === "closed-socket" || e.term === "open-socket") add(`${TERM_LABEL[e.term]} for ${d}mm rope`);
        else if (e.term === "stopper") add(`Stopper ${d}mm`);
        if (EYE_TERMS.includes(e.term)) { add(`Ferrule ${d}mm aluminium`); eyes++; }
      }
      if (e.fitting !== "none") {
        add(`${FITTING_LABEL[e.fitting]} ${e.fittingSize || "(size?)"}${e.fittingSize && /^\d+(\.\d+)?$/.test(e.fittingSize) ? "mm" : ""}${e.fittingCode ? ` ${e.fittingCode}` : ""}`);
        if (l.rope.material === "chain" && e.fitting !== "shackle" && e.fittingSize && parseFloat(e.fittingSize) !== d)
          advice.push({ level: "warn", text: `Leg ${i + 1}: ${FITTING_LABEL[e.fitting].toLowerCase()} is ${e.fittingSize}mm but the chain is ${d}mm. Chain fittings should match the chain.` });
        if (!e.fittingSize) advice.push({ level: "warn", text: `Leg ${i + 1}: choose a size for the ${FITTING_LABEL[e.fitting].toLowerCase()}.` });
      }
    }
    if (!l.length) advice.push({ level: "warn", text: `Leg ${i + 1} has no length.` });
    if (l.rope.material === "chain" && "node" in l.a && l.endA.fitting === "none")
      advice.push({ level: "suggest", text: `Leg ${i + 1}: join the chain to the masterlink with a ${l.rope.size}mm hammerlock.` });
  });
  for (const n of g.nodes) {
    add(`${NODE_LABEL[n.kind]} ${n.size ? `${n.size}${/^\d+$/.test(n.size) ? "mm" : ""}` : "(size?)"}${n.code ? ` ${n.code}` : ""}`);
    const legsOn = g.legs.filter((l) => ("node" in l.a && l.a.node === n.id) || ("node" in l.b && l.b.node === n.id)).length;
    // Rule #7: a single masterlink on 3-4 legs is allowed without comment (Ho Lee).
    void legsOn;
    if (!n.size) advice.push({ level: "warn", text: `Choose a size for the ${NODE_LABEL[n.kind].toLowerCase()}.` });
  }
  const loose = g.legs.filter((l) => !("node" in l.a) && !("node" in l.b)).length;
  if (loose > 1 && g.nodes.length === 0) advice.push({ level: "suggest", text: "These legs aren't joined at the top. Add a masterlink if they're one sling." });
  for (const [k, c] of count) lines.push({ item: k, qty: String(c * qty) });
  if (eyes) advice.push({ level: "info", text: `${eyes * qty} ferrule${eyes * qty > 1 ? "s" : ""} added for the eyes (not drawn).` });
  if (!qtyText.trim()) advice.push({ level: "warn", text: "Enter the quantity." });
  return { lines, advice };
}

// ---- the sample worksheets, as guided answers ----

const wire = (size: number, construction: string, finish = "galv"): RopeSpec => ({ material: "wire", size, construction, finish, grade: "" });

export const SAMPLES: { name: string; spec: Spec }[] = [
  { name: "Singmar 09/0974", spec: { legs: 1, rope: wire(20, "6x24 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("thimble-eye")], lengths: [4], qty: "2", unit: "lengths" } },
  { name: "SMS 09/0953", spec: { legs: 1, rope: wire(10, "6x37 FC"), head: "none", headSize: "", headCode: "", top: end("thimble-eye"), bottoms: [end("plain")], lengths: [6], qty: "1", unit: "lengths" } },
  { name: "Ho Lee A", spec: { legs: 4, rope: wire(24, "6x36 IWRC"), head: "masterlink", headSize: "45", headCode: "Gunnebo PO", top: end("thimble-eye"), bottoms: [end("thimble-eye"), end("thimble-eye"), end("thimble-eye"), end("thimble-eye")], lengths: [6, 6, 8.5, 8.5], qty: "1", unit: "sets" } },
  { name: "Ho Lee B", spec: { legs: 1, rope: wire(26, "6x36 IWRC"), head: "none", headSize: "", headCode: "", top: end("soft-eye"), bottoms: [end("soft-eye")], lengths: [6], qty: "4", unit: "lengths" } },
  { name: "Altech A", spec: { legs: 4, rope: wire(16, "6x36 IWRC"), head: "assembly", headSize: "25", headCode: "", top: end("thimble-eye"), bottoms: Array.from({ length: 4 }, () => end("thimble-eye", "shackle", "4.75T", "Bow Sp")), lengths: [2, 2, 2, 2], qty: "2", unit: "sets" } },
  { name: "Altech B", spec: { legs: 4, rope: { material: "chain", size: 16, construction: "", finish: "", grade: "Alloy" }, head: "assembly", headSize: "38", headCode: "", top: end("none", "hammerlock", "16", "+ 3 link"), bottoms: [end("none", "grab-hook", "16", "(LHS)"), end("none", "grab-hook", "16", "(LHS)"), end("none", "clevis-hook", "16", "Bk"), end("none", "clevis-hook", "16", "Bk")], lengths: [6, 6, 6, 6], qty: "1", unit: "sets" } },
];

/** "2 sets", "1 set", "4 lengths", "1 length". */
export const qtyText = (s: { qty: string; unit: string }) => `${s.qty} ${s.qty.trim() === "1" ? s.unit.replace(/s$/, "") : s.unit}`;

/** The FW's description line for a guided spec, e.g. "4-leg 24mm 6x36 IWRC galv, 45mm masterlink Gunnebo PO, thimble eyes, 6 m / 8.5 m". */
export function describe(sp: Spec): string {
  const r = sp.rope;
  const num = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? `${v}mm` : v);
  const parts: string[] = [];
  const legs = sp.legs > 1 ? `${sp.legs}-leg ` : "";
  parts.push(r.material === "chain" ? `${legs}${r.size}mm ${r.grade} chain`.trim() : `${legs}${r.size}mm ${r.construction} ${r.finish}`.trim());
  if (sp.head !== "none") parts.push(`${sp.headSize ? num(sp.headSize) + " " : ""}${sp.head === "assembly" ? "masterlink assembly" : "masterlink"}${sp.headCode ? " " + sp.headCode : ""}`);
  if (r.material === "chain" && sp.top.fitting !== "none") parts.push(`${num(sp.top.fittingSize)} ${FITTING_LABEL[sp.top.fitting].toLowerCase()}${sp.top.fittingCode ? " " + sp.top.fittingCode : ""}`.trim());
  if (r.material === "wire") {
    const ends = [...new Set([sp.top.term, ...sp.bottoms.map((b) => b.term)])].filter((t) => t !== "none");
    parts.push(ends.map((t) => TERM_LABEL[t].toLowerCase()).join(" / ") + (ends.length === 1 && ends[0] !== "plain" ? "s" : ""));
  }
  const fits = [...new Set(sp.bottoms.filter((b) => b.fitting !== "none").map((b) => `${num(b.fittingSize)} ${FITTING_LABEL[b.fitting].toLowerCase()}${b.fittingCode ? " " + b.fittingCode : ""}`.trim()))];
  parts.push(...fits);
  const lens = [...new Set(sp.lengths.filter(Boolean))];
  if (lens.length) parts.push(lens.map((m) => `${m} m`).join(" / "));
  return parts.join(", ");
}
