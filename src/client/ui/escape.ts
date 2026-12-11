// Esc for a whole screen (leave full screen, close the FW): it acts only once nothing closer used the key.
// Two ways something can use Esc first:
// - it marks the key as used (preventDefault): Custom letting go of a part, a confirm dialog, the pinned FW details;
// - an open list closes on Esc without marking it, so it is spotted on the way down, while its field still says
//   the list is open. Callers can name more things that count as "in use" (claimedBy), read at the same moment.
import { useEffect, useRef } from "react";

/** An open part list or menu (or anything else showing as expanded) uses Esc to close itself. */
const OPEN_LIST = '[aria-expanded="true"], [role="menu"]';

export function useScreenEscape(onEscape: () => void, opts: { enabled?: boolean; claimedBy?: (target: Element | null) => boolean } = {}) {
  const { enabled = true } = opts;
  const latest = useRef({ onEscape, claimedBy: opts.claimedBy });
  latest.current = { onEscape, claimedBy: opts.claimedBy };
  useEffect(() => {
    if (!enabled) return;
    let claimed = false;
    const onDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const t = e.target instanceof Element ? e.target : null;
      claimed = !!t?.closest(OPEN_LIST) || !!latest.current.claimedBy?.(t);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !claimed) latest.current.onEscape();
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onDown, true); window.removeEventListener("keydown", onKey); };
  }, [enabled]);
}
