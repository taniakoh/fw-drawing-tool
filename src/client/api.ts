import type { FwData, FwDetail, FwListRow, FwSort } from "../shared/fw";
import type { PartChange, PartListsData } from "../shared/parts";
import { localApi } from "./localApi";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

const serverApi = {
  /** The first `limit` FWs that match, in the order `sort` names. */
  list: (q: string, limit: number, sort: FwSort) => call<FwListRow[]>(`/fws?q=${encodeURIComponent(q)}&limit=${limit}&sort=${sort}`),
  get: (id: number) => call<FwDetail>(`/fws/${id}`),
  create: (data: FwData) => call<FwDetail>("/fws", { method: "POST", body: JSON.stringify(data) }),
  /** `base`: the version the change was made from. If a newer one was saved since, it fails with a 409 and saves nothing. */
  save: (id: number, data: FwData, base: number) => call<FwDetail>(`/fws/${id}?base=${base}`, { method: "PUT", body: JSON.stringify(data) }),
  revert: (id: number, v: number, base: number) => call<FwDetail>(`/fws/${id}/revert/${v}?base=${base}`, { method: "POST" }),
  /** Records that version `v` was printed now. */
  print: (id: number, v: number) => call<FwDetail>(`/fws/${id}/print/${v}`, { method: "POST" }),
  duplicate: (id: number) => call<FwDetail>(`/fws/${id}/duplicate`, { method: "POST" }),
  /** Deletes the FW and every saved version, for good (ADR 0003). */
  remove: (id: number) => call<{ deleted: true }>(`/fws/${id}`, { method: "DELETE" }),
  parts: () => call<PartListsData>("/parts"),
  /** A refused change (a duplicate, an empty value) comes back as `{ error }` with the reason in words. */
  changeParts: async (c: PartChange): Promise<PartListsData | { error: string }> => {
    const res = await fetch("/api/parts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
    if (res.ok || res.status === 400) return res.json() as Promise<PartListsData | { error: string }>;
    throw new Error(`${res.status} ${await res.text()}`);
  },
};

/** `npm run build:demo` swaps in the in-browser stand-in (no server). */
export const api = import.meta.env.VITE_DEMO ? localApi : serverApi;
