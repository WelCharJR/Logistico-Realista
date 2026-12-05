import { emptySlots } from "./layout.js";
import { addCabinet } from "../tools/cabinetEdits.js";

// Criar e apagar objetos do hangar (celular: "+" e a bolha "Apagar").
const LISTS = ["kanbans", "cabinets", "areas", "paths"];

export function removeItem(layout, id) {
  const key = LISTS.find((k) => (layout[k] || []).some((o) => o.id === id));
  if (!key) return layout;
  return { ...layout, [key]: layout[key].filter((o) => o.id !== id) };
}

export function addKanbanAt(layout, { x, z }) {
  const id = "K-" + String(Date.now()).slice(-4);
  return { id, layout: { ...layout, kanbans: [...(layout.kanbans || []), { id, name: "Novo kanban", x, z, rotation: 0, slots: emptySlots() }] } };
}

export const addCabinetAt = (layout, { x, z }) => addCabinet(layout, "", x, z);
