import { useCallback, useEffect, useId, useRef, useState } from "react";
import { api } from "./api";
import { Button, ToggleChip } from "./ui/controls";
import { SlingEditor } from "./sling/SlingEditor";
import { DateField, PopoverButton, TimeInput, useConfirm } from "./ui/aria";
import { UiKit } from "./ui/UiKit";
import { Icon } from "./ui/Icon";
import { emptyFw, TEST_TICKS, type FwData, type FwDetail, type FwSummary, type SlingDraft } from "../shared/fw";
import { description as guidedDescription } from "../shared/sling";

const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
/** "14:30" to "2:30 pm", as the time field shows it. */
const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return t;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });


type View = { kind: "list" } | { kind: "new" } | { kind: "fw"; id: number };

export function App() {
  const [view, setView] = useState<View>({ kind: "list" });
  const confirm = useConfirm();
  /** Set by the open editor; leaving with unsaved changes asks first. */
  const unsaved = useRef(false);
  const goList = async () => {
    if (unsaved.current) {
      const ok = await confirm({
        title: "Leave without saving?",
        body: "Your changes to this FW are not saved. If you leave now, they are lost.",
        confirm: "Leave without saving",
        cancel: "Keep editing",
        danger: true,
      });
      if (!ok) return;
    }
    unsaved.current = false;
    setView({ kind: "list" });
  };
  const onDirty = (d: boolean) => { unsaved.current = d; };
  // Component catalogue for development: /?ui
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("ui")) return <UiKit />;
  return (
    <div className="app">
      <header className="topbar no-print">
        <button className="brand" aria-label="Fabrication Worksheets: all FWs" onClick={() => void goList()}>
          <span className="brand__mark" aria-hidden="true">C&amp;C</span>
          <span className="brand__name">Fabrication Worksheets</span>
        </button>
        <span className="staging">Staging · made-up data</span>
      </header>
      {view.kind === "list" && <FwList onOpen={(id) => setView({ kind: "fw", id })} onNew={() => setView({ kind: "new" })} />}
      {view.kind === "new" && <FwEditor key="new" onSaved={(id) => setView({ kind: "fw", id })} onBack={() => void goList()} onDirty={onDirty} />}
      {view.kind === "fw" && (
        <FwEditor key={view.id} id={view.id} onSaved={(id) => setView({ kind: "fw", id })} onBack={() => void goList()} onDirty={onDirty} />
      )}
    </div>
  );
}

function FwList({ onOpen, onNew }: { onOpen: (id: number) => void; onNew: () => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<FwSummary[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => void api.list(q).then(setRows), 150);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <main className="page">
      <div className="row between list-head">
        <h1>Fabrication Worksheets</h1>
        <Button variant="primary" icon="plus" onClick={onNew}>New FW</Button>
      </div>
      <input className="search" placeholder="Search D/O No. or customer" value={q} onChange={(e) => setQ(e.target.value)} />
      {rows === null ? null : rows.length === 0 ? (
        <p className="muted">{q ? `No FWs match "${q}".` : "No FWs yet."}</p>
      ) : (
        <table className="list">
          <thead>
            <tr><th>D/O No.</th><th>Customer</th><th>Version</th><th>Last saved</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => onOpen(r.id)}>
                <td><Button variant="quiet" className="do-no" onClick={() => onOpen(r.id)}>{r.doNo || "(no D/O No.)"}</Button></td>
                <td>{r.customer}</td>
                <td>v{r.currentVersion}</td>
                <td>{fmtStamp(r.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

function FwEditor({ id, onSaved, onBack, onDirty }: { id?: number; onSaved: (id: number) => void; onBack: () => void; onDirty: (dirty: boolean) => void }) {
  const [fw, setFw] = useState<FwDetail | null>(null);
  const [data, setData] = useState<FwData>(() => emptyFw(today()));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();

  /** The FW details (date, D/O No., customer, required by, ticks) fold to one line once D/O No. and Customer are in.
   *  A new FW opens with them showing; an FW that has both opens folded. Screen only: they always print. */
  const [detailsOpen, setDetailsOpen] = useState(id === undefined);
  const load = useCallback((d: FwDetail) => {
    setFw(d);
    setData(d.data);
    setDirty(false);
    setDetailsOpen((open) => open && !(d.data.doNo.trim() && d.data.customer.trim()));
  }, []);
  useEffect(() => {
    if (id !== undefined) void api.get(id).then(load);
  }, [id, load]);

  const set = <K extends keyof FwData>(k: K, v: FwData[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };
  const setSlingDraft = (i: number, next: FwData["slings"][number]) => {
    // Starting to draw (Guided picked) folds the details away, once they can be folded.
    if (!data.slings[i]?.drawing && next.drawing && data.doNo.trim() && data.customer.trim()) setDetailsOpen(false);
    setData((d) => ({ ...d, slings: d.slings.map((s, j) => (j === i ? next : s)) }));
    setDirty(true);
  };
  /** Which sling's description is open for editing on screen. */
  const [editingDesc, setEditingDesc] = useState<number | null>(null);
  const setSling = (i: number, k: "description" | "quantity", v: string) => {
    setData((d) => ({ ...d, slings: d.slings.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));
    setDirty(true);
  };

  /** One sling on screen at a time; every sling still prints. */
  const [active, setActive] = useState(0);
  const cur = Math.min(active, data.slings.length - 1);
  const removeSling = async (i: number) => {
    const s = data.slings[i]!;
    if (s.drawing || s.description.trim()) {
      const ok = await confirm({ title: `Remove Sling ${letter(i)}?`, body: "Its drawing and description are removed from this FW. Earlier saved versions keep them.", confirm: "Remove sling", danger: true });
      if (!ok) return;
    }
    set("slings", data.slings.filter((_, j) => j !== i));
    setActive(Math.max(0, i - 1));
  };

  // Tell the app (for "Leave without saving?") and the browser (closing the tab) about unsaved changes.
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);

  const missing = [!data.doNo.trim() && "D/O No.", !data.customer.trim() && "Customer"].filter(Boolean) as string[];
  const canFold = missing.length === 0;
  const folded = !detailsOpen && canFold;
  /** Why Save or Print can't be used right now, said in words beside the buttons. */
  const status = missing.length && (dirty || !fw)
    ? `Fill in ${missing.join(" and ")} to ${fw ? "save" : "create the FW"}.`
    : dirty ? "Unsaved changes. Save before printing." : "";

  const canSave = dirty && data.doNo.trim() !== "" && data.customer.trim() !== "";
  const run = async (fn: () => Promise<FwDetail>) => {
    setBusy(true);
    try {
      const d = await fn();
      load(d);
      onSaved(d.id);
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(() => (fw ? api.save(fw.id, data) : api.create(data)));
  const revert = async (v: number) => {
    if (!fw) return;
    const ok = await confirm({ title: `Revert to version ${v}?`, body: "This saves version " + v + " again as the newest version. Nothing is deleted: your current version stays in the history.", confirm: "Revert" });
    if (ok) void run(() => api.revert(fw.id, v));
  };

  return (
    <main className="page editor">
      <div className="row between no-print editor-bar">
        <div className="fw-head">
          <Button variant="quiet" icon="back" className="back" onClick={onBack}>All FWs</Button>
          <h1>{data.doNo ? <>D/O {data.doNo}</> : fw ? "No D/O No." : "New FW"}{data.customer && <span className="fw-head__cust">{data.customer}</span>}</h1>
          {fw && <span className="fw-head__ver">FW-{fw.id} · version {fw.currentVersion}</span>}
        </div>
        <div className="row">
          <span id="fw-status" className={`fw-status${missing.length && (dirty || !fw) ? " fw-status--need" : ""}`} role="status">{status}</span>
          {fw && (
            <PopoverButton label="History" icon="history" count={fw.versions.length} panelLabel="Version history">
              <ol className="history-list">
                {fw.versions.map((v) => (
                  <li key={v.version} className={v.version === fw.currentVersion ? "current" : ""}>
                    <div><strong>v{v.version}</strong> · {fmtStamp(v.savedAt)}</div>
                    <div className="muted">{v.note}</div>
                    {v.version !== fw.currentVersion && (
                      <Button variant="quiet" disabled={busy} onClick={() => void revert(v.version)}>Revert to this</Button>
                    )}
                  </li>
                ))}
              </ol>
            </PopoverButton>
          )}
          {fw && <Button disabled={busy || dirty} aria-describedby="fw-status" onClick={() => void run(() => api.duplicate(fw.id))}>Duplicate</Button>}
          <Button disabled={dirty || !fw} aria-describedby="fw-status" onClick={() => window.print()}>Print</Button>
          <Button variant="primary" disabled={!canSave || busy} aria-describedby="fw-status" onClick={() => void save()}>
            {fw ? "Save" : "Create FW"}
          </Button>
        </div>
      </div>

      <div className="layout">
        <section className="sheet">
          <h2 className="company paper-only">C &amp; C International Trading Pte Ltd</h2>
          <div className="row between sheet-title paper-only">
            <strong>Internal Fabrication Worksheet</strong>
            <strong>{fw ? `FW-${fw.id} · v${fw.currentVersion}` : "New FW"}</strong>
          </div>
          {folded ? (
            <div className="fw-details no-print">
              <p className="fw-details__line">
                <span>Date {fmtDate(data.date) || "not set"}</span>
                <span>Required by {data.requiredBy ? `${fmtDate(data.requiredBy)}${data.requiredTime ? `, ${fmtTime(data.requiredTime)}` : ""}` : "not set"}</span>
                <span>{TEST_TICKS.filter((t) => data.ticks[t.key]).map((t) => t.label).join(", ") || "No tests ticked"}</span>
              </p>
              <Button icon="edit" onClick={() => setDetailsOpen(true)}>Edit details</Button>
            </div>
          ) : fw || canFold ? (
            <div className="fw-details fw-details--open no-print">
              <span className="fw-details__title">FW details</span>
              <Button disabled={!canFold} aria-describedby="fw-status" onClick={() => setDetailsOpen(false)}>Done</Button>
            </div>
          ) : null}
          <div className={`grid header${folded ? " is-folded" : ""}`}>
            <Field label="Date" group><DateField className="no-print" label="Date" value={data.date} onChange={(v) => set("date", v)} /><span className="print-only">{fmtDate(data.date)}</span></Field>
            <Field label="D/O No." required><input aria-required="true" value={data.doNo} onChange={(e) => set("doNo", e.target.value)} placeholder="09/0974" /></Field>
            <Field label="Customer" required><input aria-required="true" value={data.customer} onChange={(e) => set("customer", e.target.value)} /></Field>
            <Field label="Required by" group>
              <DateField className="no-print" label="Required by date" value={data.requiredBy} onChange={(v) => set("requiredBy", v)} />
              <TimeInput className="no-print" label="Required by time" value={data.requiredTime} onChange={(v) => set("requiredTime", v)} />
              <span className="print-only">{fmtDate(data.requiredBy)} {data.requiredTime}</span>
            </Field>
          </div>

          <div className={`ticks${folded ? " is-folded" : ""}`}>
            {TEST_TICKS.map((t) => (
              <ToggleChip key={t.key} label={t.label} checked={data.ticks[t.key]} onChange={(on) => set("ticks", { ...data.ticks, [t.key]: on })} />
            ))}
          </div>

          <SlingTabs slings={data.slings} active={cur} onPick={setActive}
            onAdd={data.slings.length < 4 ? () => { set("slings", [...data.slings, { description: "", quantity: "" }]); setActive(data.slings.length); } : undefined} />

          <div className="body">
            <div className="drawing">
              {data.slings.map((s, i) => (
                <div key={i} id={`sling-panel-${i}`} role="tabpanel" aria-labelledby={`sling-tab-${i}`} className={`sling${i === cur ? "" : " sling--off"}`}>
                  <SlingEditor label={`Sling ${letter(i)}`} sling={s} active={i === cur} onChange={(next) => setSlingDraft(i, next)}>
                  <DescLine sling={s} editing={editingDesc === i} onEdit={(on) => setEditingDesc(on ? i : null)} />
                  <label className={`desc${editingDesc === i ? "" : " is-closed"}`}>
                    <span className="desc__label no-print">Description <span className="muted">(prints on the FW)</span></span>
                    <textarea value={s.description} onChange={(e) => setSling(i, "description", e.target.value)} placeholder="Describe the sling: size, construction, terminations, length"
                      autoFocus={editingDesc === i} />
                    {/* a textarea doesn't grow on paper, so the description prints as text */}
                    <span className="paper-only desc__print">{s.description}</span>
                  </label>
                  <label className="qty">Qty <input value={s.quantity} onChange={(e) => setSling(i, "quantity", e.target.value)} placeholder="2 lengths" /><span className="paper-only qty__print">{s.quantity}</span></label>
                  {data.slings.length > 1 && (
                    <Button variant="quiet" className="no-print remove-sling" onClick={() => void removeSling(i)}>Remove sling {letter(i)}</Button>
                  )}
                  </SlingEditor>
                </div>
              ))}
            </div>
            <div className="qc paper-only"><strong>QC</strong><span>Item / Size</span><span>Quantity / Others</span></div>
          </div>

          <div className="grid footer">
            <Field label="Requestor"><input value={data.requestor} onChange={(e) => set("requestor", e.target.value)} /></Field>
            <Field label="Approving Manager*" className="paper-only"><span /></Field>
          </div>
          <p className="note paper-only">*Must see Manager's signature before start work, 必须看到有经理的签名才可以始工.</p>
        </section>

      </div>
    </main>
  );
}

const letter = (i: number) => String.fromCharCode(65 + i);

/** The description on screen as one line, "Prints as: ...", with Edit. The text box itself still prints.
 *  Hidden while Guided questions are open (see sling.css). */
function DescLine({ sling, editing, onEdit }: { sling: SlingDraft; editing: boolean; onEdit: (on: boolean) => void }) {
  const text = sling.description.trim();
  const spec = sling.drawing?.finished ? sling.drawing.spec : undefined;
  const edited = !!text && !!spec && sling.drawing?.source === "guided" && sling.description !== guidedDescription(spec);
  if (editing) {
    return <div className="desc-line no-print"><span className="desc-line__label">Description</span><Button className="desc-line__btn" onClick={() => onEdit(false)}>Done</Button></div>;
  }
  if (!text && !sling.drawing?.finished) return null;
  return (
    <p className="desc-line no-print">
      <span className="desc-line__label">Prints as:</span>
      <span className={text ? "desc-line__text" : "desc-line__text muted"}>{text || "No description"}</span>
      {edited && <span className="muted">(edited)</span>}
      <Button variant="quiet" className="desc-line__btn" onClick={() => onEdit(true)}>{text ? "Edit" : "Add"}</Button>
    </p>
  );
}

/** Switches which sling is on screen. Screen only: the printed FW lists every sling. */
function SlingTabs({ slings, active, onPick, onAdd }: { slings: SlingDraft[]; active: number; onPick: (i: number) => void; onAdd?: () => void }) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? slings.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const n = (to + slings.length) % slings.length;
    onPick(n);
    document.getElementById(`sling-tab-${n}`)?.focus();
  };
  return (
    <div className="sling-tabs no-print">
      <div role="tablist" aria-label="Slings" className="sling-tabs__list">
        {slings.map((s, i) => (
          <button key={i} id={`sling-tab-${i}`} type="button" role="tab" aria-selected={i === active} aria-controls={`sling-panel-${i}`}
            tabIndex={i === active ? 0 : -1} className="sling-tab" onClick={() => onPick(i)} onKeyDown={(e) => move(e, i)}>
            <span className="sling-tab__name">Sling {letter(i)}</span>
            {s.drawing?.finished && <><Icon name="check" size={18} /><span className="sr-only">, drawn</span></>}
          </button>
        ))}
      </div>
      {onAdd
        ? <Button variant="quiet" icon="plus" className="sling-tabs__add" onClick={onAdd}>Add sling</Button>
        : <span className="muted sling-tabs__full">4 slings is the most for one FW.</span>}
    </div>
  );
}

/** `group` for fields holding several controls (date + time): a labelled group instead of a <label>,
 *  so clicking the label text doesn't open the calendar. */
function Field({ label, children, className, required, group }: { label: string; children: React.ReactNode; className?: string; required?: boolean; group?: boolean }) {
  const id = useId();
  const Tag = group ? "div" : "label";
  return (
    <Tag className={`field${className ? ` ${className}` : ""}`} {...(group ? { role: "group", "aria-labelledby": id } : {})}>
      <span className="label" id={id}>{label}:{required && <span className="field__req no-print"> required</span>}</span>
      <span className="value">{children}</span>
    </Tag>
  );
}
