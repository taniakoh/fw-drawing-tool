// PROTOTYPE (ticket #6).
import type { Graph, Spec } from "./model";

export type ProtoState = { spec: Spec; graph: Graph; source: "guided" | "freehand" | null };
export type VariantProps = {
  state: ProtoState;
  setSpec: (s: Spec) => void;
  setGraph: (g: Graph) => void;
  qty: string;
  onQty: (q: string) => void;
  focus: boolean;
  onDescribe: (text: string) => void;
};
