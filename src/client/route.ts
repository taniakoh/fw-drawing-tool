/** Which screen is showing, kept in the address bar so every FW has its own link. */
import { useCallback, useEffect, useRef, useState } from "react";

export type View = { kind: "list" } | { kind: "new" } | { kind: "fw"; id: number } | { kind: "parts" };

/** `/` → list, `/fw/new` → new FW, `/fw/42` → FW 42, `/parts` → part lists. Anything else shows the list. */
export function parseRoute(pathname: string): View {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/fw/new") return { kind: "new" };
  if (path === "/parts") return { kind: "parts" };
  const m = /^\/fw\/(\d+)$/.exec(path);
  if (m) {
    const id = Number(m[1]);
    if (Number.isSafeInteger(id) && id > 0) return { kind: "fw", id };
  }
  return { kind: "list" };
}

export function pathOf(view: View): string {
  if (view.kind === "new") return "/fw/new";
  if (view.kind === "fw") return `/fw/${view.id}`;
  if (view.kind === "parts") return "/parts";
  return "/";
}

/** Where the app is served from: "" normally, "/fw-drawing-tool" for the GitHub Pages demo. */
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, "");

/** The real address of a view, including the base path. Use for hrefs and history. */
export function hrefOf(view: View): string {
  return BASE + pathOf(view);
}

function currentView(): View {
  const p = location.pathname;
  return parseRoute(BASE && p.startsWith(BASE) ? p.slice(BASE.length) || "/" : p);
}

type Go = (next: View, opts?: { replace?: boolean }) => void;
export type LeaveGuard = { isDirty: () => boolean; confirmLeave: () => Promise<boolean> };

/**
 * The current view, read from the URL, plus `go` to change it.
 * With unsaved changes, leaving (in-app links or the browser's Back/Forward) asks first.
 */
export function useRoute(guard: LeaveGuard): [View, Go] {
  const [view, setView] = useState<View>(currentView);
  const viewRef = useRef(view);
  const guardRef = useRef(guard);
  guardRef.current = guard;
  const leaving = useRef(false);

  const show = useCallback((next: View) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const go = useCallback<Go>(async (next, opts) => {
    const path = hrefOf(next);
    if (path === hrefOf(viewRef.current)) return;
    // Replacing is for "same screen, new address" (a new FW just got its id): nothing to lose.
    if (!opts?.replace && guardRef.current.isDirty() && !(await guardRef.current.confirmLeave())) return;
    if (opts?.replace) history.replaceState(null, "", path);
    else history.pushState(null, "", path);
    show(next);
  }, [show]);

  useEffect(() => {
    const onPop = async () => {
      const target = currentView();
      if (leaving.current || !guardRef.current.isDirty()) {
        leaving.current = false;
        show(target);
        return;
      }
      // The browser has already moved. Put this screen's address back while we ask.
      // The target entry is then directly behind it, so a confirmed leave is one step back.
      history.pushState(null, "", hrefOf(viewRef.current));
      if (!(await guardRef.current.confirmLeave())) return;
      leaving.current = true;
      history.back();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [show]);

  return [view, go];
}
