// Development catalogue of the shared components: open /?ui on the dev server.
import { useState } from "react";
import { PopoverButton, Picker, useConfirm, type PickValue } from "./aria";
import { Button, ChoiceCard, DownloadLink, IconButton, Note, SlingTag, StepRail, ToggleChip } from "./controls";

const WIRE_SIZES = ["6mm", "8mm", "9mm", "12mm", "14mm", "16mm", "18mm", "19mm", "20mm", "22mm", "24mm", "28mm", "32mm", "36mm", "38mm", "40mm"];
const MASTERLINKS = ["16B7", "20B7", "22B7", "25B7", "28B7", "32B7", "38B7"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="uikit__section">
      <h2>{title}</h2>
      <div className="uikit__row">{children}</div>
    </section>
  );
}

export function UiKit() {
  const confirm = useConfirm();
  const [chip, setChip] = useState(true);
  const [choice, setChoice] = useState("guided");
  const [step, setStep] = useState(3);
  const [rope, setRope] = useState<PickValue | null>({ value: "16mm", notStock: false });
  const [link, setLink] = useState<PickValue | null>(null);
  const [answer, setAnswer] = useState("");
  return (
    <main className="page uikit">
      <h1>Components</h1>
      <p className="muted">The shared screen components (src/client/ui). Behaviour of the picker, dialog and popover comes from React Aria (ADR 0002).</p>

      <Section title="Buttons">
        <Button variant="primary">Save</Button>
        <Button>Print</Button>
        <Button icon="plus">Add sling</Button>
        <Button variant="quiet" icon="back">All FWs</Button>
        <Button variant="danger">Delete</Button>
        <Button disabled>Duplicate</Button>
        <DownloadLink href="/api/materials.xlsx">Materials in Excel</DownloadLink>
        <Button variant="primary" size="big">Next</Button>
        <IconButton icon="undo" label="Undo" />
        <IconButton icon="zoomIn" label="Zoom in" />
        <IconButton icon="fullscreen" label="Full screen" />
      </Section>

      <Section title="Toggle chips">
        <ToggleChip label="MOM Test" checked={chip} onChange={setChip} />
        <ToggleChip label="Tag Only" checked={!chip} onChange={(v) => setChip(!v)} />
      </Section>

      <Section title="Picker (type to filter, not on list)">
        <Picker label="Rope size" options={WIRE_SIZES} value={rope} onChange={setRope} unit="mm" placeholder="e.g. 16mm" />
        <Picker label="Masterlink" options={MASTERLINKS} value={link} onChange={setLink} placeholder="e.g. 25B7" />
        <p className="muted">Picked: {rope ? `${rope.value}${rope.notStock ? " (not stock)" : ""}` : "nothing"} · {link ? `${link.value}${link.notStock ? " (not stock)" : ""}` : "nothing"}</p>
      </Section>

      <Section title="Dialog and popover">
        <Button onClick={async () => setAnswer((await confirm({ title: "Start again?", body: "This clears the drawing.", confirm: "Clear drawing", danger: true })) ? "cleared" : "kept")}>Start again…</Button>
        <PopoverButton label="History" icon="history" count={3} panelLabel="Version history">
          <ol className="history-list">
            <li className="current"><strong>v3</strong> · 25 Nov, 2:20 pm<div className="muted">Saved</div></li>
            <li><strong>v2</strong> · 24 Nov, 4:02 pm<div className="muted">Saved</div></li>
            <li><strong>v1</strong> · 24 Nov, 3:40 pm<div className="muted">Created</div></li>
          </ol>
        </PopoverButton>
        {answer && <span className="muted">Last answer: {answer}</span>}
      </Section>

      <Section title="Notes">
        <Note level="warn">Leg 2 has no length.</Note>
        <Note level="suggest">Join the chain to the masterlink with a 16mm hammerlock.</Note>
        <Note level="info">8 ferrules added for the eyes (not drawn).</Note>
        <Note level="done">Version 3 printed.</Note>
      </Section>

      <Section title="Choice cards">
        <ChoiceCard selected={choice === "guided"} onSelect={() => setChoice("guided")} title="Guided" description="Answer a few questions and the drawing builds itself." />
        <ChoiceCard selected={choice === "custom"} onSelect={() => setChoice("custom")} title="Custom" description="Drag parts onto a blank drawing." />
        <ChoiceCard selected={choice === "a"} onSelect={() => setChoice("a")} title="Masterlink assembly" hint="usual for 4 legs" />
      </Section>

      <Section title="Step rail">
        <StepRail steps={["Legs", "Wire or chain", "Size", "Top", "Ends", "Add-ons", "Length", "Quantity"]} current={step} onJump={setStep} />
      </Section>

      <section className="uikit__section uikit__tags">
        <h2>Sling tag</h2>
        <SlingTag label="Sling A" item={null} stamps={[]}><p className="muted">Before wire or chain is chosen.</p></SlingTag>
        <SlingTag label="Sling A" item="wire" stamps={[{ key: "size", text: "24mm 6x36 IWRC" }, { key: "legs", text: "4 legs" }, { key: "length", text: "6 m / 8.5 m" }, { key: "qty", text: "Qty 1 set" }]} actions={<Button icon="fullscreen">Full screen</Button>}><p className="muted">Wire sling being drawn.</p></SlingTag>
        <SlingTag label="Sling B" item="chain" stamps={[{ key: "size", text: "16mm Alloy" }, { key: "legs", text: "4 legs" }, { key: "length", text: "6 m" }, { key: "qty", text: "Qty 1 set" }]} done actions={<Button icon="fullscreen">Full screen</Button>}><p className="muted">Finished chain sling.</p></SlingTag>
      </section>
    </main>
  );
}
