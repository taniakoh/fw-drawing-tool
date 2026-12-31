/**
 * What is saved with one Sling (its Printed line, quantity, Guided answers, drawing, and whether it is finished), and
 * every change the requestor can make to it. Each function takes the Sling and gives the next one; the rules that keep
 * its parts in step are in here, so nothing else should put a changed Sling together by hand (#133).
 *
 * - The quantity as written is the real one. The copy in Guided's answers follows it, and is ignored where they disagree.
 * - A line Guided wrote follows the answers; one the requestor wrote is kept (#95). Which it is isn't saved: it is
 *   worked out by comparing (`isGuidedLine`).
 */
import type { SlingDraft } from "./fw.js";
import { EMPTY_GRAPH } from "./custom.js";
import { describe, description, fixGraph, fixSpec, layoutAgain, mtr, newSpec, type Fix, type Graph, type Spec } from "./sling.js";

/**
 * The Guided answers behind a Sling, with its quantity as it is written now. A Sling with no drawing has the answers
 * Guided starts from. Null for one drawn in Custom from the start: it never had any.
 */
export function answersOf({ drawing, quantity }: SlingDraft): Spec | null {
  const spec = drawing ? drawing.spec : newSpec();
  return spec && withQuantity(spec, quantity);
}

/**
 * Answer a Guided question: `to` is `answersOf` with the change made. On a Sling already finished (Change answers) the
 * line Guided wrote follows at once, as Finish would leave it, so a Save or Print before then is right too.
 */
export function answer(sling: SlingDraft, to: Spec): SlingDraft {
  const next = redrawn(sling, to);
  return sling.drawing?.finished ? withGuidedLine(next, sling, to) : next;
}

/** "Finish drawing" in Guided. */
export function finishGuided(sling: SlingDraft): SlingDraft {
  const spec = answersOf(sling);
  return spec ? withGuidedLine(redrawn(sling, spec, true), sling, spec) : sling;
}

/** "Change answers": what was changed in Custom is given up for the answers' own drawing. One still as Guided drew it stays as it is. */
export function changeAnswers(sling: SlingDraft): SlingDraft {
  const spec = answersOf(sling);
  return sling.drawing?.source === "custom" && spec ? redrawn(sling, spec, true) : sling;
}

/** Start a blank Custom drawing: from the start screen, or Guided's "Other shape". */
export const startCustom = (sling: SlingDraft): SlingDraft =>
  ({ ...withoutGuidedLine(sling), drawing: { source: "custom", spec: null, graph: EMPTY_GRAPH, finished: false } });

/** A change to the drawing in Custom. A Guided Sling's lengths follow the drawing, and so does the length in its line. */
export function editInCustom(sling: SlingDraft, graph: Graph): SlingDraft {
  const { drawing } = sling;
  if (!drawing) return sling;
  const { spec } = drawing;
  const followed = spec && lengthsFromGraph(spec, graph);
  if (!followed) return { ...sling, drawing: { ...drawing, source: "custom", graph } };
  return { ...sling, description: lineAfterLengths(sling.description, spec, followed), drawing: { ...drawing, source: "custom", graph, spec: followed } };
}

/** "Done" in Custom. */
export const finishCustom = (sling: SlingDraft): SlingDraft =>
  (sling.drawing ? { ...sling, drawing: { ...sling.drawing, finished: true } } : sling);

/**
 * Apply a note's Fix, to the answers or to a Custom drawing. `answering`: Guided is open on the Sling, so the Fix
 * counts as an answer; otherwise a line left empty stays empty.
 */
export function applyFix(sling: SlingDraft, fix: Fix, answering = false): SlingDraft {
  const { drawing } = sling;
  if (!drawing) return sling;
  const spec = answersOf(sling);
  if (drawing.source === "custom" || !spec) return { ...sling, drawing: { ...drawing, graph: fixGraph(drawing.graph, fix) } };
  const fixed = fixSpec(spec, fix);
  return answering || sling.description.trim() ? answer(sling, fixed) : redrawn(sling, fixed);
}

/** "Start again": back to a Sling with no drawing. */
export const clearDrawing = (sling: SlingDraft): SlingDraft => ({ ...withoutGuidedLine(sling), drawing: null });

/** Set the quantity: as text ("2 sets", "as needed"), or only its number or what it is counted in. */
export function setQuantity(sling: SlingDraft, to: string | Partial<Pick<Spec, "qty" | "unit">>): SlingDraft {
  if (typeof to === "string") return { ...sling, quantity: to };
  const spec = answersOf(sling) ?? withQuantity(newSpec(), sling.quantity);
  const next = { ...spec, ...to };
  return sling.drawing?.source === "guided" ? redrawn(sling, next) : { ...sling, quantity: quantityAfter(sling.quantity, spec, next) };
}

/** Write the Printed line. */
export const writeLine = (sling: SlingDraft, description: string): SlingDraft => ({ ...sling, description });

/**
 * Whether a Sling's line is still the one Guided wrote from these answers: as written now, with lengths rounded as
 * before, with a missing size as "0mm" as before, or with "Alloy chain" as before 8 Dec 2026. Capitals and spaces
 * around it don't make it the requestor's own.
 */
export function isGuidedLine(text: string, s: Spec): boolean {
  const plain = (t: string) => t.trim().toLowerCase();
  return [description(s), describe(s, roundedMtr)].some((line) =>
    plain(line) === plain(text) || (!s.rope.size && plain(line.replace("?mm", "0mm")) === plain(text)));
}

// ---- The answers and their drawing ----

/** The Sling drawn from these answers, its quantity following them. The line is left alone. */
function redrawn(sling: SlingDraft, to: Spec, finished = sling.drawing?.finished ?? false): SlingDraft {
  const { drawing } = sling;
  const from = answersOf(sling);
  return {
    ...sling,
    quantity: from ? quantityAfter(sling.quantity, from, to) : sling.quantity,
    drawing: { source: "guided", spec: to, graph: layoutAgain(drawing?.source === "guided" ? drawing.graph : undefined, to), finished },
  };
}

// ---- The line ----

/** `next` with the line Guided writes for these answers, unless the requestor wrote the one on `was`. */
const withGuidedLine = (next: SlingDraft, was: SlingDraft, spec: Spec): SlingDraft =>
  (!was.description.trim() || isGuidedsOwn(was) ? { ...next, description: description(spec) } : next);

/** Dropping the drawing drops the line Guided wrote for it too, or it would print beside the next drawing (#95). A typed line stays. */
const withoutGuidedLine = (sling: SlingDraft): SlingDraft => (isGuidedsOwn(sling) ? { ...sling, description: "" } : sling);

const isGuidedsOwn = ({ description, drawing }: SlingDraft) => !!drawing?.spec && isGuidedLine(description, drawing.spec);

/** How the line wrote a length until Dec 2026, rounded to 10 cm. Only for knowing a line saved back then. */
const roundedMtr = (m: number) => `${Number.isInteger(m) ? m : m.toFixed(1)} mtr`;

/**
 * The line once Custom changed a Guided Sling's lengths (`from` to `to`). Text Guided wrote is written again.
 * A typed line is kept as typed, except that its one mention of the old length ("6 mtr") becomes the new one, when
 * every leg had one length and still has; a line that says it twice, or not at all, is left for the requestor.
 */
function lineAfterLengths(text: string, from: Spec, to: Spec): string {
  if (isGuidedLine(text, from)) return description(to);
  const one = (x: Spec) => {
    const lens = x.lengths.slice(0, x.lengthsPerLeg ? x.legs : 1);
    return lens.length && lens.every((m) => m === lens[0]) && lens[0]! > 0 ? lens[0]! : null;
  };
  const was = one(from), now = one(to);
  if (was === null || now === null) return text;
  const old = text.includes(mtr(was)) ? mtr(was) : roundedMtr(was);
  const at = text.indexOf(old);
  // just once, and as a whole number: "16 mtr" isn't "6 mtr"
  if (at < 0 || text.indexOf(old, at + 1) >= 0 || /[\d.]/.test(text[at - 1] ?? "")) return text;
  return text.slice(0, at) + mtr(now) + text.slice(at + old.length);
}

// ---- The lengths ----

/**
 * A Guided Sling's lengths after Custom changed its drawing's (dragging or typing a length): Guided leg i is drawn as
 * leg `l{i+1}`. Null when no length changed, or when the drawing no longer has the Sling's legs (one added or removed).
 */
function lengthsFromGraph(s: Spec, g: Graph): Spec | null {
  const drawn = Array.from({ length: s.legs }, (_, i) => g.legs.find((l) => l.id === `l${i + 1}`)?.length);
  if (g.legs.length !== s.legs || drawn.some((m) => m === undefined)) return null;
  const lens = drawn as number[];
  if (lens.every((m, i) => m === (s.lengthsPerLeg ? s.lengths[i] : s.lengths[0]))) return null;
  const perLeg = lens.some((m) => m !== lens[0]);
  return { ...s, lengths: [...lens, ...s.lengths.slice(s.legs)], lengthsPerLeg: perLeg || undefined };
}

// ---- The quantity ----

/** "2 lengths", "1 length", "4 sets", "1 set". */
const qtyText = (qty: string, unit: Spec["unit"]) => (qty.trim() ? `${qty.trim()} ${qty.trim() === "1" ? unit.replace(/s$/, "") : unit}` : "");
/** "sets" or "lengths" as a word in a quantity someone typed ("2sets" too, but not "settled"). */
const UNIT_WORD = /(?<![a-z])(set|length)s?(?![a-z])/i;

/** A quantity counted in another unit: "5 sets" in lengths is "5 lengths". Anything else typed with it stays, and so does text with no number ("as needed"). */
const quantityIn = (quantity: string, unit: Spec["unit"]): string =>
  /^\s*\d+\s*$/.test(quantity) ? qtyText(quantity, unit)
    : quantity.replace(UNIT_WORD, /^\s*1(?![.\d])/.test(quantity) ? unit.replace(/s$/, "") : unit);

/** The quantity once the answers went `from` one `to` the other: written again for another number, recounted for another unit, else as it was. */
const quantityAfter = (quantity: string, from: Spec, to: Spec): string =>
  to.qty !== from.qty ? qtyText(to.qty, to.unit) : to.unit !== from.unit ? quantityIn(quantity, to.unit) : quantity;

/** Answers with the quantity as it is written now: Custom changes it alone, so the copy in the answers can be out of date, also on FWs saved before (#133). */
function withQuantity(s: Spec, quantity: string): Spec {
  if (quantity === qtyText(s.qty, s.unit)) return s;
  const n = parseInt(quantity, 10);
  const word = UNIT_WORD.exec(quantity)?.[1]?.toLowerCase();
  return { ...s, qty: Number.isNaN(n) ? "" : String(n), unit: word === "set" ? "sets" : word === "length" ? "lengths" : s.unit };
}
