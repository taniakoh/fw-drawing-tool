import type { Db } from "./repo.js";
import { createFw, listFws } from "./repo.js";
import { emptyFw } from "../shared/fw.js";
import { SAMPLES } from "../shared/samples.js";

export function seedIfEmpty(db: Db) {
  if (listFws(db).length > 0) return;
  for (const s of SAMPLES) createFw(db, { ...emptyFw(s.date ?? ""), ...s }, "Sample");
}
