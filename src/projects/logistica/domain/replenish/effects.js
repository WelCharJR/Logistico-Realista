import { capacityOf } from "../stock/stock.js";

// Atendido: a caixa do kanban fica cheia e conferida agora.
export function fillKanbanBox(layout, kanbanId, boxId, nowIso) {
  const kanban = layout.kanbans?.find((k) => k.id === kanbanId);
  if (!kanban?.slots.some((s) => s.id === boxId)) return layout;
  const slots = kanban.slots.map((s) => (s.id === boxId ? { ...s, qty: capacityOf(s), checkedAt: nowIso } : s));
  return { ...layout, kanbans: layout.kanbans.map((k) => (k.id === kanbanId ? { ...k, slots } : k)) };
}

// Devolvido: a caixa do pescador volta conferida agora.
export function returnPescadorBox(layout, pescadorId, boxId, nowIso) {
  const p = layout.pescadores?.find((x) => x.id === pescadorId);
  if (!p?.boxes.some((b) => b.id === boxId)) return layout;
  const boxes = p.boxes.map((b) => (b.id === boxId ? { ...b, checkedAt: nowIso } : b));
  return { ...layout, pescadores: layout.pescadores.map((x) => (x.id === pescadorId ? { ...x, boxes } : x)) };
}

// Caixas de pescador fora do lugar no hangar: "PE-01:3" → "aberto" (no ponto) | "recolhido" (na logística).
export function pescadorOut(requests, buildingId) {
  const out = new Map();
  for (const r of requests) {
    if (r.building_id !== buildingId || r.target_kind !== "pescador") continue;
    if (r.status === "aberto" || r.status === "recolhido" || r.status === "pronto") out.set(`${r.target_id}:${r.box_id}`, r.status);
  }
  return out;
}
