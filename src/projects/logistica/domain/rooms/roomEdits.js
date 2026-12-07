// Mudanças numa sala: passam pela normalização (limites) e pelas regras de lugar; recusa sem mudar nada.
import { ROOM, ROOM_TYPES, normalizeRoom } from "./room.js";
import { roomProblem } from "./roomPlacement.js";

export const ROOM_ERRORS = {
  missing: "Sala não encontrada",
  place: "Não cabe aqui",
  height: "O andar de cima precisa de um hangar com 8 m de altura",
};

export function updateRoom(layout, id, patch) {
  const old = (layout.rooms || []).find((r) => r.id === id);
  if (!old) return { error: ROOM_ERRORS.missing };
  const next = { ...old, ...patch };
  // nome padrão acompanha o tipo; nome escolhido pela pessoa fica
  if (patch.type && patch.name === undefined && old.name === ROOM_TYPES[old.type]?.label) next.name = ROOM_TYPES[patch.type]?.label ?? old.name;
  const room = normalizeRoom(next);
  // nome enquanto digita: fica como veio (só o limite); espaços e o vazio se acertam ao abrir
  if (typeof patch.name === "string") room.name = [...patch.name].slice(0, ROOM.nameMax).join("");
  // só o lugar passa pelas regras: sala já numa sobreposição tolerada continua renomeável
  const PLACE = ["x", "wall", "length", "depth", "floor"];
  const moved = PLACE.some((k) => room[k] !== normalizeRoom(old)[k]);
  const problem = moved && roomProblem(room, layout);
  if (problem) return { error: problem.kind === "height" ? ROOM_ERRORS.height : ROOM_ERRORS.place, problem };
  return { layout: { ...layout, rooms: layout.rooms.map((r) => (r.id === id ? room : r)) } };
}

// Nome ao sair do campo: sem espaços nas pontas; em branco volta ao nome do tipo.
export const finishName = (room, name) => normalizeRoom({ ...room, name }).name;

export const removeRoom = (layout, id) => ({ ...layout, rooms: (layout.rooms || []).filter((r) => r.id !== id) });
