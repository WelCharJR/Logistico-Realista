import { isDue, isoWeekday, periodKey } from "./period.js";

// Dia em que o combinado venceu no período atual (00:00 local).
function dueDate(combo, date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (combo.every === "month") d.setDate(combo.day);
  else d.setDate(d.getDate() - (isoWeekday(date) - combo.day));
  return d.toISOString();
}

const EVERY = { week: 7, month: 28 }; // último dia válido de cada um

// Combinados de reposição recorrente de um kanban ou pescador: [{ id, boxes, every, day }].
export function normalizeRecurring(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c) => c && EVERY[c.every])
    .map((c, i) => {
      const boxes = [...new Set((Array.isArray(c.boxes) ? c.boxes : []).filter((b) => typeof b === "string" && b))];
      const day = Math.min(EVERY[c.every], Math.max(1, Math.round(Number(c.day)) || 1));
      const since = typeof c.since === "string" && Number.isFinite(Date.parse(c.since)) ? { since: c.since } : {};
      return { id: typeof c.id === "string" && c.id ? c.id : `c${i + 1}`, boxes, every: c.every, day, ...since };
    })
    .filter((c) => c.boxes.length);
}

export const boxKey = (buildingId, targetKind, targetId, boxId) => `${buildingId}|${targetKind}|${targetId}|${boxId}`;
const rowKey = (r) => boxKey(r.building_id, r.target_kind, r.target_id, r.box_id);
const OPEN = new Set(["aberto", "recolhido", "pronto"]);
export const isOpen = (r) => OPEN.has(r.status);

function* targets(factory) {
  for (const b of factory?.buildings || []) {
    if (b.type !== "hangar" || !b.content) continue;
    for (const k of b.content.kanbans || []) yield { building: b, kind: "kanban", target: k };
    for (const p of b.content.pescadores || []) yield { building: b, kind: "pescador", target: p };
  }
}

// Caixas de combinados vencidos no período atual que ainda não têm registro nesse período
// nem um pedido aberto para a mesma caixa.
export function dueRecurring(factory, requests, date) {
  const done = new Set(requests.filter((r) => r.period).map((r) => `${rowKey(r)}|${r.period}`));
  const open = new Set(requests.filter(isOpen).map(rowKey));
  const out = new Map();
  for (const { building, kind, target } of targets(factory)) {
    for (const combo of normalizeRecurring(target.recurring)) {
      if (!isDue(combo, date)) continue;
      const period = periodKey(combo.every, date);
      for (const boxId of combo.boxes) {
        const key = boxKey(building.id, kind, target.id, boxId);
        if (done.has(`${key}|${period}`) || open.has(key) || out.has(key)) continue;
        // combinado salvo depois do dia: só vale a partir de quando foi salvo (não reabastece o passado)
        const due = dueDate(combo, date);
        out.set(key, { buildingId: building.id, targetKind: kind, targetId: target.id, boxId, period, dueAt: combo.since && combo.since > due ? combo.since : due });
      }
    }
  }
  return [...out.values()];
}

export { targets };

// Combinado de uma caixa: { every, day } ou null.
export function boxRecurring(recurring, boxId) {
  const c = normalizeRecurring(recurring).find((x) => x.boxes.includes(boxId));
  return c ? { every: c.every, day: c.day } : null;
}

// Põe a caixa num combinado (junta com o de mesma frequência e dia) ou tira (every = null).
export function setBoxRecurring(recurring, boxId, every, day = 1, now = new Date().toISOString()) {
  const list = normalizeRecurring(recurring).map((c) => ({ ...c, boxes: c.boxes.filter((b) => b !== boxId) }));
  if (every) {
    const [norm] = normalizeRecurring([{ id: "x", boxes: [boxId], every, day }]);
    const same = list.find((c) => c.every === norm.every && c.day === norm.day);
    if (same) same.boxes.push(boxId);
    else list.push({ ...norm, id: `c${Date.now().toString(36)}${list.length}`, since: now });
  }
  return list.filter((c) => c.boxes.length);
}
