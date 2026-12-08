// O que o cartão da sala mostra (PC e celular): tipos, andar, escada própria, limites de tamanho e
// se dá para apagar (a última entrada do hangar não sai).
import { ENTRANCE, ROOM, ROOM_TYPES } from "./room.js";
import { isEntrance, isLastEntrance } from "./entrances.js";

export function roomCardModel(room, layout) {
  const entrance = isEntrance(room);
  const last = entrance && isLastEntrance(layout, room.id);
  return {
    types: Object.entries(ROOM_TYPES).map(([value, t]) => ({ value, label: t.label })),
    showFloor: !entrance,
    showOwnStair: room.floor === 1,
    ranges: entrance
      ? { length: [ENTRANCE.minLength, ENTRANCE.maxLength], depth: [ENTRANCE.minDepth, ENTRANCE.maxDepth] }
      : { length: [ROOM.minLength, ROOM.maxLength], depth: [ROOM.minDepth, ROOM.maxDepth] },
    canRemove: !last,
    removeHint: last ? "O hangar precisa de pelo menos uma entrada" : null,
  };
}
