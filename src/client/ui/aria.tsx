// The hard controls, built on React Aria Components for keyboard and screen-reader behaviour (ADR 0002).
// Styling comes from ui.css; React Aria adds only behaviour and data-* state attributes.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  Button as AriaButton, Calendar, CalendarCell, CalendarGrid, ComboBox, ComboBoxStateContext, DateInput, DatePicker, DateSegment, Dialog, DialogTrigger, Group,
  Heading, I18nProvider, Input, Label, ListBox, ListBoxItem, Menu, MenuItem, MenuTrigger, Modal, ModalOverlay, Popover, TimeField,
} from "react-aria-components";
import { parseDate, parseTime } from "@internationalized/date";
import { Icon, type IconName } from "./Icon";

/* ---------- Picker: type to filter; anything not listed becomes "not on list" ---------- */

export type PickValue = { value: string; notStock: boolean };
const CUSTOM = "__not-stock__";

/** Closes the list for as long as `entered` is set: a typed "16" becoming "16mm" would otherwise open it again. */
function CloseAfterEnter({ entered }: { entered: RefObject<boolean> }) {
  const list = useContext(ComboBoxStateContext);
  useEffect(() => { if (entered.current && list?.isOpen) list.close(); });
  return null;
}

export function Picker({ label, options, value, onChange, placeholder, unit, hideLabel, accept }: {
  label: string;
  options: string[];
  value: PickValue | null;
  onChange: (v: PickValue | null) => void;
  placeholder?: string;
  /** appended to a typed number in the "not on list" option, e.g. "mm" */
  unit?: string;
  /** The label is said to screen readers only, where a column head above already names the field. */
  hideLabel?: boolean;
  /** Whether typed text can be used as a not-stock value (e.g. a size must be a number). Refused text is not offered. */
  accept?: (typed: string) => boolean;
}) {
  const [input, setInput] = useState(value?.value ?? "");
  // The value can change from outside (a chain fitting following the chain size, another leg selected): show it.
  useEffect(() => { setInput(value?.value ?? ""); }, [value?.value]);
  const typed = input.trim();
  // "20" finds "20mm" on a list of sizes in mm.
  const withUnit = unit && /^\d+(\.\d+)?$/.test(typed) ? `${typed}${unit}` : typed;
  const exact = options.find((o) => o.toLowerCase() === typed.toLowerCase() || o.toLowerCase() === withUnit.toLowerCase());
  const usable = !accept || accept(typed);
  const items = useMemo(() => {
    // Filter only on what was typed: the saved value in the box (e.g. a not-stock "6mm") opens the whole list.
    const editing = typed !== (value?.value ?? "");
    const shown = typed && !exact && editing ? options.filter((o) => o.toLowerCase().includes(typed.toLowerCase())) : options;
    const list = shown.map((o) => ({ id: o, name: o, custom: false }));
    if (typed && !exact && usable) {
      list.push({ id: CUSTOM, name: withUnit, custom: true });
    }
    return list;
  }, [options, typed, exact, withUnit, usable, value?.value]);
  const commit = (key: string | null) => {
    if (key === null) return;
    if (key === CUSTOM) {
      const custom = items.find((i) => i.custom)!.name;
      setInput(custom);
      onChange({ value: custom, notStock: true });
    } else {
      setInput(key);
      onChange({ value: key, notStock: false });
    }
  };
  /** Enter just kept what was typed, so the list stays closed until the field is used again. */
  const entered = useRef(false);
  /** Keep what was typed, from the list or as not on it. Text that can't be used isn't kept. */
  const commitTyped = () => {
    if (!typed || typed === value?.value || !(exact || usable)) return false;
    commit(exact ?? CUSTOM);
    return true;
  };
  return (
    <ComboBox
      className="ui-picker"
      items={items}
      inputValue={input}
      onInputChange={(t) => { entered.current = false; setInput(t); }}
      selectedKey={value && !value.notStock ? value.value : value ? CUSTOM : null}
      onSelectionChange={(k) => commit(k === null ? null : String(k))}
      menuTrigger="focus"
      allowsCustomValue
      onBlur={() => {
        // Text that can't be used goes back to what is saved, so the field never shows a value the FW doesn't have.
        if (typed && typed !== value?.value && !commitTyped()) setInput(value?.value ?? "");
        // Emptied: say so, and show the value again if the field can't be left empty (the parent keeps it).
        if (!typed && value) { onChange(null); setInput(value.value); }
      }}
    >
      <Label className={hideLabel ? "sr-only" : "ui-label"}>{label}</Label>
      {/* Enter keeps what was typed, as leaving the field does; with an option highlighted, the list picks that instead.
          It is used up here, so the same press doesn't also send the form (Next) before the value is in. */}
      <div className="ui-picker__field" onPointerDownCapture={() => { entered.current = false; }} onKeyDownCapture={(e) => {
        entered.current = false;
        if (e.key !== "Enter" || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement) || e.target.getAttribute("aria-activedescendant")) return;
        if (commitTyped()) { e.preventDefault(); entered.current = true; }
      }}>
        <CloseAfterEnter entered={entered} />
        <Input className="ui-input" placeholder={placeholder} />
        <AriaButton className="ui-picker__open" aria-label={`Show ${label.toLowerCase()} list`}><Icon name="chevron" size={16} /></AriaButton>
      </div>
      {value?.notStock && <span className="ui-picker__flag">Not on list</span>}
      <Popover className="ui-popover ui-picker__pop" offset={6}>
        <ListBox className="ui-listbox">
          {(item: { id: string; name: string; custom: boolean }) => (
            <ListBoxItem id={item.id} textValue={item.name} className={`ui-option${item.custom ? " ui-option--custom" : ""}`}>
              {item.custom ? <>Use “{item.name}” <span className="ui-option__flag">not on list</span></> : item.name}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

/* ---------- Confirm dialog: replaces the browser's confirm() ---------- */

export type ConfirmOpts = { title: string; body?: ReactNode; confirm: string; cancel?: string; danger?: boolean };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<(ok: boolean) => void>(undefined);
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((res) => { resolver.current = res; setOpts(o); }), []);
  const close = (ok: boolean) => { resolver.current?.(ok); setOpts(null); };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <ModalOverlay className="ui-overlay" isOpen={!!opts} onOpenChange={(open) => { if (!open) close(false); }} isDismissable>
        <Modal className="ui-modal">
          <Dialog className="ui-dialog" role="alertdialog">
            {opts && <>
              <Heading slot="title" className="ui-dialog__title">{opts.title}</Heading>
              {opts.body && <div className="ui-dialog__body">{opts.body}</div>}
              <div className="ui-dialog__actions">
                {/* a destructive question starts on the safe answer, so a reflex Enter loses nothing */}
                <button type="button" className="ui-btn ui-btn--secondary" onClick={() => close(false)} autoFocus={opts.danger}>{opts.cancel ?? "Cancel"}</button>
                <button type="button" className={`ui-btn ${opts.danger ? "ui-btn--danger-solid" : "ui-btn--primary"}`} onClick={() => close(true)} autoFocus={!opts.danger}>{opts.confirm}</button>
              </div>
            </>}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </ConfirmCtx.Provider>
  );
}

/** `const ok = await confirm({ title, confirm })` */
export const useConfirm = () => useContext(ConfirmCtx);

/* ---------- Popover button: a button that opens a small panel (History) ---------- */

export function PopoverButton({ label, icon, count, panelLabel, children }: { label: string; icon?: IconName; count?: number; panelLabel: string; children: ReactNode }) {
  return (
    <DialogTrigger>
      <AriaButton className="ui-btn ui-btn--secondary">
        {icon && <Icon name={icon} />}{label}{count !== undefined && <span className="ui-btn__count">({count})</span>}
      </AriaButton>
      <Popover className="ui-popover ui-popover--panel" placement="bottom end" offset={8}>
        <Dialog className="ui-panel" aria-label={panelLabel}>{children}</Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/* ---------- Date and time: typed segments (dd/mm/yyyy, 12:00 pm) that size to their text ---------- */
// The browser's own date/time inputs look different in every browser and clip in Poppins, so the screen uses these.
// Values stay plain strings in the FW data: "2026-11-25" and "14:30". Screen only: the print shows its own text.

const LOCALE = "en-SG";
const safe = <T,>(parse: (v: string) => T, v: string): T | null => { try { return v ? parse(v) : null; } catch { return null; } };

export function DateField({ label, value, onChange, className }: { label: string; value: string; onChange: (iso: string) => void; className?: string }) {
  return (
    <I18nProvider locale={LOCALE}>
      <DatePicker className={`ui-date${className ? ` ${className}` : ""}`} aria-label={label} value={safe(parseDate, value)} onChange={(d) => onChange(d ? d.toString() : "")}>
        <Group className="ui-dt">
          <DateInput className="ui-dt__input">{(seg) => <DateSegment segment={seg} className="ui-dt__seg" />}</DateInput>
          <AriaButton className="ui-dt__open" aria-label={`Pick ${label.toLowerCase()} from a calendar`}><Icon name="calendar" /></AriaButton>
        </Group>
        <Popover className="ui-popover ui-cal__pop" placement="bottom start" offset={6}>
          <Dialog className="ui-cal" aria-label={label}>
            <Calendar>
              <header className="ui-cal__head">
                <AriaButton slot="previous" className="ui-cal__nav" aria-label="Previous month"><Icon name="back" /></AriaButton>
                <Heading className="ui-cal__month" />
                <AriaButton slot="next" className="ui-cal__nav" aria-label="Next month"><Icon name="chevron" /></AriaButton>
              </header>
              <CalendarGrid className="ui-cal__grid">{(date) => <CalendarCell date={date} className="ui-cal__day" />}</CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DatePicker>
    </I18nProvider>
  );
}

export function TimeInput({ label, value, onChange, className }: { label: string; value: string; onChange: (hhmm: string) => void; className?: string }) {
  return (
    <I18nProvider locale={LOCALE}>
      <TimeField className={`ui-time${className ? ` ${className}` : ""}`} aria-label={label} value={safe(parseTime, value)} onChange={(t) => onChange(t ? t.toString().slice(0, 5) : "")}>
        <DateInput className="ui-dt ui-dt__input">{(seg) => <DateSegment segment={seg} className="ui-dt__seg" />}</DateInput>
      </TimeField>
    </I18nProvider>
  );
}

/** A button that opens a panel of actions (the editor's More menu). With `text` it shows that word beside the icon;
 *  without, it is icon-only and `label` names it. `label` always names the panel. */
/** One action in a RowMenu. `danger` paints it red (Delete). */
export type RowAction = { id: string; label: string; icon: IconName; danger?: boolean; onAction: () => void };

/** A ⋮ button that opens a short menu of actions for one row (arrow keys move, Enter picks, Esc closes). */
export function RowMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  return (
    <MenuTrigger>
      <AriaButton className="ui-iconbtn ui-rowmenu" aria-label={label}>
        <Icon name="more" />
      </AriaButton>
      <Popover className="ui-popover ui-popover--menu" placement="bottom end" offset={4}>
        <Menu className="ui-menu" aria-label={label} onAction={(k) => actions.find((a) => a.id === k)?.onAction()}>
          {actions.map((a) => (
            <MenuItem key={a.id} id={a.id} className={`ui-menu__item${a.danger ? " ui-menu__item--danger" : ""}`} textValue={a.label}>
              <Icon name={a.icon} size={16} />{a.label}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export function IconPopoverButton({ label, text, icon, children }: { label: string; text?: string; icon: IconName; children: ReactNode }) {
  return (
    <DialogTrigger>
      <AriaButton className={`ui-btn ui-btn--secondary${text ? "" : " ui-btn--icon"}`} aria-label={text ? undefined : label}>
        <Icon name={icon} />{text}
      </AriaButton>
      <Popover className="ui-popover ui-popover--panel" placement="bottom end" offset={8}>
        <Dialog className="ui-panel ui-panel--menu" aria-label={label}>{children}</Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/** A quiet button showing a value (the zoom level) that opens a short menu of choices. `label` names the button and
 *  the menu; the button reads as "label: text". */
export function MenuButton({ label, text, items, onAction, className }: {
  label: string; text: string; items: { id: string; label: string; disabled?: boolean }[]; onAction: (id: string) => void; className?: string;
}) {
  return (
    <MenuTrigger>
      <AriaButton className={`ui-btn ui-btn--quiet ui-menubtn${className ? ` ${className}` : ""}`} aria-label={`${label}: ${text}`}>{text}</AriaButton>
      <Popover className="ui-popover ui-menu__pop" placement="bottom" offset={8}>
        <Menu className="ui-menu" aria-label={label} onAction={(k) => onAction(String(k))} disabledKeys={items.filter((i) => i.disabled).map((i) => i.id)}>
          {items.map((i) => <MenuItem key={i.id} id={i.id} className="ui-menu__item">{i.label}</MenuItem>)}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
