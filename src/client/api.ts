import type { FwData, FwDetail, FwSummary } from "../shared/fw";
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
  list: (q: string) => call<FwSummary[]>(`/fws?q=${encodeURIComponent(q)}`),
  get: (id: number) => call<FwDetail>(`/fws/${id}`),
  create: (data: FwData) => call<FwDetail>("/fws", { method: "POST", body: JSON.stringify(data) }),
  save: (id: number, data: FwData) => call<FwDetail>(`/fws/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  revert: (id: number, v: number) => call<FwDetail>(`/fws/${id}/revert/${v}`, { method: "POST" }),
  duplicate: (id: number) => call<FwDetail>(`/fws/${id}/duplicate`, { method: "POST" }),
};

/** `npm run build:demo` swaps in the in-browser stand-in (no server). */
export const api = import.meta.env.VITE_DEMO ? localApi : serverApi;
