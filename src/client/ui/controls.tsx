// Simple controls: plain React + CSS (see ADR 0002; React Aria is only for the hard ones).
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: one per area · secondary: default · quiet: text link look · danger: removes something */
  variant?: "primary" | "secondary" | "quiet" | "danger";
  icon?: IconName;
  size?: "normal" | "big";
};

export function Button({ variant = "secondary", icon, size = "normal", className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={`ui-btn ui-btn--${variant}${size === "big" ? " ui-btn--big" : ""}${className ? ` ${className}` : ""}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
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
export function ChoiceCard({ selected, onSelect, title, description, glyph, hint, disabled }: {
  selected?: boolean; onSelect: () => void; title: ReactNode; description?: ReactNode; glyph?: ReactNode; hint?: ReactNode; disabled?: boolean;
}) {
  return (
    <button type="button" className={`ui-choice${selected ? " is-on" : ""}${description ? " ui-choice--big" : ""}`} aria-pressed={selected ?? false} onClick={onSelect} disabled={disabled}>
      {glyph && <span className="ui-choice__glyph" aria-hidden="true">{glyph}</span>}
      <span className="ui-choice__title">{title}</span>
      {hint && <span className="ui-choice__hint">{hint}</span>}
      {description && <span className="ui-choice__desc">{description}</span>}
    </button>
  );
}

/** Numbered steps for Guided. Done steps show a tick and can be revisited; future steps show only their number. */
export function StepRail({ steps, current, onJump }: { steps: string[]; current: number; onJump: (i: number) => void }) {
  return (
    <ol className="ui-steps" aria-label="Steps">
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "cur" : "next";
        return (
          <li key={s} className={`is-${state}`} aria-current={state === "cur" ? "step" : undefined}>
            <button type="button" disabled={state === "next"} onClick={() => onJump(i)} aria-label={`Step ${i + 1}: ${s}`} title={s}>
              <span className="ui-steps__n" aria-hidden="true">{state === "done" ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className="ui-steps__name">{s}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** The sling ID tag: a card whose head strip shows what the sling is so far. */
export function SlingTag({ label, item, stamps, done, actions, children }: {
  label: string;
  item: "wire" | "chain" | null;
  stamps: string[];
  done?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`ui-tag${item ? ` ui-tag--${item}` : ""}`} aria-label={label}>
      <header className="ui-tag__strip no-print">
        <span className="ui-tag__hole" aria-hidden="true" />
        <span className="ui-tag__label">{label}</span>
        {item && <span className="ui-tag__item">{item === "chain" ? "Chain" : "Wire"}</span>}
        {stamps.length === 0
          ? <span className="ui-tag__empty">Not drawn yet</span>
          : <ul className="ui-tag__specs" aria-label={`${label} so far`}>{stamps.map((s) => <li key={s} className="ui-tag__stamp">{s}</li>)}</ul>}
        {done && <span className="ui-tag__done"><Icon name="check" size={14} />Drawn</span>}
        {actions}
      </header>
      <div className="ui-tag__body">{children}</div>
    </section>
  );
}
