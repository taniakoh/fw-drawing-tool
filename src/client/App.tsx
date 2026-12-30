import { memo, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api } from "./api";
import { Button, DownloadLink } from "./ui/controls";
import { Icon } from "./ui/Icon";
import { SlingEditor } from "./sling/SlingEditor";
import { FwBar } from "./FwBar";
import { FwPrint, printedParts } from "./print/FwPrint";
import { RowMenu, useConfirm, type ConfirmOpts } from "./ui/aria";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { useScreenEscape } from "./ui/escape";
import { useWheelKeepsNumbers } from "./ui/wheel";
import { UiKit } from "./ui/UiKit";
import { PartSheet } from "./sling/PartSheet";
import { hrefOf, useRoute } from "./route";
import { envLabel, materialsFile } from "./env";
import { PartListsProvider } from "./parts";
import { PartListsPage } from "./PartListsPage";
import { drawingStamps, missingDetails } from "../shared/sling";
import { emptyFw, localDay, MAX_SLINGS, slingLetter, unfinishedSlings, type FwData, type FwDetail, type FwListRow, type FwSort, type FwSummary } from "../shared/fw";

const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** "2026-09-17" to "17/09/2026", as on the printed FW. */
const fmtDay = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
/** How many FWs the list shows at first, and how many more each "Show more" adds. */
const LIST_PAGE = 50;

export function App() {
  // Component catalogue for development: /?ui
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("ui")) return <UiKit />;
  // Parts reference sheet, /?parts: in every build, so it can be shown to the workshop on staging.
  if (new URLSearchParams(location.search).has("parts")) return <PartSheet />;
  return <Screens />;
}

function Screens() {
  useWheelKeepsNumbers();
  const confirm = useConfirm();
  // What to ask before leaving the open FW: null when nothing is unsaved. The FW editor keeps it current,
  // so every way out (Cancel/Close, Esc, the C&C mark, Back) asks the same question.
  const leave = useRef<ConfirmOpts | null>(null);
  const [view, go] = useRoute({
    isDirty: () => leave.current !== null,
    confirmLeave: () => (leave.current ? confirm(leave.current) : Promise.resolve(true)),
  });
  const onUnsavedChange = useCallback((ask: ConfirmOpts | null) => { leave.current = ask; }, []);
  // Closing the tab or reloading: the browser shows its own prompt.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => { if (leave.current) e.preventDefault(); };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
  // kept here, so the list is still in the order chosen when someone comes back from an FW
  const [listSort, setListSort] = useState<FwSort>("saved");
  const toList = () => go({ kind: "list" });
  // A new FW gets its id on create: swap the /fw/new address for its own, so Back skips the blank form.
  const onSaved = (id: number) => go({ kind: "fw", id }, { replace: view.kind === "new" });
  const toParts = () => go({ kind: "parts" });
  return (
    <PartListsProvider>
    <div className="app">
      {/* An FW has its own bar (FwBar) in place of this one, so the sling workspace gets the height. */}
      {(view.kind === "list" || view.kind === "parts") && <AppTopbar onHome={toList} onParts={toParts} here={view.kind} />}
      {view.kind === "list" && <FwList sort={listSort} onSort={setListSort} onOpen={(id) => go({ kind: "fw", id })} onNew={() => go({ kind: "new" })} />}
      {view.kind === "parts" && <PartListsPage />}
      {view.kind === "new" && <FwEditor key="new" onSaved={onSaved} onBack={toList} onUnsavedChange={onUnsavedChange} />}
      {view.kind === "fw" && (
        <FwEditor key={view.id} id={view.id} onSaved={onSaved} onBack={toList} onUnsavedChange={onUnsavedChange} />
      )}
    </div>
    </PartListsProvider>
  );
}

/** The app's top bar: the C&C mark (home), Part lists and the Staging pill. Shown on the FW list, Part lists and "not found". */
function AppTopbar({ onHome, onParts, here }: { onHome: () => void; onParts?: () => void; here?: "list" | "parts" }) {
  return (
    <header className="topbar no-print">
      <a className="brand" href={hrefOf({ kind: "list" })} onClick={(e) => { if (plainClick(e)) { e.preventDefault(); onHome(); } }}>
        <span className="brand__mark" aria-hidden="true">C&amp;C</span>
        <span className="brand__name">Fabrication Worksheets</span>
      </a>
      <nav className="topbar__nav" aria-label="Pages">
        {onParts && (
          <a href={hrefOf({ kind: "parts" })} aria-current={here === "parts" ? "page" : undefined}
            onClick={(e) => { if (plainClick(e)) { e.preventDefault(); onParts(); } }}>Part lists</a>
        )}
        <span className="staging">{envLabel}</span>
      </nav>
    </header>
  );
}

/** A left click with no modifier keys: handle it in the app. Ctrl/Cmd/middle-click open a new tab as usual. */
const plainClick = (e: React.MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** The FW list's orders in words: over the table, and in "Showing the 50 …" under it. */
const SORT_WORDS: Record<FwSort, { order: string; showing: string }> = {
  saved: { order: "Last saved first", showing: "most recently saved" },
  savedOldest: { order: "Oldest saved first", showing: "saved longest ago" },
  due: { order: "Required next first, then past dates", showing: "required next, then past dates" },
  dueLatest: { order: "Latest required by first", showing: "with the latest required by" },
  customer: { order: "Customer A to Z", showing: "first by customer, A to Z" },
  customerZa: { order: "Customer Z to A", showing: "first by customer, Z to A" },
};

/** A heading that sorts the list: a press puts it in that order, the next turns it round, and one more goes back to last saved first. */
function SortHeading({ label, up, down, first, sort, onSort, className }: { label: string; up: FwSort; down: FwSort; first: "up" | "down"; sort: FwSort; onSort: (s: FwSort) => void; className?: string }) {
  const [one, two] = first === "up" ? [up, down] : [down, up];
  const next = sort === one ? two : sort === two ? "saved" : one;
  return (
    <th className={className} aria-sort={sort === up ? "ascending" : sort === down ? "descending" : undefined}>
      <button type="button" className="list__sort" title={`Sort: ${SORT_WORDS[next].order}`} onClick={() => onSort(next)}>
        {label}<Icon name={sort === up ? "sortUp" : sort === down ? "sortDown" : "sort"} size={14} />
      </button>
    </th>
  );
}

function FwList({ onOpen, onNew, sort, onSort }: { onOpen: (id: number) => void; onNew: () => void; sort: FwSort; onSort: (s: FwSort) => void }) {
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(LIST_PAGE);
  const [found, setFound] = useState<{ rows: FwListRow[]; more: boolean } | null>(null);
  const rows = found?.rows ?? null;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** What the last Duplicate or Delete from a row's menu failed to do, in words. */
  const [rowError, setRowError] = useState<string | null>(null);
  const confirm = useConfirm();
  /** A new order starts at its top, 50 at a time, as a new search does. */
  const resort = (s: FwSort) => { onSort(s); setLimit(LIST_PAGE); };
  /** Duplicate opens the copy, as the copy is what someone goes on to change (its D/O No., customer). */
  const duplicate = async (r: FwSummary) => {
    try { const d = await api.duplicate(r.id); setRowError(null); onOpen(d.id); }
    catch { setRowError(`Couldn't duplicate ${r.doNo || `FW-${r.id}`}. Check the connection and try again.`); }
  };
  /** Delete is for good (ADR 0003): the question says so, and names what goes. */
  const remove = async (r: FwSummary) => {
    const name = r.doNo ? `D/O ${r.doNo}` : `FW-${r.id}`;
    const ok = await confirm({
      title: `Delete ${name}?`,
      body: `${name}${r.customer ? ` (${r.customer})` : ""} and all its saved versions are deleted for good. This can't be undone.`,
      confirm: "Delete for good", cancel: "Keep it", danger: true,
    });
    if (!ok) return;
    try { await api.remove(r.id); setRowError(null); setAttempt((n) => n + 1); }
    catch { setRowError(`Couldn't delete ${name}. Check the connection and try again.`); }
  };
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      // one more than is shown, to know whether there are more
      api.list(q, limit + 1, sort).then((r) => { if (live) { setFound({ rows: r.slice(0, limit), more: r.length > limit }); setFailed(false); } }, () => { if (live) setFailed(true); });
    }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [q, limit, attempt, sort]);
  useEffect(() => { document.title = "Fabrication Worksheets"; }, []);
  return (
    <main className="page">
      <div className="row between list-head">
        <h1>Fabrication Worksheets</h1>
        <div className="row">
          {materialsFile && (
            <DownloadLink href={materialsFile} aria-describedby="materials-hint">Materials in Excel</DownloadLink>
          )}
          <Button variant="primary" icon="plus" onClick={onNew}>New FW</Button>
        </div>
      </div>
      {materialsFile && <p id="materials-hint" className="list-hint muted">Download the Excel file once. It keeps itself up to date.</p>}
      <div className="list-tools">
      <label className="list-find">
        <span className="ui-label">Find an FW</span>
        <input type="search" className="search" placeholder="D/O No. or customer" value={q} onChange={(e) => { setQ(e.target.value); setLimit(LIST_PAGE); }} />
      </label>
      <p className="list-order muted" role="status">{SORT_WORDS[sort].order}</p>
      </div>
      {rowError && <p className="list-row-error" role="alert"><Icon name="warn" size={16} />{rowError}</p>}
      {failed ? (
        <div className="list-failed" role="alert">
          <p>The FWs couldn't be loaded. Check the connection and try again.</p>
          <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
        </div>
      ) : rows === null ? (
        <p className="muted">Loading FWs…</p>
      ) : rows.length === 0 ? (
        <p className="muted">{q ? `No FWs match "${q}".` : "No FWs yet."}</p>
      ) : (<>
        <table className="list">
          <thead>
            <tr>
              <th>D/O No.</th>
              <SortHeading label="Customer" up="customer" down="customerZa" first="up" sort={sort} onSort={resort} />
              <th className="list__slings">Slings</th>
              <SortHeading label="Required by" up="due" down="dueLatest" first="up" sort={sort} onSort={resort} />
              <th className="list__version">Version</th>
              <SortHeading className="list__wide" label="Last saved" up="savedOldest" down="saved" first="down" sort={sort} onSort={resort} />
              <th className="list__actions"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => onOpen(r.id)}>
                <td>
                  <a className="do-no" href={hrefOf({ kind: "fw", id: r.id })} onClick={(e) => { e.stopPropagation(); if (plainClick(e)) { e.preventDefault(); onOpen(r.id); } }}>
                    {r.doNo || "(no D/O No.)"}
                  </a>
                </td>
                <td>{r.customer}</td>
                <td className="list__slings"><span title={r.slings}>{r.slings}</span></td>
                <td>{fmtDay(r.requiredBy)}</td>
                <td className="list__version">v{r.currentVersion}</td>
                <td className="list__wide">{fmtStamp(r.updatedAt)}</td>
                {/* the row opens the FW; its ⋮ menu doesn't */}
                <td className="list__actions" onClick={(e) => e.stopPropagation()}>
                  <RowMenu label={`Actions for ${r.doNo ? `D/O ${r.doNo}` : `FW-${r.id}`}`} actions={[
                    { id: "duplicate", label: "Duplicate", icon: "copy", onAction: () => void duplicate(r) },
                    { id: "delete", label: "Delete", icon: "trash", danger: true, onAction: () => void remove(r) },
                  ]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {found?.more && (
          <div className="list-more">
            <span className="muted">Showing the {rows.length} {SORT_WORDS[sort].showing}</span>
            <Button onClick={() => setLimit((n) => n + LIST_PAGE)}>Show more</Button>
          </div>
        )}
      </>)}
    </main>
  );
}

/** The question to ask before leaving an FW with unsaved work: it says plainly what is lost and what is kept. */
function leavePrompt(fw: FwDetail | null): ConfirmOpts {
  return fw
    ? { title: "Discard your changes?", body: `FW-${fw.id} stays as version ${fw.currentVersion}. Only the changes since then are lost.`, confirm: "Discard changes", cancel: "Keep editing", danger: true }
    : { title: "Discard this FW?", body: "It hasn't been created yet, so what you've entered is lost.", confirm: "Discard", cancel: "Keep editing", danger: true };
}

function FwEditor({ id, onSaved, onBack, onUnsavedChange }: { id?: number; onSaved: (id: number) => void; onBack: () => void; onUnsavedChange: (ask: ConfirmOpts | null) => void }) {
  const [fw, setFw] = useState<FwDetail | null>(null);
  /** Opening the FW failed: "missing" (no such FW) or "offline" (the server didn't answer). */
  const [loadError, setLoadError] = useState<"missing" | "offline" | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  /** What the last Save, Revert or Duplicate failed to do, in words; cleared by the next one that works. */
  const [actionError, setActionError] = useState<string | null>(null);
  /** Save found that a newer version had been saved since this one was opened: that version. Nothing was saved. */
  const [newer, setNewer] = useState<FwDetail | null>(null);
  /** The version the last Save made, shown for a moment beside Save. */
  const [savedAs, setSavedAs] = useState<number | null>(null);
  useEffect(() => {
    if (savedAs === null) return;
    const t = setTimeout(() => setSavedAs(null), 4000);
    return () => clearTimeout(t);
  }, [savedAs]);
  const [data, setData] = useState<FwData>(() => emptyFw(localDay()));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  // The sling shown in the workspace; the strip at the bottom switches it. Print shows every sling.
  const [sel, setSel] = useState(0);
  const confirm = useConfirm();

  const load = useCallback((d: FwDetail) => {
    setFw(d);
    setData(d.data);
    setDirty(false);
    setNewer(null);
  }, []);
  useEffect(() => {
    if (id === undefined) return;
    setLoadError(null);
    // the server answers a missing FW with 404; anything else means it couldn't be reached
    api.get(id).then(load, (e: unknown) => setLoadError(e instanceof Error && e.message.startsWith("404") ? "missing" : "offline"));
  }, [id, load, loadAttempt]);
  useEffect(() => {
    onUnsavedChange(dirty ? leavePrompt(fw) : null);
    return () => onUnsavedChange(null);
  }, [dirty, fw, onUnsavedChange]);
  // The printed sheet is built only while printing (Print, or the browser's own Ctrl+P), so editing never pays for
  // drawing every sling twice. flushSync puts it in the page before the browser lays the page out for print.
  // Printing a saved FW with no unsaved changes records which version was printed and when (Print, or Ctrl+P).
  // The browser doesn't say whether the print dialog was cancelled, so opening it counts as printing.
  const [printing, setPrinting] = useState<string | null>(null);
  /** Print was used here, so unfinished slings are named even while changes are unsaved (Ctrl+P works then too). */
  const [printTried, setPrintTried] = useState(false);
  const printFrom = useRef({ fw, dirty });
  printFrom.current = { fw, dirty };
  useEffect(() => {
    const before = () => {
      flushSync(() => { setPrinting(new Date().toISOString()); setPrintTried(true); });
      const { fw: f, dirty: d } = printFrom.current;
      if (f && !d) api.print(f.id, f.currentVersion).then((next) => setFw((cur) => (cur?.id === next.id ? withPrints(cur, next) : cur)), () => {});
    };
    const after = () => setPrinting(null);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  // Esc closes the FW, like Cancel/Close, once nothing else uses it: not in a text field, not with a menu or dialog
  // open, not in full screen (Esc leaves that first), and not while saving.
  useScreenEscape(onBack, {
    enabled: !busy,
    claimedBy: (t) => !!t?.closest('input, textarea, select, [contenteditable="true"]')
      || document.documentElement.classList.contains("has-full")
      || !!document.querySelector('[role="dialog"], [role="alertdialog"]'),
  });
  useEffect(() => {
    document.title = `${data.doNo ? `D/O ${data.doNo}` : id !== undefined ? `FW-${id}` : "New FW"} · Fabrication Worksheets`;
  }, [data.doNo, id]);

  const set = <K extends keyof FwData>(k: K, v: FwData[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };
  // these two never change, so a SlingSlot redraws only when its own sling does
  const setSlingDraft = useCallback((i: number, next: FwData["slings"][number]) => {
    setData((d) => ({ ...d, slings: d.slings.map((s, j) => (j === i ? next : s)) }));
    setDirty(true);
  }, []);
  const setSling = useCallback((i: number, k: "description" | "quantity", v: string) => {
    setData((d) => ({ ...d, slings: d.slings.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));
    setDirty(true);
  }, []);

  const cur = Math.min(sel, data.slings.length - 1);
  const addSling = () => {
    set("slings", [...data.slings, { description: "", quantity: "" }]);
    setSel(data.slings.length);
  };
  /** The sling on screen again, as the FW's last one, ready to change. Drawings are never edited in place, so sharing
   *  this one is safe: a change to either sling makes a new drawing. */
  const copySling = (i: number) => {
    set("slings", [...data.slings, { ...data.slings[i]! }]);
    setSel(data.slings.length);
  };
  const removeSling = async (i: number) => {
    const s = data.slings[i]!;
    const hasWork = !!s.drawing || s.description.trim() !== "" || s.quantity.trim() !== "";
    if (hasWork && !(await confirm({ title: `Remove Sling ${slingLetter(i)}?`, body: "Its drawing, printed line and quantity are removed from this FW. Saved versions keep them.", confirm: "Remove", danger: true }))) return;
    set("slings", data.slings.filter((_, j) => j !== i));
    setSel((n) => (n >= i ? Math.max(0, n - 1) : n));
  };

  /** Delete FW (top bar): for good, with every saved version (ADR 0003), so it asks first and names what goes. */
  const deleteFw = async () => {
    if (!fw) return;
    const name = fw.data.doNo ? `D/O ${fw.data.doNo}` : `FW-${fw.id}`;
    const ok = await confirm({
      title: `Delete ${name}?`,
      body: `${name}${fw.data.customer ? ` (${fw.data.customer})` : ""} and all its saved versions are deleted for good${dirty ? ", along with your unsaved changes" : ""}. This can't be undone.`,
      confirm: "Delete for good", cancel: "Keep it", danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.remove(fw.id);
      onUnsavedChange(null); // nothing left to save: leave without asking
      onBack();
    } catch {
      setActionError(`Couldn't delete ${name}. Check the connection and try again.`);
      setBusy(false);
    }
  };

  /** Runs Save or Revert. A failure keeps everything on screen as it was and says so (`failed`). If someone saved a
   *  newer version since this one was opened, nothing is saved and `onNewer` gets that version. */
  const run = async (fn: () => Promise<FwDetail>, failed: string, onNewer: (latest: FwDetail) => void) => {
    setBusy(true);
    try {
      const d = await fn();
      load(d);
      setActionError(null);
      onSaved(d.id);
      return d;
    } catch (e) {
      const latest = fw && e instanceof Error && e.message.startsWith("409") ? await api.get(fw.id).catch(() => null) : null;
      if (latest) { setActionError(null); onNewer(latest); }
      else setActionError(failed);
      return null;
    } finally {
      setBusy(false);
    }
  };
  /** `base`: the version the changes go on top of; the one that was opened, unless someone's newer one was seen first. */
  const save = async (base = fw?.currentVersion ?? 0) => {
    const d = await run(() => (fw ? api.save(fw.id, data, base) : api.create(data)),
      `Couldn't ${fw ? "save" : "create the FW"}. Your changes are still here: check the connection and press ${fw ? "Save" : "Create FW"} again.`, setNewer);
    if (d) setSavedAs(d.currentVersion);
  };
  const revert = async (v: number) => {
    if (!fw) return;
    const ok = await confirm({ title: `Revert to version ${v}?`, body: "This saves version " + v + " again as the newest version. Nothing is deleted: your current version stays in the history.", confirm: "Revert" });
    if (ok) void run(() => api.revert(fw.id, v, fw.currentVersion), `Couldn't go back to version ${v}. Nothing changed: check the connection and try again.`,
      // nothing here is unsaved (Revert waits for that), so the newer version can simply be shown
      (latest) => { load(latest); setActionError(`Version ${latest.currentVersion} was saved on another screen, so nothing was reverted. It's shown here now. If you still want version ${v}, revert again.`); });
  };
  const takeNewer = async () => {
    if (!newer) return;
    if (await confirm({ title: "Discard your changes?", body: `Version ${newer.currentVersion} opens here, and the changes you haven't saved are lost.`, confirm: "Discard changes", cancel: "Keep editing", danger: true })) load(newer);
  };

  if (loadError) {
    return (
      <>
        <AppTopbar onHome={onBack} />
        <main className="page">
          {loadError === "missing" ? (<>
            <h1>FW-{id} not found</h1>
            <p className="muted">This link doesn't match any FW. It may have been mistyped.</p>
            <Button variant="primary" icon="back" onClick={onBack}>All FWs</Button>
          </>) : (<>
            <h1>FW-{id} couldn't be opened</h1>
            <p className="muted">The server didn't answer. Check the connection and try again.</p>
            <div className="row">
              <Button variant="primary" onClick={() => setLoadAttempt((n) => n + 1)}>Try again</Button>
              <Button icon="back" onClick={onBack}>All FWs</Button>
            </div>
          </>)}
        </main>
      </>
    );
  }

  // The History button's panel: every saved version, newest first, each with Revert. (Duplicate is on the FW list.)
  const history = fw && (<>
    {(<>
      <p className="menu-label">Version history ({fw.versions.length})</p>
      {dirty && fw.versions.length > 1 && <p className="menu-hint">Save or discard your changes before going back to an older version.</p>}
      <ol className="history-list">
        {fw.versions.map((v) => (
          <li key={v.version} className={v.version === fw.currentVersion ? "current" : ""}>
            <div><strong>v{v.version}</strong> · {fmtStamp(v.savedAt)}</div>
            <div className="muted">{v.note}</div>
            {v.printedAt && <div className="history-list__printed"><Icon name="print" size={14} />Printed {fmtStamp(v.printedAt)}</div>}
            {v.version !== fw.currentVersion && (
              <Button variant="quiet" disabled={busy || dirty} onClick={() => void revert(v.version)}>Revert to this</Button>
            )}
          </li>
        ))}
      </ol>
    </>)}
  </>);

  const newerNote = fw && newer && (
    <NewerNote opened={fw.currentVersion} newer={newer} busy={busy} onSave={() => void save(newer.currentVersion)} onDiscard={() => void takeNewer()} />
  );

  // Something other than a sling's drawing crashed. This editor still holds the FW, so it can be saved from here (#93).
  const cantShow = (retry: () => void) => (
    <main className="page no-print">
      <h1>This FW can't be shown</h1>
      <p role="alert">{dirty ? "Something went wrong, but your changes are still here. Save them, then try again." : "Something went wrong. Nothing is lost: the saved FW is as it was."}</p>
      {actionError && <p className="ui-note ui-note--warn action-error" role="alert"><Icon name="warn" /><span>{actionError}</span></p>}
      {newerNote}
      <div className="row">
        {dirty && <Button variant="primary" icon="save" disabled={busy} onClick={() => void save()}>{fw ? "Save" : "Create FW"}</Button>}
        <Button onClick={retry}>Try again</Button>
        <Button icon="back" disabled={busy} onClick={onBack}>All FWs</Button>
      </div>
    </main>
  );

  return (
    <ErrorBoundary fallback={cantShow}>
    <FwBar data={data} set={set} saved={!!fw} meta={fw ? `FW-${fw.id} · version ${fw.currentVersion}` : null}
      onHome={onBack} unsaved={dirty} history={history} savedAs={savedAs} onDelete={fw ? () => void deleteFw() : undefined}
      onPrint={fw ? () => window.print() : undefined} printBlocked={dirty}
      busy={busy} onSave={() => void save()} />
    <main className="page editor">
      {actionError && <p className="ui-note ui-note--warn action-error no-print" role="alert"><Icon name="warn" /><span>{actionError}</span></p>}
      {newerNote}
      {fw && <PrintedNote fw={fw} dirty={dirty} />}
      <BeforePrintNotes data={data} quiet={(!fw || dirty) && !printTried} before={fw && dirty ? fw.data : null} />
      <div className="layout no-print">
        <section className="sheet">
          <div className="body">
            <div className="drawing">
              {data.slings.map((s, i) => (
                <SlingSlot key={i} i={i} sling={s} active={i === cur} onDraft={setSlingDraft} onField={setSling}
                  keepWith={dirty ? (fw ? "Save" : "Create FW") : null} />
              ))}
            </div>
          </div>

          <SlingStrip slings={data.slings} current={cur} onSelect={setSel} onAdd={addSling} onCopy={copySling} onRemove={(i) => void removeSling(i)} />
        </section>

      </div>
      {printing && <FwPrint data={data} fwLabel={`${fw ? `FW-${fw.id} · version ${fw.currentVersion}${dirty ? " with unsaved changes" : ""}` : "New FW, not saved"} · printed ${fmtStamp(printing)}`} />}
    </main>
    </ErrorBoundary>
  );
}

/** One sling in the editor. Every sling stays mounted (switching keeps where you were in it), but typing in one, or in
 *  the FW's own fields, redraws only what changed. `keepWith`: the button that keeps unsaved work, if there is any. */
const SlingSlot = memo(function SlingSlot({ i, sling, active, onDraft, onField, keepWith }: {
  i: number; sling: FwData["slings"][number]; active: boolean; keepWith: string | null;
  onDraft: (i: number, next: FwData["slings"][number]) => void;
  onField: (i: number, k: "description" | "quantity", v: string) => void;
}) {
  return (
    <div className={`sling${active ? " is-active" : ""}`}>
      <ErrorBoundary resetOn={sling} fallback={(retry) => (
        <div className="ui-note ui-note--warn action-error" role="alert">
          <Icon name="warn" />
          <span>Sling {slingLetter(i)} can't be shown.{keepWith && ` Your work is still here: press ${keepWith} to keep it.`}</span>
          <Button onClick={retry}>Try again</Button>
        </div>
      )}>
        <SlingEditor label={`Sling ${slingLetter(i)}`} sling={sling} active={active} onChange={(next) => onDraft(i, next)}>
          <PrintedLine sling={sling} onDescription={(v) => onField(i, "description", v)} onQuantity={(v) => onField(i, "quantity", v)} />
        </SlingEditor>
      </ErrorBoundary>
    </div>
  );
});

/** The paper in the workshop is out of date: the printed version is being changed, or a newer version was saved
 *  since. A reminder only: it never blocks saving or printing. While the paper is right it says that instead, in the
 *  same place, so the first edit changes the line and doesn't push the sling down. */
export function PrintedNote({ fw, dirty }: { fw: FwDetail; dirty: boolean }) {
  const last = fw.versions.find((v) => v.printedAt);
  if (!last) return null;
  const text = dirty
    ? `Version ${last.version} was printed. After saving, print again and replace the paper in the workshop.`
    : last.version < fw.currentVersion
      ? `Version ${last.version} was printed. Print version ${fw.currentVersion} and replace the paper in the workshop.`
      : null;
  return <p className={`ui-note ${text ? "ui-note--warn" : "ui-note--suggest"} printed-note no-print`} role="status"><Icon name="print" /><span>{text ?? `Version ${last.version} is printed, and the paper is up to date.`}</span></p>;
}

/** `fw` with the print times in `next`, which was fetched later: only those. Its version stays the one on screen, or a
 *  Save would pass for a change to a newer version that was never seen here. */
const withPrints = (fw: FwDetail, next: FwDetail): FwDetail =>
  ({ ...fw, versions: fw.versions.map((v) => next.versions.find((n) => n.version === v.version) ?? v) });

/** Save found a newer version, saved since this one was opened. Nothing was saved: it says so, and offers every way on. */
function NewerNote({ opened, newer, busy, onSave, onDiscard }: { opened: number; newer: FwDetail; busy: boolean; onSave: () => void; onDiscard: () => void }) {
  const v = newer.currentVersion;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView?.({ block: "nearest" }); }, [newer]);
  return (
    <div ref={ref} className="ui-note ui-note--warn action-error no-print" role="alert">
      <Icon name="warn" />
      <div>
        <p className="newer-note__text"><b>Not saved.</b> Version {v} was saved on another screen ({fmtStamp(newer.updatedAt)}) after you opened version {opened}. Your changes are still here. If you save yours, version {v} stays in the history.</p>
        <div className="row newer-note__ways">
          <a className="ui-btn ui-btn--secondary" href={hrefOf({ kind: "fw", id: newer.id })} target="_blank" rel="noreferrer">See version {v} in a new tab</a>
          <Button disabled={busy} onClick={onSave}>Save mine as version {v + 1}</Button>
          <Button disabled={busy} onClick={onDiscard}>Discard mine, use version {v}</Button>
        </div>
      </div>
    </div>
  );
}

const namesOf = (idx: number[]) => {
  const n = idx.map(slingLetter);
  return n.length === 1 ? `Sling ${n[0]}` : `Slings ${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
};
/** How many details are blank on a sling whose drawing prints. */
const missingOn = (s: FwData["slings"][number]) => {
  const { graph } = printedParts(s);
  return graph ? missingDetails(graph, s.quantity).length : 0;
};

/** What to know before printing, or null: a copy with no D/O No. yet, the slings whose drawing the page leaves out, and
 *  the slings that print with details blank. */
const noDoNoText = (d: FwData) => (d.doNo.trim() ? null : "This FW has no D/O No. yet, so it prints without one.");
const unfinishedText = (d: FwData) => {
  const idx = unfinishedSlings(d.slings);
  return !idx.length ? null : `${namesOf(idx)} ${idx.length === 1 ? "isn't finished, so its drawing" : "aren't finished, so their drawings"} won't print.`;
};
const missingText = (d: FwData) => {
  const idx = d.slings.flatMap((s, i) => (missingOn(s) ? [i] : []));
  return !idx.length ? null : `${namesOf(idx)} ${idx.length === 1 ? "has" : "have"} details missing, and ${idx.length === 1 ? "prints" : "print"} without them.`;
};

/** Under Print: those reminders. They show once the FW is saved, when Print can be used, or after a Ctrl+P. They never
 *  block printing, and never print. `quiet`: say nothing for now; `before`: the saved FW while it is being edited, as a
 *  line that showed for it keeps its room rather than move the sling up. */
function BeforePrintNotes({ data, quiet, before }: { data: FwData; quiet: boolean; before: FwData | null }) {
  return <>{[noDoNoText, unfinishedText, missingText].map((say, i) => (
    <BeforePrintNote key={i} text={say(data)} quiet={quiet} keepRoom={!!before && say(before) !== null} />
  ))}</>;
}
function BeforePrintNote({ text, quiet, keepRoom }: { text: string | null; quiet: boolean; keepRoom: boolean }) {
  if (quiet || !text) return keepRoom ? <p className="ui-note printed-note no-print" style={{ visibility: "hidden" }} aria-hidden="true"><Icon name="warn" /></p> : null;
  return <p className="ui-note ui-note--warn printed-note no-print" role="status"><Icon name="warn" /><span>{text}</span></p>;
}

/** The bottom strip: one short card per sling (letter, status, spec line), plus Add sling. Screen only.
 *  An FW holds up to four slings (they share one A4 page), so Add sling gives way to a message at four. */
/** The sling's printed line. It appears once there is a drawing (Guided writes it on Finish), with an Edit button, and
 *  says whether it prints: the line Guided wrote doesn't (#95). Quantity is set on the Materials list, not here. A
 *  sling that only has typed text (no drawing) keeps both fields so that text stays editable. */
function PrintedLine({ sling, onDescription, onQuantity }: { sling: FwData["slings"][number]; onDescription: (v: string) => void; onQuantity: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const textOnly = !sling.drawing;
  if (textOnly && !sling.description.trim() && !sling.quantity.trim()) return null;
  const desc = sling.description.trim();
  const qty = sling.quantity.trim();
  const writing = editing || !desc;
  const { graph, text } = printedParts(sling);
  return (
    <div className="panel__section printed-line">
      <h3 className="panel__label no-print">{text ? "Printed line" : "Line, not printed"}</h3>
      {writing ? (
        <div className="printed-line__edit">
          <textarea aria-label="Printed line" aria-describedby="printed-line-hint" value={sling.description} autoFocus={editing}
            onChange={(e) => onDescription(e.target.value)} placeholder="e.g. Tag in red, pack each set separately" />
          {editing && desc && <Button onClick={() => setEditing(false)}>Done</Button>}
        </div>
      ) : (
        <div className="printed-line__view">
          <p className="printed-line__text">{desc}{qty && <> – <b>Qty:</b> {qty}</>}</p>
          <Button variant="quiet" icon="edit" onClick={() => setEditing(true)}>Edit</Button>
        </div>
      )}
      <p className="printed-line__hint muted" id="printed-line-hint">
        {!text && !graph ? "No drawing prints for this sling yet. Write here what to build, and it prints."
          : !text ? "Not printed: the FW has the drawing, its heading and the quantity. Write here anything the drawing doesn’t show, and it prints."
          : graph ? "Prints above the drawing on the FW, under the heading." : "Prints on the FW."}
      </p>
      {textOnly && <label className="qty">Qty <input value={sling.quantity} onChange={(e) => onQuantity(e.target.value)} placeholder="2 lengths" /></label>}
    </div>
  );
}

/** A drawn sling's card: only what tells slings apart at a glance (size, legs, length, then quantity), big enough to read.
 *  The full line, with construction or grade, is in its title. */
function CardFacts({ drawing, quantity }: { drawing: NonNullable<FwData["slings"][number]["drawing"]>; quantity: string }) {
  const legs = drawing.graph.legs;
  const size = legs[0]?.rope.size;
  const lens = [...new Set(legs.map((l) => l.length).filter(Boolean))];
  const q = quantity.trim();
  const n = legs.length;
  const facts = [size ? `${size}mm` : "", `${n}-leg`, lens.length ? `${lens.join(" / ")} m` : ""].filter(Boolean).join(" · ");
  return (
    <span className="sling-card__facts">
      <span className="sling-card__fact"><span className="sling-card__main">{facts}</span>{q && <span className="sling-card__qty">{facts ? " · " : ""}{/^\d/.test(q) ? `×${q}` : q}</span>}</span>
    </span>
  );
}

export function SlingStrip({ slings, current, onSelect, onAdd, onCopy, onRemove }: { slings: FwData["slings"]; current: number; onSelect: (i: number) => void; onAdd: () => void; onCopy: (i: number) => void; onRemove: (i: number) => void }) {
  return (
    <nav className="sling-strip no-print" aria-labelledby="sling-strip-label">
      <p className="sling-strip__label" id="sling-strip-label">Slings on this FW <span>{slings.length} {slings.length === 1 ? "sling" : "slings"}</span></p>
      <div className="sling-strip__row">
      {slings.map((s, i) => {
        const status = s.drawing?.finished ? "Drawn" : s.drawing ? "In progress" : "Not drawn";
        const missing = status === "Drawn" ? missingOn(s) : 0;
        const line = s.drawing?.finished ? drawingStamps(s.drawing, s.quantity).join(" · ") : s.description.trim() || (s.drawing ? (s.drawing.source === "custom" ? "Drawing in Custom" : "Answering questions") : "No details yet");
        // the same Wire / Chain tag as the sling's header, once it's drawn
        const item = s.drawing?.finished ? s.drawing.graph.legs[0]?.rope.material ?? null : null;
        return (
          <div key={i} className="sling-slot">
          <button type="button" className={`sling-card${i === current ? " is-on" : ""}`} aria-current={i === current ? "true" : undefined} onClick={() => onSelect(i)}>
            <span className="sling-card__head">
              <span className="sling-card__name">Sling {slingLetter(i)}</span>
              {item && <span className={`sling-card__item is-${item}`}>{item === "chain" ? "Chain" : "Wire"}</span>}
              {/* a finished sling needs no word: only what's still to do is called out */}
              {status !== "Drawn" && <span className={`sling-card__status is-${status === "In progress" ? "wip" : "none"}`}>{status}</span>}
              {missing > 0 && <span className="sling-card__status is-wip">{missing} missing</span>}
            </span>
            {s.drawing?.finished && s.drawing.graph.legs.length
              ? <span className="sling-card__line" title={line}><CardFacts drawing={s.drawing} quantity={s.quantity} /></span>
              : <span className="sling-card__line" title={line}>{line}</span>}
          </button>
          {/* only on the sling on screen, so it's plain which one goes; an FW keeps at least one sling.
              Deleting the whole FW is in the top bar. */}
          {i === current && slings.length > 1 && (
            <button type="button" className="sling-card__bin" aria-label={`Remove Sling ${slingLetter(i)}`} title={`Remove Sling ${slingLetter(i)}`} onClick={() => onRemove(i)}><Icon name="trash" /></button>
          )}
          </div>
        );
      })}
      {/* an FW holds up to 4 slings: at 4, Copy and Add sling just go. Copy names the sling on screen, and waits until
          it has a drawing worth copying (Guided's half-answered questions aren't). */}
      {slings.length < MAX_SLINGS && slings[current] && printedParts(slings[current]).graph && (
        <button type="button" className="sling-card sling-card--add sling-card--copy" aria-label={`Copy Sling ${slingLetter(current)}`} title={`Copy Sling ${slingLetter(current)}`} onClick={() => onCopy(current)}><Icon name="copy" />Copy<span className="sling-card__which">Sling {slingLetter(current)}</span></button>
      )}
      {slings.length < MAX_SLINGS && <button type="button" className="sling-card sling-card--add" onClick={onAdd}><Icon name="plus" />Add sling</button>}
      </div>
    </nav>
  );
}
