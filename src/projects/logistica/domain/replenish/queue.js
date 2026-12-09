import { slotStatus } from "../stock/stock.js";
import { boxKey, dueRecurring, isOpen, targets } from "./recurring.js";

const GROUP = { pedido: 0, recorrente: 1, sugestao: 2 };

function describe(factory, buildingId, targetKind, targetId, boxId) {
  const building = factory?.buildings?.find((b) => b.id === buildingId);
  const list = building?.content?.[targetKind === "kanban" ? "kanbans" : "pescadores"] || [];
  const target = list.find((t) => t.id === targetId);
  const base = { hangar: building?.name || "Hangar removido" };
  if (!target) return base;
  if (targetKind === "pescador") return { ...base, label: `Caixa ${boxId}`, sub: target.name || target.id };
  const slot = target.slots?.find((s) => s.id === boxId);
  if (!slot) return base;
  return { ...base, label: slot.code ? `${slot.code}${slot.name ? ` · ${slot.name}` : ""}` : "Caixa vazia", sub: `${target.name || target.id} · caixa ${boxId}` };
}

// Rótulo que acompanha um pedido novo (fica gravado, para a fila não depender do layout).
export function requestLabel(factory, buildingId, targetKind, targetId, boxId) {
  const d = describe(factory, buildingId, targetKind, targetId, boxId);
  return d.label ? `${d.label}${d.sub ? ` — ${d.sub}` : ""}` : `${targetId} · caixa ${boxId}`;
}

function item(factory, kind, fields, request) {
  const live = describe(factory, fields.buildingId, fields.targetKind, fields.targetId, fields.boxId);
  // pedido gravado: vale o que estava na caixa quando pediram (a caixa pode ter mudado de material)
  const [label, sub = ""] = request?.label ? request.label.split(" — ") : [];
  const d = label ? { ...live, label, sub } : live;
  return {
    key: request ? request.id : `${kind}|${boxKey(fields.buildingId, fields.targetKind, fields.targetId, fields.boxId)}|${fields.period || ""}`,
    kind,
    status: request?.status || "aberto",
    ...fields,
    hangar: d.hangar,
    label: d.label || `${fields.targetId} · caixa ${fields.boxId}`,
    sub: d.label ? d.sub : "",
    requestedBy: request?.requested_by || "",
    createdAt: request?.created_at || "",
    request,
  };
}

// Fila da logística: pedidos abertos/recolhidos, recorrentes vencidos e sugestões (kanban acabando/acabou).
export function buildQueue(factory, requests, date) {
  const items = requests.filter(isOpen).map((r) =>
    item(factory, r.source === "recorrente" ? "recorrente" : "pedido", { buildingId: r.building_id, targetKind: r.target_kind, targetId: r.target_id, boxId: r.box_id, period: r.period || null }, r),
  );
  for (const due of dueRecurring(factory, requests, date)) items.push(item(factory, "recorrente", due, null));
  const taken = new Set(items.map((i) => boxKey(i.buildingId, i.targetKind, i.targetId, i.boxId)));
  for (const { building, kind, target } of targets(factory)) {
    if (kind !== "kanban") continue;
    for (const slot of target.slots || []) {
      const st = slotStatus(slot, date.getTime()).status;
      if (st !== "low" && st !== "out") continue;
      if (taken.has(boxKey(building.id, "kanban", target.id, slot.id))) continue;
      items.push({ ...item(factory, "sugestao", { buildingId: building.id, targetKind: "kanban", targetId: target.id, boxId: slot.id, period: null }, null), stock: st });
    }
  }
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => GROUP[a.it.kind] - GROUP[b.it.kind] || (a.it.createdAt || "").localeCompare(b.it.createdAt || "") || a.i - b.i)
    .map(({ it }) => it);
}

export const openCount = (queue) => queue.filter((i) => i.kind !== "sugestao").length;

// Itens do painel: "Todos" ou só o hangar aberto.
export const queueRows = (queue, { buildingId } = {}) => (buildingId ? queue.filter((i) => i.buildingId === buildingId) : queue);

// Para onde levar a tela ao tocar num item da fila (o mesmo formato da busca).
export const pickOf = (item) =>
  item.targetKind === "pescador" ? { buildingId: item.buildingId, pescadorId: item.targetId, boxId: item.boxId } : { buildingId: item.buildingId, kanbanId: item.targetId, slotId: item.boxId, open: true };
