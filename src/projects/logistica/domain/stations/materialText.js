import { STATUS as STOCK_STATUS, checkedText } from "../stock/stock.js";

// Texto curto de onde está o material de uma estação (o melhor kanban, ou a caixinha do armário
// pescador) ou por que falta. mat = materialState(...).
const place = (s) => `No pescador ${s.pescadorId} · Caixa ${s.boxId} · ${s.cellId}`;
export function materialText(mat) {
  const stash = mat.stash || [];
  if (mat.status === "pescador") return place(stash[0]) + (stash.length > 1 ? ` (+${stash.length - 1})` : "");
  if (mat.status === "missing") return "não está em nenhum kanban";
  const best = mat.where[0];
  const also = stash.length ? " · também no pescador" : "";
  if (mat.status === "out") return "acabou em " + mat.where.map((w) => w.kanbanId).join(", ") + also;
  if (mat.status === "unknown") return best.kanbanId + " · " + checkedText(best.lastDays) + also;
  return best.kanbanId + " · " + best.qty + " un" + (mat.where.length > 1 ? " (+" + (mat.where.length - 1) + " kanban)" : "") + also;
}
export const MATERIAL_TONE = { full: "green", ok: "green", low: "amber", unknown: "gray", out: "red", missing: "red", pescador: "green" };
export const MATERIAL_LABEL = { ...Object.fromEntries(Object.entries(STOCK_STATUS).map(([k, v]) => [k, v.label])), missing: "Não encontrado", pescador: "No pescador" };
