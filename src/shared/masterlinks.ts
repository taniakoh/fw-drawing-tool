/**
 * Which masterlink or masterlink assembly a sling usually takes, by leg count and rope or chain size, from maker
 * tables (#63). Each table names its source; see docs/research/clips-and-masterlinks.md, Part 2. These give a bar
 * size and WLL to suggest, not one of C&C's own part codes (16B7, 25B...), which aren't confirmed yet.
 */
import type { NodeKind, RopeSpec } from "./sling.js";

/** A rope size range in mm, both ends included. */
type Range = [number, number];

/**
 * Pewag AW master links for 1- and 2-leg wire rope slings, by fibre core (FC) and steel core (IWRC) rope.
 * Source: Pewag "Wire rope fittings" catalogue EN 2026, pp. 11-13 (EN 1677-4, WLL 0-45° at 5:1).
 */
const PEWAG_AW: { code: string; bar: number; wll: number; fc: [Range, Range]; iwrc: [Range, Range] }[] = [
  { code: "AW 10", bar: 10, wll: 1.4, fc: [[8, 11], [8, 9]], iwrc: [[8, 11], [8, 9]] },
  { code: "AW 13", bar: 13, wll: 2.3, fc: [[12, 14], [10, 12]], iwrc: [[12, 14], [10, 12]] },
  { code: "AW 16", bar: 16, wll: 3.5, fc: [[16, 18], [13, 14]], iwrc: [[16, 16], [13, 14]] },
  { code: "AW 18", bar: 19, wll: 5.0, fc: [[20, 20], [16, 18]], iwrc: [[18, 20], [16, 16]] },
  { code: "AW 22", bar: 23, wll: 7.6, fc: [[22, 26], [20, 22]], iwrc: [[22, 24], [18, 20]] },
  { code: "AW 26", bar: 27, wll: 10.0, fc: [[28, 28], [24, 26]], iwrc: [[26, 28], [22, 24]] },
  { code: "AW 32", bar: 33, wll: 14.0, fc: [[32, 36], [28, 28]], iwrc: [[32, 32], [26, 28]] },
  { code: "AW 36", bar: 36, wll: 25.1, fc: [[40, 48], [32, 40]], iwrc: [[36, 44], [32, 36]] },
  { code: "AW 45", bar: 45, wll: 30.8, fc: [[52, 52], [44, 44]], iwrc: [[48, 48], [40, 40]] },
];

/**
 * Pewag VAW master link assemblies for 3- and 4-leg wire rope slings; `bar` is the master link's.
 * Source: as above, p. 13.
 */
const PEWAG_VAW: { code: string; bar: number; wll: number; fc: Range; iwrc: Range }[] = [
  { code: "VAW 6/7", bar: 19, wll: 5.0, fc: [8, 14], iwrc: [8, 14] },
  { code: "VAW 8", bar: 23, wll: 6.3, fc: [16, 16], iwrc: [16, 16] },
  { code: "VAW 10", bar: 27, wll: 9.5, fc: [18, 20], iwrc: [18, 18] },
  { code: "VAW 13", bar: 33, wll: 16.1, fc: [22, 26], iwrc: [20, 24] },
  { code: "VAW 16", bar: 36, wll: 25.1, fc: [28, 32], iwrc: [26, 32] },
  { code: "VAW 19/20", bar: 50, wll: 41.1, fc: [36, 36], iwrc: [36, 40] },
  { code: "VAW 22", bar: 50, wll: 47.4, fc: [44, 44], iwrc: [44, 44] },
];

/**
 * Crosby A-344 Grade 80 welded master links: the G80 chain sizes each takes on 1 and 2 legs.
 * Source: Kito Crosby catalogue, A-344, p. 134 (5:1).
 */
const CROSBY_A344: { bar: number; wll: number; one: number[]; two: number[] }[] = [
  { bar: 13, wll: 3.2, one: [6, 7, 8], two: [6, 7, 8] },
  { bar: 17, wll: 4.1, one: [8, 10], two: [8] },
  { bar: 19, wll: 6.7, one: [10, 13], two: [10] },
  { bar: 22, wll: 7.0, one: [10, 13], two: [10] },
  { bar: 22, wll: 8.8, one: [13, 16], two: [13] },
  { bar: 25, wll: 8.9, one: [13, 16], two: [13] },
  { bar: 25, wll: 11.5, one: [16], two: [16] },
  { bar: 28, wll: 13.0, one: [16], two: [16] },
  { bar: 32, wll: 17.0, one: [19, 20], two: [19, 20] },
  { bar: 36, wll: 24.0, one: [20, 22], two: [20, 22] },
  { bar: 40, wll: 31.5, one: [23, 26], two: [23, 26] },
  { bar: 45, wll: 38.3, one: [26], two: [26] },
  { bar: 51, wll: 45.0, one: [32], two: [32] },
];

/**
 * Crosby A-347 Grade 80 welded master link assemblies: the G80 chain sizes each takes on 3 and 4 legs; `bar` is the
 * master link's. Source: Kito Crosby catalogue, A-347, p. 135.
 */
const CROSBY_A347: { bar: number; wll: number; chain: number[] }[] = [
  { bar: 13, wll: 3.2, chain: [6] },
  { bar: 17, wll: 4.1, chain: [6, 7] },
  { bar: 19, wll: 4.2, chain: [7] },
  { bar: 22, wll: 7.0, chain: [10] },
  { bar: 22, wll: 8.5, chain: [10] },
  { bar: 25, wll: 8.9, chain: [10] },
  { bar: 28, wll: 14.5, chain: [13] },
  { bar: 32, wll: 17.0, chain: [16] },
  { bar: 36, wll: 23.6, chain: [16] },
  { bar: 40, wll: 28.1, chain: [19, 20] },
  { bar: 45, wll: 38.3, chain: [22] },
  { bar: 51, wll: 45.0, chain: [26] },
  { bar: 55, wll: 67.0, chain: [32] },
];

/** A suggested link: its bar size in mm, WLL in tonnes, and the table row it came from. */
export type LinkSuggestion = { kind: NodeKind; bar: number; wll: number; source: string };

/** "18-20mm", or "16mm" for a one-size range. */
const span = ([lo, hi]: Range) => (lo === hi ? `${lo}mm` : `${lo}-${hi}mm`);
/** The first row whose range reaches the size: a size between rows takes the next row up. None below or above the table. */
function byRange<T>(rows: T[], range: (r: T) => Range, mm: number): T | undefined {
  if (mm < range(rows[0]!)[0]) return undefined;
  return rows.find((r) => mm <= range(r)[1]);
}

/**
 * The usual link for a head of this kind on this many legs of this rope or chain. A masterlink for 1 or 2 legs, an
 * assembly for 3 or 4; anything else, or a size or grade the tables don't cover, gets none. A wire rope
 * construction the tables don't name still gets one, by its core (docs/research/clips-and-masterlinks.md, 2.1).
 */
export function suggestLink(kind: NodeKind, legs: number, rope: RopeSpec): LinkSuggestion | undefined {
  const mm = rope.size;
  const multi = legs >= 3 && legs <= 4;
  if (legs < 1 || legs > 4 || (kind === "assembly") !== multi) return undefined;
  const legText = multi ? "3- and 4-leg" : `${legs}-leg`;
  if (rope.material === "wire") {
    // the construction names its core; neither: the steel core column, which asks for the bigger link
    const fc = /\bFC\b/i.test(rope.construction) && !/IWRC/i.test(rope.construction);
    const core = fc ? "FC" : "IWRC";
    if (multi) {
      const r = byRange(PEWAG_VAW, (v) => (fc ? v.fc : v.iwrc), mm);
      return r && { kind, bar: r.bar, wll: r.wll, source: `Pewag ${r.code}, for ${legText} ${spanFor(fc ? r.fc : r.iwrc, mm)} ${core} wire rope` };
    }
    const col = legs === 1 ? 0 : 1;
    const r = byRange(PEWAG_AW, (v) => (fc ? v.fc : v.iwrc)[col]!, mm);
    return r && { kind, bar: r.bar, wll: r.wll, source: `Pewag ${r.code}, for ${legText} ${spanFor((fc ? r.fc : r.iwrc)[col]!, mm)} ${core} wire rope` };
  }
  // alloy chain is G80 (CONTEXT.md, #46); an older FW's "G80" reads the same, other grades aren't in these tables
  if (rope.grade !== "Alloy" && rope.grade !== "G80") return undefined;
  const chainText = `${legText} ${mm}mm alloy chain`;
  if (multi) {
    const r = CROSBY_A347.find((v) => v.chain.includes(mm));
    return r && { kind, bar: r.bar, wll: r.wll, source: `Crosby A-347, for ${chainText}` };
  }
  const r = CROSBY_A344.find((v) => (legs === 1 ? v.one : v.two).includes(mm));
  return r && { kind, bar: r.bar, wll: r.wll, source: `Crosby A-344, for ${chainText}` };
}
/** The row's range as text, or just the size when it falls in a gap below the row's range. */
const spanFor = (r: Range, mm: number) => (mm < r[0] ? `${mm}mm` : span(r));

/** The Suggestion's words: "Suggested masterlink: about 19mm bar, 5.0T (Pewag AW 18, for 1-leg 18-20mm IWRC wire rope)." */
export const linkText = (s: LinkSuggestion) =>
  s.kind === "assembly"
    ? `Suggested masterlink assembly: about ${s.bar}mm master link, ${s.wll.toFixed(1)}T (${s.source}).`
    : `Suggested masterlink: about ${s.bar}mm bar, ${s.wll.toFixed(1)}T (${s.source}).`;
