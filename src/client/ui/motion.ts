// One-shot entrance animations via the Web Animations API.
// Unlike a CSS animation, an animation started here does not replay when a hidden sling tab (display: none) is shown again.

const FALLBACK_EASE = "cubic-bezier(0.2, 0.9, 0.25, 1)"; // mirrors --ease-out in tokens.css

function easeOut(): string {
  if (typeof document === "undefined") return FALLBACK_EASE;
  return getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || FALLBACK_EASE;
}

export function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Play an entrance once on `el`. With reduced motion, plays `reduced` instead, or nothing when `reduced` is omitted.
 * Safe to call with null and in jsdom (no Element.animate).
 */
export function enter(el: Element | null | undefined, frames: Keyframe[], ms: number, reduced?: { frames: Keyframe[]; ms: number }) {
  if (!el || typeof el.animate !== "function") return;
  const use = reducedMotion() ? reduced : { frames, ms };
  if (!use) return;
  el.animate(use.frames, { duration: use.ms, easing: easeOut() });
}

/** The rubber-stamp: lands a little big and blurred, settles. Used for tag stamps and the DRAWN pill. */
export const STAMP: Keyframe[] = [
  { transform: "scale(1.4)", opacity: 0, filter: "blur(2px)", offset: 0 },
  { transform: "scale(0.96)", opacity: 1, filter: "blur(0)", offset: 0.55 },
  { transform: "scale(1)", opacity: 1, filter: "blur(0)", offset: 1 },
];
export const STAMP_MS = 340;
