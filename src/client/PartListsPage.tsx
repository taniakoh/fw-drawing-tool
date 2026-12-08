// The Part lists page: anyone can add, rename or hide an entry; part types themselves are fixed. Every change is
// logged with its date. FWs keep the values they were saved with, so nothing here changes a saved FW.
import { useEffect, useState } from "react";
import { usePartLists } from "./parts";
import { Button } from "./ui/controls";
import { PART_LIST_KEYS, PART_LISTS, shown, type PartEntry, type PartListKey } from "../shared/parts";
import "./parts.css";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export function PartListsPage() {
  const { data, failed, reload } = usePartLists();
  useEffect(() => { document.title = "Part lists · Fabrication Worksheets"; }, []);
  return (
    <main className="page parts">
      <h1>Part lists</h1>
      <p className="parts__intro muted">
        The sizes and codes staff pick from when drawing a sling. Add, rename or hide an entry here; anything not on a list
        can still be typed in on the drawing, where it shows as not stock. Saved FWs keep what they were saved with.
      </p>
      {!data ? (failed ? (
        <div className="parts__failed" role="alert">
          <p>The part lists couldn't be loaded.</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : <p className="muted">Loading the part lists…</p>) : (<>
        <div className="parts__grid">
          {PART_LIST_KEYS.filter((k) => !PART_LISTS[k].unused).map((k) => <PartList key={k} list={k} entries={data.entries.filter((e) => e.list === k)} />)}
        </div>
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

function PartList({ list, entries }: { list: PartListKey; entries: PartEntry[] }) {
  const { change } = usePartLists();
  const { label, unit } = PART_LISTS[list];
  const [adding, setAdding] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: number; value: string } | null>(null);
  const headingId = `parts-${list}`;

  const add = async () => {
    const err = await change({ kind: "add", list, value: adding });
    setError(err);
    if (!err) setAdding("");
  };
  const rename = async () => {
    if (!renaming) return;
    const err = await change({ kind: "rename", id: renaming.id, value: renaming.value });
    setError(err);
    if (!err) setRenaming(null);
  };
  const hide = async (e: PartEntry) => setError(await change({ kind: "hide", id: e.id, hidden: !e.hidden }));

  return (
    <section className="parts__card" aria-labelledby={headingId}>
      <h2 id={headingId}>{label}</h2>
      <ul className="parts__entries">
        {entries.map((e) => {
          const v = shown(list, e.value);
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
                <span className="parts__value">{v}</span>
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
      <form className="parts__add" onSubmit={(x) => { x.preventDefault(); void add(); }}>
        <input aria-label={`Add to ${label}`} placeholder={unit ? "e.g. 30" : "New entry"} value={adding} onChange={(x) => setAdding(x.target.value)} />
        <Button type="submit" icon="plus">Add</Button>
      </form>
      {error && <p className="parts__error" role="alert">{error}</p>}
    </section>
  );
}
