// Mudanças numa sala: passam pela normalização (limites) e pelas regras de lugar; recusa sem mudar nada.
import { ROOM, defaultName, normalizeRoom } from "./room.js";
import { roomProblem } from "./roomPlacement.js";
import { isEntrance, isLastEntrance } from "./entrances.js";

export const ROOM_ERRORS = {
  missing: "Sala não encontrada",
  place: "Não cabe aqui",
  height: "O andar de cima precisa de um hangar com 8 m de altura",
  entranceBelow: "Em cima de uma entrada: a escada dela precisa de espaço",
  lastEntrance: "O hangar precisa de pelo menos uma entrada",
};
const errorOf = (kind) => (kind === "height" ? ROOM_ERRORS.height : kind === "entrance-below" ? ROOM_ERRORS.entranceBelow : ROOM_ERRORS.place);

export function updateRoom(layout, id, patch) {
  const old = (layout.rooms || []).find((r) => r.id === id);
  if (!old) return { error: ROOM_ERRORS.missing };
  const next = { ...old, ...patch };
  // nome padrão acompanha o tipo; nome escolhido pela pessoa fica
  if (patch.type && patch.name === undefined && old.name === defaultName(old.type)) next.name = defaultName(patch.type) ?? old.name;
  // subir para o andar de cima: sem escada própria (sobe pela das entradas), a não ser que peça
  if (next.floor === 1 && old.floor !== 1 && patch.ownStair === undefined) next.ownStair = false;
  const room = normalizeRoom(next);
  if (isLastEntrance(layout, id) && !isEntrance(room)) return { error: ROOM_ERRORS.lastEntrance };
  // nome enquanto digita: fica como veio (só o limite); espaços e o vazio se acertam ao abrir
  if (typeof patch.name === "string") room.name = [...patch.name].slice(0, ROOM.nameMax).join("");
  // só o lugar passa pelas regras: sala já numa sobreposição tolerada continua renomeável
  const PLACE = ["x", "wall", "length", "depth", "floor", "ownStair"];
  const moved = PLACE.some((k) => room[k] !== normalizeRoom(old)[k]) || isEntrance(room) !== isEntrance(old);
  const problem = moved && roomProblem(room, layout);
  if (problem) return { error: errorOf(problem.kind), problem };
  return { layout: { ...layout, rooms: layout.rooms.map((r) => (r.id === id ? room : r)) } };
}

// Nome ao sair do campo: sem espaços nas pontas; em branco volta ao nome do tipo.
export const finishName = (room, name) => normalizeRoom({ ...room, name }).name;

export const removeRoom = (layout, id) => ({ ...layout, rooms: (layout.rooms || []).filter((r) => r.id !== id) });
