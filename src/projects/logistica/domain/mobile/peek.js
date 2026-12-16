import { ROOM_TYPES } from "../rooms/room.js";
import { findStation } from "../stations/stations.js";

// Resumo da folha do celular quando ela está baixa: o que está selecionado ou a lista do hangar.
const count = (n, one, many) => n + " " + (n === 1 ? one : many);

export function peekFor({ layout, selected }) {
  const kanban = layout.kanbans.find((k) => k.id === selected);
  if (kanban) return { title: kanban.name || kanban.id, subtitle: count((kanban.slots || []).filter((s) => s.code || s.name).length, "caixa", "caixas") };
  const cabinet = (layout.cabinets || []).find((c) => c.id === selected);
  if (cabinet?.model === "quadro") return { title: cabinet.name || cabinet.id, subtitle: "Quadro · " + count(cabinet.drawers.reduce((n, d) => n + (d.tools || []).length, 0), "ferramenta", "ferramentas") };
  if (cabinet) return { title: cabinet.name || cabinet.id, subtitle: count((cabinet.drawers || []).length, "gaveta", "gavetas") };
  const brocario = (layout.brocarios || []).find((b) => b.id === selected);
  if (brocario) return { title: brocario.name || brocario.id, subtitle: count((brocario.bits || []).filter((b) => b.d).length, "broca", "brocas") };
  const pescador = (layout.pescadores || []).find((p) => p.id === selected);
  if (pescador) return { title: pescador.name || pescador.id, subtitle: count((pescador.boxes || []).length, "caixa", "caixas") };
  const room = (layout.rooms || []).find((r) => r.id === selected);
  if (room) return { title: room.name || room.id, subtitle: (ROOM_TYPES[room.type]?.label || "Sala") + " · " + (room.floor === 1 ? "andar de cima" : "térreo") };
  const area = layout.areas.find((a) => a.id === selected);
  if (area) return { title: area.name || area.id, subtitle: "Estação" };
  const hit = findStation(layout, selected);
  if (hit) return { title: "Estação " + hit.station.id, subtitle: hit.area.name || hit.area.id };
  const path = (layout.paths || []).find((p) => p.id === selected);
  if (path) return { title: path.name || path.id, subtitle: "Caminho" };
  return { title: "Lista", subtitle: count(layout.kanbans.length, "kanban", "kanbans") + " · " + count(layout.areas.length, "área", "áreas") };
}
