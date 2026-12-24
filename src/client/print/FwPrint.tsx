// The printed FW: one A4 page laid out like C&C's paper form (Form 2026/10, "Rev 4").
// Print only. The screen editor never prints; this sheet is all the printer sees.
import { TEST_TICKS, type FwData, type SlingDraft } from "../../shared/fw";
import { materials } from "../../shared/sling";
import { SlingSvg } from "../sling/SlingSvg";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import "./print.css";

const fmtDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
/** "14:30" to "2:30 pm". */
const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return t;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

/** How the drawing box splits: the whole box for one sling, halves for two, quarters for three or four. */
export const printSplit = (slings: number) => (slings <= 1 ? "whole" : slings === 2 ? "halves" : "quarters");

/** Requestor names longer than this print smaller, to fit their sign-off box. */
const LONG_NAME = 20;

/** The drawing labels' lettering, in drawing units: larger in quarters, where a drawing prints smallest. */
const LABEL_SIZE = { whole: 22, halves: 19, quarters: 24 };

export function FwPrint({ data, fwLabel }: { data: FwData; fwLabel: string }) {
  const slings = data.slings.slice(0, 4);
  const split = printSplit(slings.length);
  return (
    <section className="fw-print" aria-hidden="true">
      <p className="fw-print__ver">{fwLabel}</p>
      <h1 className="fw-print__company">C &amp; C International Trading Pte Ltd</h1>
      <div className="fw-print__title"><strong>Internal Fabrication Worksheet</strong><strong>Form: 2026/10</strong></div>
      <div className="fw-print__head">
        <div><b>Date:</b> <V>{fmtDate(data.date)}</V></div>
        <div><b>D/O No:</b> <V>{data.doNo}</V></div>
        <div><b>Customer:</b> <V>{data.customer}</V></div>
        <div><b>Required by:</b> <V>{fmtDate(data.requiredBy)}{data.requiredTime ? ` ${fmtTime(data.requiredTime)}` : ""}</V></div>
      </div>
      <p className="fw-print__tick-hint">Tick relevant box(s)</p>
      <div className="fw-print__ticks">
        {TEST_TICKS.map((t) => (
          <div key={t.key}><span>{t.label}</span><span className="fw-print__box">{data.ticks[t.key] ? "✓" : ""}</span></div>
        ))}
      </div>
      <div className={`fw-print__body fw-print__body--${split}`}>
        <div className="fw-print__slings">
          {slings.map((s, i) => <PrintSling key={i} sling={s} labelSize={LABEL_SIZE[split]} />)}
        </div>
      </div>
      <div className="fw-print__foot">
        {/* Only the requestor is filled in here; the rest are filled in on paper. */}
        <div>Requestor: {data.requestor.length > LONG_NAME ? <span className="fw-print__long"><V>{data.requestor}</V></span> : <V>{data.requestor}</V>}</div>
        <div>Approving Manager*:</div>
        <div>Received &amp; Passed Out By*:</div>
        <div>Rigger:</div>
        <div>QC:</div>
      </div>
      <p className="fw-print__note">*Must see signature before start work, 必须看到有经理的签名才可以始工.</p>
    </section>
  );
}

/** What the requestor fills in prints in their blue, as on the paper form; the form itself and the drawings are black. */
const V = ({ children }: { children: React.ReactNode }) => <span className="fw-print__val">{children}</span>;

/** One sling's part of the drawing box: drawing, description, quantity, materials and the cut-length blank. */
function PrintSling({ sling, labelSize }: { sling: SlingDraft; labelSize: number }) {
  // Only a drawing the screen shows as done prints: an unfinished Guided drawing still holds default answers.
  const d = sling.drawing;
  const graph = d && (d.source !== "guided" || d.finished) ? d.graph : undefined;
  const lines = graph ? materials(graph, sling.quantity) : [];
  return (
    // A 1-leg sling draws as a wide strip, so its words go underneath; a multi-leg drawing is tall, so they go beside it when there's room.
    <div className={`fw-print__sling${graph && graph.legs.length > 1 ? "" : " fw-print__sling--strip"}`}>
      <div className="fw-print__drawing">{graph && graph.legs.length > 0 && (
        // a drawing that crashes must not take the page, or the unsaved FW, with it (#93)
        <ErrorBoundary fallback={() => <p className="fw-print__missing">This drawing didn't print. Please print the FW again.</p>}><SlingSvg graph={graph} labelSize={labelSize} /></ErrorBoundary>
      )}</div>
      <div className="fw-print__text">
        <p className="fw-print__desc"><V>{sling.description}</V>{sling.quantity.trim() && <> – <b>Qty:</b> <span className="fw-print__qty"><V>{sling.quantity.trim()}</V></span></>}</p>
        {lines.length > 0 && (
          <table className="fw-print__materials">
            <tbody>{lines.map((l) => <tr key={l.item}><td>{l.item}{l.notStock && <b> *not on list</b>}{l.note && <span className="fw-print__mnote"> ({l.note})</span>}</td><td>{l.qty}</td></tr>)}</tbody>
          </table>
        )}
        <p className="fw-print__cut">Cut length: ______________</p>
      </div>
    </div>
  );
}
