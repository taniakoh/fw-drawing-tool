// The FW editor's one bar: it replaces the app top bar on an FW, so the sling workspace gets the height.
// ‹ All FWs (the way out) | the FW title, whose details drop down on hover and pin on click | Print, Save and More.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TEST_TICKS, type FwData } from "../shared/fw";
import { IconPopoverButton } from "./ui/aria";
import { Button, ToggleChip } from "./ui/controls";
import { Icon } from "./ui/Icon";
import { envLabel } from "./env";

type Set = <K extends keyof FwData>(k: K, v: FwData[K]) => void;

const fmt = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
const missing = (d: FwData) => !d.doNo.trim() || !d.customer.trim();

export function FwBar({ data, set, saved, meta, onHome, unsaved, busy, onSave, history, savedAs = null, onPrint, printBlocked = false, onDelete }: {
  data: FwData;
  set: Set;
  /** a saved FW (has an id), as opposed to the blank form */
  saved: boolean;
  /** reference line, e.g. "FW-4 · version 1" */
  meta: string | null;
  onHome: () => void;
  unsaved: boolean;
  /** a save is in flight */
  busy: boolean;
  /** called by Save / Create FW once D/O No. and customer are filled in */
  onSave: () => void;
  /** the History button's panel (saved FWs only): every version, with Revert */
  history: ReactNode;
  /** the version the last Save made, shown for a moment where "Unsaved changes" was */
  savedAs?: number | null;
  /** Print, on a saved FW */
  onPrint?: () => void;
  /** unsaved changes: Print waits for Save (the "Unsaved changes" beside it says why) */
  printBlocked?: boolean;
  /** Delete FW, on a saved FW: the whole worksheet and its versions (a single sling is removed from its card) */
  onDelete?: () => void;
}) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const job = useRef<HTMLDivElement>(null);
  const open = pinned || hover;
  // Save/Create FW was pressed with D/O No. or customer empty: show which, and where.
  const [tried, setTried] = useState(false);
  const [focusField, setFocusField] = useState<"doNo" | "customer" | null>(null);
  const doNoRef = useRef<HTMLInputElement>(null);
  const customerRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focusField) return;
    (focusField === "doNo" ? doNoRef : customerRef).current?.focus();
    setFocusField(null);
  }, [focusField, open]);

  // Pinned: Esc or a click outside closes it. Esc is marked as used, so the same press doesn't also close the FW.
  useEffect(() => {
    if (!pinned) return;
    // closes it all the way, even with the pointer still over it
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); window.clearTimeout(timer.current); setPinned(false); setHover(false); } };
    const onDown = (e: PointerEvent) => { if (job.current && !job.current.contains(e.target as Node)) setPinned(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [pinned]);
  // Opened by hover only: Esc tucks it away too (and isn't also taken as "close the FW").
  useEffect(() => {
    if (pinned || !hover) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); window.clearTimeout(timer.current); setHover(false); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pinned, hover]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Hover opens after a short pause, so crossing the bar on the way to Print or Save doesn't flash the panel over the
  // drawing; leaving waits a moment so the pointer can cross the gap into the panel.
  const enter = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(true), 120); };
  const leave = () => { timer.current = window.setTimeout(() => setHover(false), 200); };
  const close = () => { window.clearTimeout(timer.current); setPinned(false); setHover(false); };

  const title = data.doNo ? `D/O ${data.doNo}` : saved ? "No D/O No." : "New FW";
  const needDoNo = !data.doNo.trim();
  const needCustomer = !data.customer.trim();
  // Never a dead button: with D/O No. or customer missing, Save opens the details at the empty field.
  const submit = () => {
    if (needDoNo || needCustomer) {
      setTried(true);
      setPinned(true);
      setFocusField(needDoNo ? "doNo" : "customer");
      return;
    }
    onSave();
  };
  // Clicking the title pins the details open, ready to type in the first empty needed field; clicking again closes them.
  const toggle = () => {
    if (pinned) { close(); return; }
    setPinned(true);
    if (needDoNo || needCustomer) setFocusField(needDoNo ? "doNo" : "customer");
  };
  const nothingToSave = saved && !unsaved;
  const tests = TEST_TICKS.filter((t) => data.ticks[t.key]).length;

  return (
    <header className="fw-bar no-print">
      {/* the way out, where a back button is expected; it asks first if anything is unsaved, and waits while saving */}
      <button type="button" className="fw-bar__back" onClick={onHome} disabled={busy} title="Back to all FWs (Esc)"><Icon name="back" />All FWs</button>
      <div className="fw-bar__job" ref={job} onMouseEnter={enter} onMouseLeave={leave}>
        <h1 className="fw-bar__h">
          <button type="button" className={`fw-bar__title${open ? " is-open" : ""}`} aria-expanded={open} aria-controls="fw-details" onClick={toggle}>
            <span className="fw-bar__do">{title}</span>
            {data.customer && <span className="fw-bar__cust">{data.customer}</span>}
            <span className="fw-bar__sum">
              {missing(data)
                ? <span className="fw-bar__need">Add {needDoNo && needCustomer ? "D/O No. and customer" : needDoNo ? "D/O No." : "customer"}</span>
                : <>Due {data.requiredBy ? fmt(data.requiredBy).slice(0, 5) : "not set"} · {tests} {tests === 1 ? "test" : "tests"}</>}
            </span>
            <Icon name="chevron" />
          </button>
        </h1>
        {open && (
          <div className="fw-details" id="fw-details" role="group" aria-label="FW details"
            /* using a field keeps hover-opened details open, so they don't vanish mid-typing when the pointer drifts off */
            onFocus={() => setPinned(true)}>
            <div className="fw-details__grid">
              {/* the hint sits outside the label so it describes the field without becoming part of its name */}
              <div className={`fw-details__field${tried && needDoNo ? " is-missing" : ""}`}>
                <label className="fw-details__label"><span>D/O No.</span>
                  <input ref={doNoRef} value={data.doNo} onChange={(e) => set("doNo", e.target.value)} placeholder="e.g. 09/0974"
                    aria-invalid={tried && needDoNo} aria-describedby={tried && needDoNo ? "need-dono" : undefined} />
                </label>
                {tried && needDoNo && <p className="fw-details__need" id="need-dono">Needed to save</p>}
              </div>
              <div className={`fw-details__field${tried && needCustomer ? " is-missing" : ""}`}>
                <label className="fw-details__label"><span>Customer</span>
                  <input ref={customerRef} value={data.customer} onChange={(e) => set("customer", e.target.value)}
                    aria-invalid={tried && needCustomer} aria-describedby={tried && needCustomer ? "need-customer" : undefined} />
                </label>
                {tried && needCustomer && <p className="fw-details__need" id="need-customer">Needed to save</p>}
              </div>
              <label className="fw-details__field"><span>Date</span><input type="date" value={data.date} onChange={(e) => set("date", e.target.value)} /></label>
              <div className="fw-details__field"><span>Required by</span>
                <div className="fw-details__pair">
                  <input type="date" aria-label="Required by date" value={data.requiredBy} onChange={(e) => set("requiredBy", e.target.value)} />
                  <input type="time" aria-label="Required by time" value={data.requiredTime} onChange={(e) => set("requiredTime", e.target.value)} />
                </div>
              </div>
              <div className="fw-details__field fw-details__field--wide"><span>Tests</span>
                <div className="fw-details__tests">
                  {TEST_TICKS.map((t) => (
                    <ToggleChip key={t.key} label={t.label} checked={data.ticks[t.key]} onChange={(on) => set("ticks", { ...data.ticks, [t.key]: on })} />
                  ))}
                </div>
              </div>
              <label className="fw-details__field"><span>Requestor</span><input value={data.requestor} onChange={(e) => set("requestor", e.target.value)} /></label>
            </div>
            <div className="fw-details__foot">
              <span className="muted">{pinned ? "" : "Click the title to keep this open"}</span>
              {pinned && <button type="button" className="ui-btn ui-btn--primary" onClick={close}>Done</button>}
            </div>
          </div>
        )}
      </div>
      {meta && <span className="fw-bar__meta">{meta}</span>}
      <div className="fw-bar__right">
        <span className="staging">{envLabel}</span>
        {unsaved ? <span className="unsaved" role="status">{saved ? <>Unsaved<span className="unsaved__more"> changes</span></> : "Not created yet"}</span>
          : savedAs !== null && <span className="saved-flag" role="status"><Icon name="check" size={14} />Saved as version {savedAs}</span>}
        {onPrint && <Button icon="print" disabled={busy || printBlocked} title={printBlocked ? "Save before printing" : undefined} onClick={onPrint}>Print</Button>}
        <Button variant="primary" icon="save" disabled={busy || nothingToSave} title={nothingToSave ? "No changes to save" : undefined} onClick={submit}>
          {saved ? "Save" : "Create FW"}
        </Button>
        {history && <IconPopoverButton label="Version history" icon="history">{history}</IconPopoverButton>}
        {onDelete && <Button className="fw-bar__delete ui-btn--icon" icon="trash" disabled={busy} aria-label="Delete FW" title="Delete FW" onClick={onDelete} />}
      </div>
    </header>
  );
}
