import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { DrawingPrototype, PrototypeSwitcher } from "./prototype-drawing";
import { emptyFw, TEST_TICKS, type FwData, type FwDetail, type FwSummary } from "../shared/fw";

const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });


const Icon = {
  back: () => <svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 L7 10 L12.5 15.5" /></svg>,
  plus: () => <svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>,
};

type View = { kind: "list" } | { kind: "new" } | { kind: "fw"; id: number };

export function App() {
  const [view, setView] = useState<View>({ kind: "list" });
  return (
    <div className="app">
      <header className="topbar no-print">
        <button className="brand" onClick={() => setView({ kind: "list" })}>
          <span className="brand__mark" aria-hidden="true">C&amp;C</span>
          <span className="brand__name">Fabrication Worksheets</span>
        </button>
        <span className="staging">Staging · made-up data</span>
      </header>
      {view.kind === "list" && <FwList onOpen={(id) => setView({ kind: "fw", id })} onNew={() => setView({ kind: "new" })} />}
      {view.kind === "new" && <FwEditor key="new" onSaved={(id) => setView({ kind: "fw", id })} onBack={() => setView({ kind: "list" })} />}
      {view.kind === "fw" && (
        <FwEditor key={view.id} id={view.id} onSaved={(id) => setView({ kind: "fw", id })} onBack={() => setView({ kind: "list" })} />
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
        <button className="primary" onClick={onNew}><Icon.plus />New FW</button>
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
                <td><button className="link do-no" onClick={() => onOpen(r.id)}>{r.doNo || "(no D/O No.)"}</button></td>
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

function FwEditor({ id, onSaved, onBack }: { id?: number; onSaved: (id: number) => void; onBack: () => void }) {
  const [fw, setFw] = useState<FwDetail | null>(null);
  const [data, setData] = useState<FwData>(() => emptyFw(today()));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback((d: FwDetail) => {
    setFw(d);
    setData(d.data);
    setDirty(false);
  }, []);
  useEffect(() => {
    if (id !== undefined) void api.get(id).then(load);
  }, [id, load]);

  const set = <K extends keyof FwData>(k: K, v: FwData[K]) => {
    setData((d) => ({ ...d, [k]: v }));
    setDirty(true);
  };
  const setSling = (i: number, k: "description" | "quantity", v: string) => {
    setData((d) => ({ ...d, slings: d.slings.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));
    setDirty(true);
  };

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
  const revert = (v: number) => {
    if (fw && confirm(`Revert to version ${v}? Your current version stays in the history.`)) void run(() => api.revert(fw.id, v));
  };

  return (
    <main className="page editor">
      {(import.meta.env.DEV || new URLSearchParams(location.search).has("variant")) && <PrototypeSwitcher />}
      <div className="row between no-print editor-bar">
        <div className="fw-head">
          <button className="link back" onClick={onBack}><Icon.back />All FWs</button>
          <h1>{data.doNo ? <>D/O {data.doNo}</> : fw ? "No D/O No." : "New FW"}{data.customer && <span className="fw-head__cust">{data.customer}</span>}</h1>
          {fw && <span className="fw-head__ver">FW-{fw.id} · version {fw.currentVersion}</span>}
        </div>
        <div className="row">
          {dirty && <span className="muted">Unsaved changes</span>}
          {fw && (
            <details className="history no-print">
              <summary><svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5l3 2" /></svg>History <span className="muted">({fw.versions.length})</span></summary>
              <ol>
                {fw.versions.map((v) => (
                  <li key={v.version} className={v.version === fw.currentVersion ? "current" : ""}>
                    <div><strong>v{v.version}</strong> · {fmtStamp(v.savedAt)}</div>
                    <div className="muted">{v.note}</div>
                    {v.version !== fw.currentVersion && (
                      <button className="link" disabled={busy} onClick={() => revert(v.version)}>Revert to this</button>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {fw && <button disabled={busy || dirty} onClick={() => void run(() => api.duplicate(fw.id))}>Duplicate</button>}
          <button disabled={dirty || !fw} onClick={() => window.print()} title={dirty ? "Save before printing" : undefined}>Print</button>
          <button className="primary" disabled={!canSave || busy} onClick={() => void save()}>
            {fw ? "Save" : "Create FW"}
          </button>
        </div>
      </div>

      <div className="layout">
        <section className="sheet">
          <h2 className="company paper-only">C &amp; C International Trading Pte Ltd</h2>
          <div className="row between sheet-title paper-only">
            <strong>Internal Fabrication Worksheet</strong>
            <strong>{fw ? `FW-${fw.id} · v${fw.currentVersion}` : "New FW"}</strong>
          </div>
          <div className="grid header">
            <Field label="Date"><input type="date" value={data.date} onChange={(e) => set("date", e.target.value)} /><span className="print-only">{fmtDate(data.date)}</span></Field>
            <Field label="D/O No."><input value={data.doNo} onChange={(e) => set("doNo", e.target.value)} placeholder="09/0974" /></Field>
            <Field label="Customer"><input value={data.customer} onChange={(e) => set("customer", e.target.value)} /></Field>
            <Field label="Required by">
              <input type="date" value={data.requiredBy} onChange={(e) => set("requiredBy", e.target.value)} />
              <input type="time" value={data.requiredTime} onChange={(e) => set("requiredTime", e.target.value)} />
              <span className="print-only">{fmtDate(data.requiredBy)} {data.requiredTime}</span>
            </Field>
          </div>

          <div className="ticks">
            {TEST_TICKS.map((t) => (
              <label key={t.key} className={data.ticks[t.key] ? "is-on" : ""}>
                {t.label}
                <input type="checkbox" checked={data.ticks[t.key]} onChange={(e) => set("ticks", { ...data.ticks, [t.key]: e.target.checked })} />
              </label>
            ))}
          </div>

          <div className="body">
            <div className="drawing">
              {data.slings.map((s, i) => (
                <div key={i} className="sling">
                  <DrawingPrototype label={`Sling ${String.fromCharCode(65 + i)}`} qty={s.quantity} onQty={(q) => setSling(i, "quantity", q)} onDescribe={(t) => setSling(i, "description", t)} />
                  <label className="desc">
                    <span className="desc__label no-print">Description <span className="muted">(prints on the FW)</span></span>
                    <textarea value={s.description} onChange={(e) => setSling(i, "description", e.target.value)} placeholder="Describe the sling: size, construction, terminations, length" />
                  </label>
                  <label className="qty">Qty <input value={s.quantity} onChange={(e) => setSling(i, "quantity", e.target.value)} placeholder="2 lengths" /></label>
                  {data.slings.length > 1 && (
                    <button className="link no-print" onClick={() => set("slings", data.slings.filter((_, j) => j !== i))}>Remove sling</button>
                  )}
                </div>
              ))}
              <button className="link no-print add-sling" onClick={() => set("slings", [...data.slings, { description: "", quantity: "" }])}><Icon.plus />Add sling</button>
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

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`field${className ? ` ${className}` : ""}`}>
      <span className="label">{label}:</span>
      <span className="value">{children}</span>
    </label>
  );
}
