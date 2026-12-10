// The pickers for a fitting on a leg end, shared by Guided and Custom: a shackle or hook's type (its Variant, #54),
// then the size from that type's own list.
import { useMemo } from "react";
import { normaliseIn, showIn } from "../../shared/parts";
import { fittingSizes, variantPartOf, withFittingSize, withVariant, type End } from "../../shared/sling";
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
