// Simple controls: plain React + CSS (see ADR 0002; React Aria is only for the hard ones).
import { useLayoutEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";
import { Icon, type IconName } from "./Icon";
import { enter, STAMP, STAMP_MS } from "./motion";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: one per area · secondary: default · quiet: text link look · danger: removes something */
  variant?: "primary" | "secondary" | "quiet" | "danger";
  icon?: IconName;
  /** An icon after the label, e.g. Next's arrow. */
  iconEnd?: IconName;
  size?: "normal" | "big";
  ref?: Ref<HTMLButtonElement>;
};

export function Button({ variant = "secondary", icon, iconEnd, size = "normal", className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={`ui-btn ui-btn--${variant}${size === "big" ? " ui-btn--big" : ""}${className ? ` ${className}` : ""}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
      {iconEnd && <Icon name={iconEnd} />}
    </button>
  );
}

/** A download that looks like a secondary button. It is a link, so the browser saves the file as usual. */
export function DownloadLink({ children, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "download"> & { href: string }) {
  return <a className="ui-btn ui-btn--secondary" download {...rest}><Icon name="download" />{children}</a>;
}

/** A square icon-only button; `label` is required and becomes the tooltip and accessible name. */
export function IconButton({ icon, label, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { icon: IconName; label: string }) {
  return (
    <button type="button" className="ui-iconbtn" aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

/** An on/off pill around a real checkbox (the checkbox still prints on the paper form). */
export function ToggleChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`ui-chip${checked ? " is-on" : ""}`}>
      {/* text first, box second: the order on the paper form; the screen shows the box first */}
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Rule notes. Amber = check, blue = suggestion, grey = note, green = done only. Never colour alone: icon + word. */
export function Note({ level, children }: { level: "warn" | "suggest" | "info" | "done"; children: ReactNode }) {
  const icon: IconName = level === "warn" ? "warn" : level === "done" ? "check" : "info";
  const word = { warn: "Check", suggest: "Suggestion", info: "Note", done: "Done" }[level];
  return (
    <div className={`ui-note ui-note--${level}`} role={level === "warn" ? "status" : undefined}>
      <Icon name={icon} />
      <span className="ui-note__word">{word}</span>
      <span>{children}</span>
    </div>
  );
}

/** A big selectable card: Guided/Custom, wire/chain, part shapes. */
export function ChoiceCard({ selected, onSelect, title, description, glyph, hint, plainHint, disabled }: {
  selected?: boolean; onSelect: () => void; title: ReactNode; description?: ReactNode; glyph?: ReactNode; hint?: ReactNode;
  /** the hint points elsewhere ("Draw in Custom") rather than marking the usual answer, so it isn't green */
  plainHint?: boolean; disabled?: boolean;
}) {
  return (
    <button type="button" className={`ui-choice${selected ? " is-on" : ""}${description ? " ui-choice--big" : ""}`} aria-pressed={selected ?? false} onClick={onSelect} disabled={disabled}>
      {glyph && <span className="ui-choice__glyph" aria-hidden="true">{glyph}</span>}
      <span className="ui-choice__title">{title}</span>
      {hint && <span className={`ui-choice__hint${plainHint ? " ui-choice__hint--plain" : ""}`}>{hint}</span>}
      {description && <span className="ui-choice__desc">{description}</span>}
    </button>
  );
}

/** Numbered steps for Guided, on one row. Every step shows its name so staff can see what is coming.
 *  Steps up to `reached` show a tick and can be revisited; later steps are greyed until reached.
 *  On a narrow screen the row slides sideways and keeps the current step in view. */
/** `canNext`: the current step is answered, so the step after it can be clicked too (it does what Next does). */
export function StepRail({ steps, current, reached = current, canNext = false, onJump }: { steps: string[]; current: number; reached?: number; canNext?: boolean; onJump: (i: number) => void }) {
  const ref = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    const cur = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !cur || row.scrollWidth <= row.clientWidth) return;
    const left = cur.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + cur.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = Math.max(0, left - (row.clientWidth - cur.offsetWidth) / 2);
    }
  }, [current, steps.length]);
  return (
    <ol ref={ref} className="ui-steps" aria-label="Steps">
      {steps.map((s, i) => {
        const state = i === current ? "cur" : i < current || i <= reached ? "done" : "next";
        return (
          <li key={s} className={`is-${state}`} aria-current={state === "cur" ? "step" : undefined}>
            <button type="button" disabled={state === "next" && !(canNext && i === current + 1)} onClick={() => onJump(i)} aria-label={`Step ${i + 1}: ${s}`}>
              <span className="ui-steps__n" aria-hidden="true">{state === "done" ? <Icon name="check" size={16} /> : i + 1}</span>
              <span className="ui-steps__name">{s}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** One spec on the tag. `key` names the slot (size, legs, length, qty), so editing the text doesn't re-stamp it. */
export type Stamp = { key: string; text: string };

/** The sling ID tag: a card whose head strip shows what the sling is so far. */
const missingWords = (n: number) => `${n} ${n === 1 ? "detail" : "details"} missing`;

export function SlingTag({ label, showLabel, item, stamps, done, missing = 0, onMissing, actions, children, className, tagRef }: {
  label: string;
  /** Name the sling in its head strip ("Sling A"): the editor always does, so the sling on screen says which it is. */
  showLabel?: boolean;
  className?: string;
  tagRef?: Ref<HTMLElement>;
  item: "wire" | "chain" | null;
  stamps: Stamp[];
  done?: boolean;
  /** Details still blank on a finished sling: said in amber in place of the green "Drawn". */
  missing?: number;
  /** Clicking that goes to the notes that name them; without it, it is only words. */
  onMissing?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const specsRef = useRef<HTMLUListElement>(null);
  const doneRef = useRef<HTMLSpanElement>(null);
  /** Stamp keys and done flag from the previous render; null until the tag has rendered once, so nothing animates on load. */
  const seen = useRef<{ keys: Set<string>; done: boolean } | null>(null);
  useLayoutEffect(() => {
    const prev = seen.current;
    if (prev) {
      for (const s of stamps) {
        if (!prev.keys.has(s.key)) enter(specsRef.current?.querySelector(`[data-stamp="${s.key}"]`), STAMP, STAMP_MS);
      }
      if (done && !prev.done) enter(doneRef.current, STAMP, STAMP_MS);
    }
    seen.current = { keys: new Set(stamps.map((s) => s.key)), done: !!done };
  });
  return (
    <section ref={tagRef} className={`ui-tag${item ? ` ui-tag--${item}` : ""}${className ? ` ${className}` : ""}`} aria-label={label}>
      <header className="ui-tag__strip no-print">
        {/* The sling tab above names the sling; the header only says what it is. */}
        {showLabel && <h2 className="ui-tag__label">{label}</h2>}
        {item && <span className="ui-tag__item">{item === "chain" ? "Chain" : "Wire"}</span>}
        {stamps.length === 0
          ? <span className="ui-tag__empty">Not drawn yet</span>
          : <ul ref={specsRef} className="ui-tag__specs" aria-label={`${label} so far`}>{stamps.map((s) => <li key={s.key} data-stamp={s.key} className="ui-tag__stamp">{s.text}</li>)}</ul>}
        {done && (
          <span ref={doneRef} className={`ui-tag__done${missing ? " is-missing" : ""}`}>
            {!missing ? <><Icon name="check" size={16} />Drawn</>
              : onMissing ? <button type="button" title="Show what's missing" onClick={onMissing}><Icon name="warn" size={16} />{missingWords(missing)}</button>
              : <><Icon name="warn" size={16} />{missingWords(missing)}</>}
          </span>
        )}
        {actions}
      </header>
      <div className="ui-tag__body">{children}</div>
    </section>
  );
}
