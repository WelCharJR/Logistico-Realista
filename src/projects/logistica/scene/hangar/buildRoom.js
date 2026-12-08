import * as THREE from "three";
import { ROOM, ROOM_TYPES } from "../../domain/rooms/room.js";
import { BLOCK } from "../../domain/rooms/block.js";
import { STAIR_RUN, stairRect } from "../../domain/rooms/roomPlacement.js";
import { isEntrance } from "../../domain/rooms/entrances.js";
import { addBox, mat } from "../core/theme.js";
import { buildEntrance } from "./buildEntrance.js";
import { T, blockMats, plate, wallRun } from "./blockKit.js";

export { plateText } from "./blockKit.js";

// Uma sala é o seu trecho do bloco da parede: piso, divisórias nas pontas e o pedaço da parede de
// dentro com porta, janela, faixa na cor do tipo e placa. A do térreo abre para o hangar; a de cima
// fica contra a parede de fora, com a parede para o corredor (porta) a depth − 1,5 m — a "separada"
// vai até a parede de dentro, fora do corredor. Lajes, teto, vãos fechados e o corredor são do bloco
// (buildAnnex.js). A entrada tem desenho próprio (buildEntrance.js).
// Coordenadas locais: a parede do hangar em z = 0 e a sala para +z (a da frente gira 180°).

const H = ROOM.storey;
// Janelas na parede de dentro: uma a cada 4 m de comprimento, no máximo 4, fora do lugar da porta.
export const windowCount = (length) => Math.min(4, Math.floor(length / 4));

function windows(L, doorX) {
  const n = windowCount(L);
  const out = [];
  for (let i = 0; i < n; i++) {
    const span = (L / 2 - 0.4 - (doorX + 0.9)) / n;
    const c = doorX + 0.9 + span * (i + 0.5);
    const w = Math.min(1.6, span - 0.4);
    if (w > 0.4) out.push({ a: c - w / 2, b: c + w / 2, top: 2.3, sill: 1, kind: "glass" });
  }
  return out;
}

export function buildRoom(room, bounds, { rooms = [] } = {}) {
  if (isEntrance(room)) return buildEntrance(room, bounds, { rooms });
  const m = blockMats();
  const g = new THREE.Group();
  const back = room.wall === "back";
  g.position.set(room.x, 0, back ? bounds.minZ : bounds.maxZ);
  if (!back) g.rotation.y = Math.PI;
  const L = room.length,
    D = room.depth;
  const up = room.floor === 1;
  const y0 = up ? H : 0;
  const deep = up && !room.separate ? D - BLOCK.corridor : D; // a de cima deixa o corredor na frente
  const shell = new THREE.Group();
  shell.name = "room-shell";
  g.add(shell);
  addBox(shell, L, 0.06, deep, 0, y0 + 0.13, deep / 2, m.floor, { radius: 0.01, cast: false });
  [-1, 1].forEach((s) => addBox(shell, T, H - 0.25, deep, s * (L / 2 - T / 2), y0 + 0.13 + (H - 0.25) / 2, deep / 2, m.wall, { radius: 0.02 }));
  const doorX = -L / 2 + Math.min(1.4, L / 4);
  const color = mat(ROOM_TYPES[room.type].color, { roughness: 0.5 });
  if (!up || !room.separate) {
    // parede da frente da sala: a de dentro do bloco (térreo) ou a do corredor (de cima)
    wallRun(shell, m, { x0: -L / 2, x1: L / 2, z: deep - T / 2, y0: y0 + 0.13, h: H - 0.25, openings: [{ a: doorX - 0.5, b: doorX + 0.5, top: 2.1, kind: "door" }, ...(up ? [] : windows(L, doorX))] });
    addBox(shell, L, 0.14, 0.05, 0, y0 + H - 0.35, deep + 0.02, color, { radius: 0.01, cast: false });
  }
  // placa virada para o hangar, na parede de dentro do bloco (no andar de cima, acima das janelas)
  plate(g, room.name, Math.max(-L / 2 + 1.25, Math.min(L / 2 - 1.25, doorX)), up ? H + 3 : 2.55, D + 0.06);
  if (up && room.ownStair !== false) ownStair(g, room, m, bounds, rooms);
  Object.assign(g.userData, { id: room.id, kind: "room", wall: room.wall, halfX: L / 2, halfZ: D / 2, columns: 0 });
  return g;
}

// Escada própria da sala de cima (raro): no chão do hangar, ao lado da sala, até a ponta de dentro.
function ownStair(g, room, m, bounds, rooms) {
  const s = stairRect(room, bounds, rooms.filter((o) => o.id !== room.id));
  if (!s) return;
  const back = room.wall === "back";
  const sx = back ? { minX: s.minX - room.x, maxX: s.maxX - room.x } : { minX: room.x - s.maxX, maxX: room.x - s.minX };
  const st = new THREE.Group();
  st.name = "stair";
  const steps = 14,
    w = sx.maxX - sx.minX,
    cx = (sx.minX + sx.maxX) / 2;
  for (let i = 0; i < steps; i++) addBox(st, w, 0.05, STAIR_RUN / steps + 0.02, cx, ((i + 1) * H) / steps, ((i + 0.5) * STAIR_RUN) / steps, m.steel, { radius: 0.01, cast: false });
  const rail = addBox(st, 0.05, 0.05, Math.hypot(STAIR_RUN, H), sx.maxX - 0.03, H / 2 + 0.95, STAIR_RUN / 2, m.rail, { radius: 0.02, cast: false });
  rail.rotation.x = -Math.atan2(H, STAIR_RUN);
  g.add(st);
}
