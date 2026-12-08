// Entradas de pessoas (salas do tipo "entrada"): o hangar com alguma entrada perde a porta fixa
// antiga do meio da frente, e a última entrada não pode sair.
import { newRoom, nextRoomId } from "./room.js";

export const isEntrance = (room) => room?.type === "entrada";
export const entrancesOf = (layout) => (layout.rooms || []).filter(isEntrance);
export const hasEntrances = (layout) => (layout.rooms || []).some(isEntrance);
export const isLastEntrance = (layout, id) => {
  const list = entrancesOf(layout);
  return list.length === 1 && list[0].id === id;
};

// Hangar sem entrada ganha uma no meio da frente (hangar novo e planta de exemplo).
export function withDefaultEntrance(layout) {
  if (hasEntrances(layout)) return layout;
  const rooms = layout.rooms || [];
  return { ...layout, rooms: [...rooms, newRoom("entrada", "front", 0, nextRoomId(rooms))] };
}
