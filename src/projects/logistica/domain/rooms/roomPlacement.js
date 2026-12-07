// Onde uma sala pode ficar. Tudo em retângulos alinhados aos eixos (as salas não giram):
// { minX, maxX, minZ, maxZ } no chão do hangar.
import { ROOM } from "./room.js";
import { entranceZones, hallBounds, minHallFor } from "../hangar/hallSize.js";
import { HALF, rectsOverlap } from "../hangar/placement.js";
import { hasModel, stationObstacle } from "../hangar/stationLayout.js";

export const STAIR_RUN = 5; // comprimento da escada (sobe 3,5 m), da parede para dentro
const PERSON_DOOR = { half: 0.8 + 0.3 }; // porta de pessoas no centro da parede da frente (+ batente)

export const boundsOf = (layout) => hallBounds(layout.hall, { gates: layout.gates, docks: layout.docks });
const overlap = (a, b) => a.minX < b.maxX - 1e-9 && b.minX < a.maxX - 1e-9 && a.minZ < b.maxZ - 1e-9 && b.minZ < a.maxZ - 1e-9;
export const asOriented = (r) => ({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, rotation: 0, halfX: (r.maxX - r.minX) / 2, halfZ: (r.maxZ - r.minZ) / 2 });

export function roomRect(room, b) {
  const [minX, maxX] = [room.x - room.length / 2, room.x + room.length / 2];
  return room.wall === "back" ? { minX, maxX, minZ: b.minZ, maxZ: b.minZ + room.depth } : { minX, maxX, minZ: b.maxZ - room.depth, maxZ: b.maxZ };
}

const sameStrip = (a, b) => a.wall === b.wall && a.floor === b.floor && a.id !== b.id;

// Escada da sala de cima: na lateral de menor x se couber (dentro do hangar e fora das salas do
// térreo), senão na de maior x; null se não couber em nenhuma.
export function stairRect(room, b, rooms = []) {
  if (room.floor !== 1) return null;
  const r = roomRect(room, b);
  const [z0, z1] = room.wall === "back" ? [b.minZ, b.minZ + STAIR_RUN] : [b.maxZ - STAIR_RUN, b.maxZ];
  const ground = rooms.filter((o) => o.floor === 0 && o.wall === room.wall).map((o) => roomRect(o, b));
  for (const [x0, x1] of [[r.minX - ROOM.stairWidth, r.minX], [r.maxX, r.maxX + ROOM.stairWidth]]) {
    const s = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 };
    if (x0 >= b.minX + ROOM.endGap && x1 <= b.maxX - ROOM.endGap && !ground.some((g) => overlap(g, s))) return s;
  }
  return null;
}

// Retângulos que ocupam o chão (salas do térreo e escadas das de cima), com o id da sala.
export function roomFootprints(layout, b = boundsOf(layout)) {
  const rooms = layout.rooms || [];
  return rooms.flatMap((r) => {
    const rect = r.floor === 0 ? roomRect(r, b) : stairRect(r, b, rooms);
    return rect ? [{ id: r.id, rect }] : [];
  });
}

// Móvel ou estação que o retângulo cobre ({ kind, id }) — rotas e áreas comuns não contam.
function groundBlock(rect, layout) {
  const box = asOriented(rect);
  const lists = [["kanban", layout.kanbans], ["cabinet", layout.cabinets], ["pescador", layout.pescadores]];
  for (const [kind, list] of lists) for (const o of list || []) if (rectsOverlap(box, { x: o.x, z: o.z, rotation: o.rotation || 0, ...HALF[kind] })) return { kind, id: o.id };
  for (const area of layout.areas || []) {
    if (!hasModel(area.type)) continue;
    const ob = stationObstacle(area);
    if (ob && rectsOverlap(box, ob)) return { kind: "area", id: area.id };
  }
  return null;
}

const coversDoor = (rect, wall, b) => wall === "front" && rect.maxZ >= b.maxZ - 1e-9 && rect.minX < PERSON_DOOR.half && rect.maxX > -PERSON_DOOR.half;

// Checagens de chão de um retângulo (sala do térreo ou escada).
function floorProblem(rect, wall, layout, b, selfId) {
  if (coversDoor(rect, wall, b)) return { kind: "door" };
  if (entranceZones(b).some((z) => overlap(z, rect))) return { kind: "entrance" };
  const other = roomFootprints(layout, b).find((f) => f.id !== selfId && overlap(f.rect, rect));
  if (other) return { kind: "room", id: other.id };
  return groundBlock(rect, layout);
}

export function roomProblem(room, layout) {
  const b = boundsOf(layout);
  const r = roomRect(room, b);
  if (r.minX < b.minX + ROOM.endGap - 1e-9 || r.maxX > b.maxX - ROOM.endGap + 1e-9 || room.depth > b.depth / 2 - 1) return { kind: "wall" };
  const peer = (layout.rooms || []).find((o) => sameStrip(o, room) && overlap(roomRect(o, b), r));
  if (peer) return { kind: "room", id: peer.id };
  if (room.floor === 1) {
    if (b.height < ROOM.upperMinHeight) return { kind: "height" };
    const others = (layout.rooms || []).filter((o) => o.id !== room.id);
    const s = stairRect(room, b, others);
    return s ? floorProblem(s, room.wall, { ...layout, rooms: others }, b, room.id) : { kind: "stair" };
  }
  return floorProblem(r, room.wall, layout, b, room.id);
}

// Avisos de uma sala já salva (nada é movido sozinho).
export function roomWarnings(room, layout) {
  const b = boundsOf(layout);
  const rect = room.floor === 0 ? roomRect(room, b) : stairRect(room, b, layout.rooms || []);
  if (!rect) return room.floor === 1 ? ["Sala sem lugar para a escada"] : [];
  const out = [];
  if (entranceZones(b).some((z) => overlap(z, rect))) out.push("Esta sala bloqueia uma entrada");
  if (groundBlock(rect, layout)) out.push("Sala em cima de outro item");
  return out;
}

const snap = (v) => Math.round(v / ROOM.step) * ROOM.step;
export function slideRoom(room, x, b) {
  const lo = b.minX + ROOM.endGap + room.length / 2;
  const hi = b.maxX - ROOM.endGap - room.length / 2;
  return { ...room, x: Math.min(hi, Math.max(lo, snap(x))) };
}

export const pickWall = (z) => (z > 0 ? "front" : "back");

// x livre mais perto do pedido (de 0,5 em 0,5 m dos dois lados), ou null.
export function findRoomSpot(layout, room) {
  const b = boundsOf(layout);
  const start = slideRoom(room, room.x, b).x;
  for (let d = 0; d <= b.width; d += ROOM.step) {
    for (const x of d ? [start + d, start - d] : [start]) {
      const cand = slideRoom(room, x, b);
      if (Math.abs(cand.x - x) > 1e-9) continue;
      if (!roomProblem(cand, layout)) return cand.x;
    }
  }
  return null;
}

// Altura mínima do hangar pelas salas (0 se não há sala no andar de cima).
export const upperRoomsNeedHeight = (layout) => ((layout.rooms || []).some((r) => r.floor === 1) ? ROOM.upperMinHeight : 0);

// O conteúdo cabe neste hangar? (desfazer do hangar: o tamanho e a altura são do pátio)
export function layoutFitsHall(layout, hall) {
  const min = minHallFor(layout);
  return min.width <= hall.width && min.depth <= hall.depth && (hall.height ?? Infinity) >= upperRoomsNeedHeight(layout);
}

// Onde os enfeites (carregador, empilhadeiras) não podem ficar: salas do térreo, escadas e as
// faixas livres dos portões e entradas.
export const propsKeepOut = (layout, b = boundsOf(layout)) => [...entranceZones(b), ...roomFootprints(layout, b).map((f) => f.rect)];

// Altura do letreiro "HANGAR DIGITAL" (centro da parede do fundo, |x| ≤ 5,2): 5,4 m; se uma sala de
// cima o cobre, sobe para 7,6 m (precisa de 8,4 m de parede); senão null (vai para a parede da frente).
export const SIGN = { halfX: 5.2, y: 5.4, raisedY: 7.6, raisedMinHeight: 8.4 };
export function signHeight(rooms, b) {
  const covered = (rooms || []).some((r) => r.floor === 1 && r.wall === "back" && r.x - r.length / 2 < SIGN.halfX && r.x + r.length / 2 > -SIGN.halfX);
  if (!covered) return SIGN.y;
  return b.height >= SIGN.raisedMinHeight ? SIGN.raisedY : null;
}
