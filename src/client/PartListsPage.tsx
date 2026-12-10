// The Part lists page: anyone can add, rename or hide an entry; part types themselves are fixed. Every change is
// logged with its date. FWs keep the values they were saved with, so nothing here changes a saved FW.
// Grouped by part type. A part type with Variants (shackle, hook, wire rope clip) has a card of its Variants, then
// one card of sizes per Variant.
import { useEffect, useState } from "react";
import { usePartLists } from "./parts";
import { Button } from "./ui/controls";
import {
  listName, PART_GROUPS, PART_LIST_KEYS, PART_LISTS, SHAPE_LABEL, showIn, unitOf, VARIANT_PARTS,
  type PartEntry, type PartGroup, type PartListKey, type Shape, type Unit,
} from "../shared/parts";
import "./parts.css";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** One card on the page: a list, or one Variant's sizes. */
type Card = { key: string; list: PartListKey; parent?: number; title: string; entries: PartEntry[]; hiddenVariant?: boolean };

function cardsFor(group: PartGroup, entries: PartEntry[]): Card[] {
  const cards: Card[] = [];
  for (const list of PART_LIST_KEYS) {
    const info = PART_LISTS[list];
    if (info.group !== group || info.unused || list === "variantSizes") continue;
    cards.push({ key: list, list, title: info.label, entries: entries.filter((e) => e.list === list) });
    if (!info.variantsOf) continue;
    for (const v of entries.filter((e) => e.list === list)) {
      cards.push({
        key: `v${v.id}`, list: "variantSizes", parent: v.id, title: listName(entries, "variantSizes", v.id),
        entries: entries.filter((e) => e.list === "variantSizes" && e.parent === v.id), hiddenVariant: v.hidden,
      });
    }
  }
  return cards;
}

export function PartListsPage() {
  const { data, failed, reload } = usePartLists();
  const [find, setFind] = useState("");
  useEffect(() => { document.title = "Part lists · Fabrication Worksheets"; }, []);
  const term = find.trim().toLowerCase();
  const groups = data ? PART_GROUPS.map((g) => {
    const all = cardsFor(g, data.entries);
    // A part type's name finds all its lists; otherwise a list's own name does.
    const cards = !term || g.toLowerCase().includes(term) ? all : all.filter((c) => c.title.toLowerCase().includes(term));
    return { group: g, cards };
  }).filter((g) => g.cards.length) : [];
  return (
    <main className="page parts">
      <h1>Part lists</h1>
      <p className="parts__intro muted">
        The sizes, codes and types staff pick from when drawing a sling. Add, rename or hide an entry here; anything not on
        a list can still be typed in on the drawing, where it shows as not stock. Saved FWs keep what they were saved with.
      </p>
      {!data ? (failed ? (
        <div className="parts__failed" role="alert">
          <p>The part lists couldn't be loaded.</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : <p className="muted">Loading the part lists…</p>) : (<>
        <label className="parts__find">
          <span className="ui-label">Find a list</span>
          <input type="search" value={find} placeholder="e.g. shackle, hook, S/S 304" onChange={(e) => setFind(e.target.value)} />
        </label>
        {groups.length === 0 && <p className="muted">No list is called “{find.trim()}”.</p>}
        {groups.map(({ group, cards }) => (
          <section key={group} className="parts__group" aria-labelledby={`parts-g-${group}`}>
            <h2 id={`parts-g-${group}`}>{group}</h2>
            <div className="parts__grid">
              {cards.map((c) => <PartList key={c.key} card={c} />)}
            </div>
          </section>
        ))}
        <section className="parts__card parts__log" aria-labelledby="parts-log">
          <h2 id="parts-log">Change log</h2>
          {data.log.length === 0 ? <p className="muted">No changes yet. The lists are as first set up from C&amp;C's spreadsheet.</p> : (
            <table className="parts__log-table">
              <thead><tr><th>Date</th><th>Change</th></tr></thead>
              <tbody>{[...data.log].reverse().map((l) => <tr key={l.id}><td>{fmtDate(l.at)}</td><td>{l.text}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </>)}
    </main>
  );
}

function PartList({ card }: { card: Card }) {
  const { change, data } = usePartLists();
  const { list, parent, title, entries } = card;
  const unit = unitOf(data?.entries ?? [], list, parent);
  const part = PART_LISTS[list].variantsOf;
  const variantInfo = part ? VARIANT_PARTS[part] : null;
  const [adding, setAdding] = useState("");
  const [shape, setShape] = useState<Shape | "">(variantInfo?.shapes.length === 1 ? variantInfo.shapes[0]! : "");
  const [newUnit, setNewUnit] = useState<Unit | "">("");
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: number; value: string } | null>(null);
  const headingId = `parts-${card.key}`;

  const add = async () => {
    const err = await change({
      kind: "add", list, value: adding,
      ...(parent !== undefined ? { parent } : {}), ...(shape ? { shape } : {}), ...(newUnit ? { unit: newUnit } : {}),
    });
    setError(err);
    if (!err) { setAdding(""); if (variantInfo && variantInfo.shapes.length > 1) setShape(""); setNewUnit(""); }
  };
  const rename = async () => {
    if (!renaming) return;
    const err = await change({ kind: "rename", id: renaming.id, value: renaming.value });
    setError(err);
    if (!err) setRenaming(null);
  };
  const hide = async (e: PartEntry) => setError(await change({ kind: "hide", id: e.id, hidden: !e.hidden }));

  return (
    <section className={`parts__card${card.hiddenVariant ? " parts__card--hidden" : ""}`} aria-labelledby={headingId}>
      <h3 id={headingId}>{title}</h3>
      {card.hiddenVariant && <p className="parts__note muted">This type is hidden, so these sizes aren't offered.</p>}
      <ul className="parts__entries">
        {entries.map((e) => {
          const v = showIn(unit, e.value);
          return (
            <li key={e.id} className={e.hidden ? "is-hidden" : undefined}>
              {renaming?.id === e.id ? (
                <form className="parts__rename" onSubmit={(x) => { x.preventDefault(); void rename(); }}>
                  <input aria-label={`New name for ${v}`} value={renaming.value} autoFocus
                    onChange={(x) => setRenaming({ id: e.id, value: x.target.value })}
                    onKeyDown={(x) => { if (x.key === "Escape") { setRenaming(null); setError(null); } }} />
                  <Button type="submit" variant="primary">Save</Button>
                  <Button variant="quiet" onClick={() => { setRenaming(null); setError(null); }}>Cancel</Button>
                </form>
              ) : (<>
                <span className="parts__value">
                  {v}
                  {part && e.shape && (
                    <span className="parts__meta">{SHAPE_LABEL[e.shape]}{!variantInfo?.unit && e.unit ? `, ${e.unit === "T" ? "tonnes" : "mm"}` : ""}</span>
                  )}
                </span>
                {e.hidden && <span className="parts__hidden">Hidden</span>}
                <span className="parts__actions">
                  {!e.hidden && <Button variant="quiet" aria-label={`Rename ${v}`} onClick={() => { setRenaming({ id: e.id, value: v }); setError(null); }}>Rename</Button>}
                  <Button variant="quiet" aria-label={`${e.hidden ? "Show" : "Hide"} ${v}`} onClick={() => void hide(e)}>{e.hidden ? "Show" : "Hide"}</Button>
                </span>
              </>)}
            </li>
          );
        })}
      </ul>
      <form className={`parts__add${part ? " parts__add--types" : ""}`} onSubmit={(x) => { x.preventDefault(); void add(); }}>
        <input aria-label={`Add to ${title}`} placeholder={unit === "mm" ? "e.g. 30" : unit === "T" ? "e.g. 4.75T" : part ? "New type" : "New entry"}
          value={adding} onChange={(x) => setAdding(x.target.value)} />
        {variantInfo && variantInfo.shapes.length > 1 && (
          <select aria-label="Drawn as" value={shape} onChange={(x) => setShape(x.target.value as Shape | "")}>
            <option value="">Drawn as…</option>
            {variantInfo.shapes.map((s) => <option key={s} value={s}>{SHAPE_LABEL[s]}</option>)}
          </select>
        )}
        {variantInfo && !variantInfo.unit && (
          <select aria-label="Sized in" value={newUnit} onChange={(x) => setNewUnit(x.target.value as Unit | "")}>
            <option value="">Sized in…</option>
            <option value="mm">mm</option>
            <option value="T">tonnes</option>
          </select>
        )}
        <Button type="submit" icon="plus">Add</Button>
      </form>
      {error && <p className="parts__error" role="alert">{error}</p>}
    </section>
  );
}
