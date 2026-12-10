// The pickers for a leg end, shared by Guided and Custom: a shackle or hook's type (its Variant, #54), then the size
// from that type's own list; and a clipped eye's clips (#55).
import { useEffect, useMemo, useState } from "react";
import { normaliseIn, showIn } from "../../shared/parts";
import { fittingSizes, variantPartOf, withClipCount, withClipSize, withClipType, withFittingSize, withVariant, type End } from "../../shared/sling";
import { usePartLists } from "../parts";
import { Picker } from "../ui/aria";

/**
 * A shackle or hook's type, picked from its types list (type to filter); anything else typed in is not stock.
 * Nothing for other fittings. Emptying it leaves the end with no type, which the notes then point out.
 */
export function TypePicker({ e, label, hideLabel, onChange }: { e: End; label: string; hideLabel?: boolean; onChange: (e: End) => void }) {
  const { lists } = usePartLists();
  const part = variantPartOf(e.fitting);
  const options = useMemo(() => lists.variants.filter((v) => v.part === part).map((v) => v.name), [lists, part]);
  if (!part) return null;
  const name = e.variant?.name ?? "";
  return (
    <Picker label={label} hideLabel={hideLabel} options={options} placeholder={part === "shackle" ? "e.g. Bow SP" : "e.g. Eye hoist hook"}
      value={name ? { value: name, notStock: !!e.variant?.notStock } : null}
      onChange={(p) => onChange(withVariant(e, p?.value ?? "", !!p?.notStock, lists))} />
  );
}

/**
 * A fitting's size: from its type's sizes, in the type's unit ("16mm", "4.75T"); anything else typed in is not stock.
 * A typed-in type has no list, so its size is typed as free text.
 */
export function FittingSizePicker({ e, label, hideLabel, chainSize, onChange }: {
  e: End;
  label: string;
  hideLabel?: boolean;
  /** On chain: the size a fitting in mm usually is, shown as the hint. */
  chainSize?: number;
  onChange: (e: End) => void;
}) {
  const { lists } = usePartLists();
  const opts = fittingSizes(e, lists);
  const options = useMemo(() => (opts ? opts.sizes.map((v) => showIn(opts.unit, v)) : []), [opts?.sizes, opts?.unit]);
  if (!opts) {
    const input = <input aria-label={hideLabel ? label : undefined} value={e.fittingSize} placeholder="As the type is sized"
      onChange={(x) => onChange(withFittingSize(e, x.target.value, false))} />;
    return hideLabel ? input : <label>{label}{input}</label>;
  }
  const placeholder = opts.unit === "T" ? "e.g. 4.75T" : chainSize ? String(chainSize) : variantPartOf(e.fitting) === "shackle" ? "e.g. 4.75T" : "e.g. 16";
  return (
    <Picker label={label} hideLabel={hideLabel} options={options} unit={opts.unit} placeholder={placeholder}
      value={e.fittingSize ? { value: showIn(opts.unit, e.fittingSize), notStock: !!e.notStock } : null}
      onChange={(p) => onChange(withFittingSize(e, p ? normaliseIn(opts.unit, p.value) : "", !!p?.notStock))} />
  );
}

/**
 * A clipped eye's clips (#55): how many (3 by default), their type and their size. Type and size come from the rope
 * and follow it; either can be changed, and anything typed in that isn't on the lists is not stock.
 */
export function ClipFields({ e, label, onChange }: { e: End; label?: string; onChange: (e: End) => void }) {
  const { lists } = usePartLists();
  // "Top clip type" in Guided, "Clip type" in Custom's panel
  const name = (t: string) => (label ? `${label} ${t}` : t.charAt(0).toUpperCase() + t.slice(1));
  const types = useMemo(() => lists.variants.filter((v) => v.part === "clip"), [lists]);
  const c = e.clips;
  if (!c) return null;
  const type = types.find((v) => v.name.toLowerCase() === c.type.toLowerCase());
  return (<>
    <ClipCount e={e} label={name("clips")} onChange={onChange} />
    <Picker label={name("clip type")} options={types.map((v) => v.name)} placeholder="e.g. GALVD"
      value={c.type ? { value: c.type, notStock: !!c.typeNotStock } : null}
      onChange={(p) => onChange(withClipType(e, p?.value ?? "", !!p?.notStock, lists))} />
    {c.typeNotStock ? (
      <label>{name("clip size")}<input value={c.size} placeholder="As the type is sized" onChange={(x) => onChange(withClipSize(e, normaliseIn("mm", x.target.value), false))} /></label>
    ) : (
      <Picker label={name("clip size")} options={(type?.sizes ?? []).map((v) => showIn("mm", v))} unit="mm" placeholder="e.g. 16" accept={isMm}
        value={c.size ? { value: showIn("mm", c.size), notStock: !!c.notStock } : null}
        onChange={(p) => onChange(withClipSize(e, p ? normaliseIn("mm", p.value) : "", !!p?.notStock))} />
    )}
  </>);
}

const isMm = (t: string) => /^\d+(\.\d+)?\s*(mm)?$/i.test(t);

/** The clip count: a whole number, at least 1. The box can be emptied while typing; it keeps the last count. */
export function ClipCount({ e, label, hideLabel, onChange }: { e: End; label: string; hideLabel?: boolean; onChange: (e: End) => void }) {
  const count = e.clips?.count ?? 0;
  const [text, setText] = useState(String(count));
  useEffect(() => { setText((t) => (Number(t) === count ? t : String(count))); }, [count]);
  const input = (
    <input aria-label={hideLabel ? label : undefined} type="number" inputMode="numeric" min={1} step={1} className="clip-count" value={text}
      onChange={(x) => { setText(x.target.value); const n = Number(x.target.value); if (n >= 1) onChange(withClipCount(e, n)); }}
      onBlur={() => setText(String(count))} />
  );
  return hideLabel ? input : <label>{label}{input}</label>;
}
