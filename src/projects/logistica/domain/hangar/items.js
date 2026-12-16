import { dropFrom } from "../tools/brocario.js";
import { emptySlots } from "./layout.js";
import { addCabinet } from "../tools/cabinetEdits.js";
import { addBrocario } from "../tools/brocarioEdits.js";
import { addPescador } from "../pescador/pescadorEdits.js";
import { newRoom, nextRoomId } from "../rooms/room.js";
import { isLastEntrance } from "../rooms/entrances.js";
import { fitWalls, placeOnWall } from "../rooms/block.js";

// Criar e apagar objetos do hangar (celular: "+" e a bolha "Apagar").
const LISTS = ["kanbans", "cabinets", "brocarios", "pescadores", "rooms", "areas", "paths"];

// force: tira mesmo a última entrada (só para desistir de uma recém-criada — o hangar volta como era)
export function removeItem(layout, id, { force = false } = {}) {
  if (!force && isLastEntrance(layout, id)) return layout; // o hangar precisa de pelo menos uma entrada
  const key = LISTS.find((k) => (layout[k] || []).some((o) => o.id === id));
  if (!key) return layout;
  const brocarios = key === "pescadores" ? { brocarios: dropFrom(layout.brocarios, layout.pescadores.find((p) => p.id === id)) } : {}; // o brocário de cima desce
  return { ...layout, [key]: layout[key].filter((o) => o.id !== id), ...brocarios };
}

// Depois do maior número em uso: o id antigo (4 dígitos do relógio) podia repetir e um kanban mexia
// no outro; e o menor livre devolveria o id de um kanban apagado aos pedidos de reposição dele.
export function nextKanbanId(kanbans) {
  const top = Math.max(0, ...(kanbans || []).map((k) => Number(/^K-(\d+)$/.exec(k.id)?.[1] || 0)));
  return "K-" + String(top + 1).padStart(2, "0");
}

export function addKanbanAt(layout, { x, z }) {
  const id = nextKanbanId(layout.kanbans);
  return { id, layout: { ...layout, kanbans: [...(layout.kanbans || []), { id, name: "Novo kanban", x, z, rotation: 0, slots: emptySlots() }] } };
}

export const addCabinetAt = (layout, { x, z }) => addCabinet(layout, "", x, z);
export const addBoardAt = (layout, { x, z }) => addCabinet(layout, "", x, z, "quadro");
export const addBrocarioAt = (layout, { x, z }) => addBrocario(layout, "", x, z);
export const addPescadorAt = (layout, { x, z }) => addPescador(layout, "", x, z);

// Sala nova no x pedido da parede (o lugar livre é escolhido por quem chama, com findRoomSpot).
export function addRoomAt(layout, { type, wall, x }) {
  const id = nextRoomId(layout.rooms);
  const room = placeOnWall(newRoom(type, wall, x, id), layout.rooms || []); // profundidade do bloco da parede
  return { id, layout: { ...layout, rooms: fitWalls([...(layout.rooms || []), room]) } };
}

// Apagar guardando o que saiu (lista e posição), para o "Desfazer" do celular pôr de volta só ele,
// sem desfazer outras mudanças feitas depois. removed: { key, index, item } | null.
export function removeWithUndo(layout, id) {
  const key = LISTS.find((k) => (layout[k] || []).some((o) => o.id === id));
  if (!key || isLastEntrance(layout, id)) return { layout, removed: null };
  const index = layout[key].findIndex((o) => o.id === id);
  return { layout: removeItem(layout, id), removed: { key, index, item: layout[key][index] } };
}

export function restoreItem(layout, removed) {
  if (!removed) return layout;
  const list = layout[removed.key] || [];
  if (list.some((o) => o.id === removed.item.id)) return layout;
  const next = [...list];
  next.splice(Math.min(removed.index, next.length), 0, removed.item);
  return { ...layout, [removed.key]: next };
}
