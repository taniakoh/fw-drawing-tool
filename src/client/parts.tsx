// The part lists on screen: loaded once from the API and shared with every Picker. Until they arrive (and in tests
// with no provider) the pickers offer the seed lists, so a sling can always be drawn.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import { Picker } from "./ui/aria";
import { normalise, PART_LISTS, SEED_LISTS, shown, visibleLists, type PartChange, type PartListKey, type PartListsData, type VisibleLists } from "../shared/parts";

type Ctx = {
  lists: VisibleLists;
  data: PartListsData | null;
  /** Make a change and take the lists the server sends back; a refused change gives its reason. */
  change: (c: PartChange) => Promise<string | null>;
};
const PartsCtx = createContext<Ctx>({ lists: SEED_LISTS, data: null, change: async () => "The part lists aren't loaded." });

export function PartListsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PartListsData | null>(null);
  useEffect(() => {
    let live = true;
    // If the lists can't be fetched the pickers keep the seed lists; typing anything else still works (as not stock).
    api.parts?.().then((d) => { if (live) setData(d); }, () => {});
    return () => { live = false; };
  }, []);
  const change = useCallback(async (c: PartChange) => {
    const r = await api.changeParts(c);
    if ("error" in r) return r.error;
    setData(r);
    return null;
  }, []);
  const value = useMemo(() => ({ lists: data ? visibleLists(data.entries) : SEED_LISTS, data, change }), [data, change]);
  return <PartsCtx.Provider value={value}>{children}</PartsCtx.Provider>;
}

export const usePartLists = () => useContext(PartsCtx);

/**
 * A Picker on one part list. `value` is stored as the FW keeps it ("16", "4.75T", "6x24 FC"); sizes in mm show as "16mm".
 * Anything typed that isn't on the list is offered as not stock, and `onChange` says which it was.
 */
export function PartPicker({ list, label, value, notStock, onChange, placeholder, hideLabel }: {
  list: PartListKey;
  label: string;
  value: string;
  notStock?: boolean;
  onChange: (value: string, notStock: boolean) => void;
  placeholder?: string;
  hideLabel?: boolean;
}) {
  const { lists } = usePartLists();
  const unit = PART_LISTS[list].unit;
  const options = useMemo(() => lists[list].map((v) => shown(list, v)), [lists, list]);
  return (
    <Picker label={label} options={options} unit={unit} placeholder={placeholder} hideLabel={hideLabel}
      value={value ? { value: shown(list, value), notStock: !!notStock } : null}
      onChange={(p) => onChange(p ? normalise(list, p.value) : "", !!p?.notStock)} />
  );
}
