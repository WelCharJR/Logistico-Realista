// Fechamento de turno contra FOD: a pessoa confere o painel e confirma; fica salvo quem, quando e o
// que estava fora naquela hora (uma foto, não muda depois). Sem React, para testar no Node.
import { badgeText } from "./badges.js";

export const NOTE_MAX = 500;
const ITEMS_MAX = 200;

// groups = fodByArea(...) do hangar aberto
export function closingRow({ buildingId, buildingName = "", groups, note = "" }) {
  const items = groups.flatMap((g) => g.items.map((i) => ({ tool: i.checkout.toolLabel, area: g.name, by: i.checkout.takenByName || "", hours: i.hours, ...(badgeText(i.checkout) && { badge: badgeText(i.checkout) }) })));
  const text = (note || "").trim().slice(0, NOTE_MAX);
  return {
    building_id: buildingId,
    building_name: (buildingName || "").slice(0, 120),
    out_count: items.length,
    overdue_count: groups.reduce((n, g) => n + g.overdue, 0),
    items: items.slice(0, ITEMS_MAX),
    note: text || null,
  };
}

export const closingFromRow = (r) => ({
  id: r.id,
  buildingId: r.building_id,
  byName: r.closed_by_name || "Alguém",
  at: r.closed_at,
  outCount: r.out_count || 0,
  overdueCount: r.overdue_count || 0,
  items: Array.isArray(r.items) ? r.items : [],
  note: r.note || "",
  clean: !r.out_count,
});

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const closingText = (c) =>
  c.outCount ? plural(c.outCount, "ferramenta fora", "ferramentas fora") + (c.overdueCount ? ` · ${plural(c.overdueCount, "atrasada", "atrasadas")}` : "") : "Tudo no lugar";
