import { useEffect } from "react";

/**
 * Turning the mouse wheel over a number box in use changes the number in Chrome and Edge, so scrolling the page could
 * change a length unnoticed. The box is read-only just while the browser handles the turn: the number stays, the page
 * scrolls, and the cursor stays in the box. One listener covers every number box in the app.
 */
export function useWheelKeepsNumbers() {
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const box = e.target;
      if (!(box instanceof HTMLInputElement) || box.type !== "number" || box.readOnly) return;
      box.readOnly = true;
      setTimeout(() => { box.readOnly = false; });
    };
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    return () => window.removeEventListener("wheel", onWheel, { capture: true });
  }, []);
}
