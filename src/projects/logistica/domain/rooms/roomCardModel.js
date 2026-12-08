// O que o cartão da sala mostra (PC e celular): tipos, andar, escada própria, separada, limites de
// tamanho (a profundidade é a do bloco da parede) e
// se dá para apagar (a última entrada do hangar não sai).
import { ENTRANCE, ROOM, ROOM_TYPES } from "./room.js";
import { depthRange } from "./block.js";
import { isEntrance, isLastEntrance } from "./entrances.js";

export function roomCardModel(room, layout) {
  const entrance = isEntrance(room);
  const last = entrance && isLastEntrance(layout, room.id);
  return {
    types: Object.entries(ROOM_TYPES).map(([value, t]) => ({ value, label: t.label })),
    showFloor: !entrance,
    showOwnStair: room.floor === 1,
    showSeparate: room.floor === 1,
    ranges: {
      length: entrance ? [ENTRANCE.minLength, ENTRANCE.maxLength] : [ROOM.minLength, ROOM.maxLength],
      depth: depthRange(layout.rooms || [], room.wall), // profundidade do bloco da parede
    },
    canRemove: !last,
    removeHint: last ? "O hangar precisa de pelo menos uma entrada" : null,
  };
}
