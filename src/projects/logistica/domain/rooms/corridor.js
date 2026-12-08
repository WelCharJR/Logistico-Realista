// Andar de cima do bloco da parede: trechos de corredor por dentro (junto da parede de dentro) que
// ligam as salas de cima e a escada das entradas, e o acesso de cada sala de cima.
// Uma sala "separada" corta o corredor; a entrada encostada nela serve só a ela.
import { isEntrance } from "./entrances.js";

const edges = (r) => [r.x - r.length / 2, r.x + r.length / 2];
const touches = (a, b) => {
  const [a0, a1] = edges(a),
    [b0, b1] = edges(b);
  return Math.abs(a1 - b0) <= 0.01 || Math.abs(b1 - a0) <= 0.01;
};
const isSeparate = (r) => r.floor === 1 && r.separate === true;

// Trechos por parede, em ordem de x: { wall, minX, maxX, entrances: [id], rooms: [id] }. Só os que
// têm alguma sala de cima.
export function upperCorridors(rooms = [], _b) {
  const out = [];
  for (const wall of ["back", "front"]) {
    const on = rooms.filter((r) => r.wall === wall);
    const seps = on.filter(isSeparate);
    const items = on
      .filter((r) => (r.floor === 1 && !isSeparate(r)) || (isEntrance(r) && !seps.some((s) => touches(r, s))))
      .sort((a, b) => a.x - b.x);
    let seg = null;
    const flush = () => {
      if (seg?.rooms.length) out.push(seg);
      seg = null;
    };
    for (const it of items) {
      if (seg && seps.some((s) => s.x > seg.lastX && s.x < it.x)) flush();
      const [a, b] = edges(it);
      if (!seg) seg = { wall, minX: a, maxX: b, entrances: [], rooms: [] };
      seg.minX = Math.min(seg.minX, a);
      seg.maxX = Math.max(seg.maxX, b);
      (isEntrance(it) ? seg.entrances : seg.rooms).push(it.id);
      seg.lastX = it.x;
    }
    flush();
  }
  return out.map(({ lastX: _l, ...c }) => c);
}

// Sala de cima tem acesso: escada própria; ou, separada, uma entrada encostada nela; ou, ligada ao
// corredor, uma entrada no mesmo trecho.
export function upperAccess(room, rooms = []) {
  if (room.floor !== 1 || room.ownStair !== false) return true;
  if (isSeparate(room)) return rooms.some((r) => isEntrance(r) && r.wall === room.wall && touches(r, room));
  const seg = upperCorridors(rooms).find((c) => c.rooms.includes(room.id));
  return !!seg && seg.entrances.length > 0;
}
