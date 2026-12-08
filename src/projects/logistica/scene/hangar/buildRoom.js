import * as THREE from "three";
import { ROOM, ROOM_TYPES } from "../../domain/rooms/room.js";
import { STAIR_RUN, roomRect, stairRect } from "../../domain/rooms/roomPlacement.js";
import { addBox, mat, textTexture } from "../core/theme.js";
import { isEntrance } from "../../domain/rooms/entrances.js";
import { upperCorridors } from "../../domain/rooms/corridor.js";
import { buildEntrance } from "./buildEntrance.js";

// Uma sala do hangar: caixa de divisória encostada na parede comprida, com porta, janelas, placa
// com o nome e faixa na cor do tipo. A sala do andar de cima fica sobre uma laje a 3,5 m, com
// varanda e guarda-corpo na frente (ou a passarela das entradas), escada própria opcional e colunas.
// A entrada de pessoas tem desenho próprio (buildEntrance.js).
// Coordenadas locais: a parede do hangar em z = 0 e a sala para +z (a da frente gira 180°).

const H = ROOM.storey - 0.2; // pé-direito livre (laje de 0,2 m por cima)
const T = 0.12; // espessura da divisória
const BALCONY = 1.2;
const COLOR = { wall: "#eef0f3", trim: "#c9ced6", skirt: "#5d6673", glass: "#9fb6e8", door: "#7a8494", slab: "#d9dde3", steel: "#59616d", rail: "#8a929e" };
const M = () => ({
  wall: mat(COLOR.wall, { roughness: 0.85 }),
  trim: mat(COLOR.trim, { roughness: 0.7 }),
  skirt: mat(COLOR.skirt, { roughness: 0.7 }),
  glass: mat(COLOR.glass, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55 }),
  door: mat(COLOR.door, { roughness: 0.5 }),
  slab: mat(COLOR.slab, { roughness: 0.8 }),
  steel: mat(COLOR.steel, { roughness: 0.45, metalness: 0.5 }),
  rail: mat(COLOR.rail, { roughness: 0.4, metalness: 0.5 }),
});

// Texto da placa: até 28 caracteres (letras, não bytes), senão corta com "…".
export function plateText(name) {
  const chars = [...String(name || "")];
  return chars.length <= 28 ? chars.join("") : chars.slice(0, 27).join("") + "…";
}

// Janelas na fachada: uma a cada 4 m de comprimento, no máximo 4, fora do lugar da porta.
export const windowCount = (length) => Math.min(4, Math.floor(length / 4));

function facade(room, m, y0) {
  const g = new THREE.Group();
  const L = room.length;
  const z = room.depth - T / 2;
  addBox(g, L, H, T, 0, y0 + H / 2, z, m.wall, { radius: 0.02 });
  addBox(g, L, 0.18, T + 0.04, 0, y0 + 0.09, z, m.skirt, { radius: 0.01, cast: false });
  const doorX = -L / 2 + Math.min(1.4, L / 4);
  addBox(g, 1, 2.1, 0.06, doorX, y0 + 1.05, room.depth + 0.01, m.door, { radius: 0.02, cast: false });
  const n = windowCount(L);
  for (let i = 0; i < n; i++) {
    const wx = doorX + 1.2 + ((L / 2 - 0.6 - (doorX + 1.2)) * (i + 0.5)) / n;
    addBox(g, Math.min(1.6, L / (n + 1) - 0.3), 1.1, 0.05, wx, y0 + 1.7, room.depth + 0.01, m.glass, { radius: 0.02, cast: false });
  }
  // faixa na cor do tipo e placa com o nome em cima da porta
  addBox(g, L, 0.14, 0.05, 0, y0 + H - 0.07, room.depth + 0.02, mat(ROOM_TYPES[room.type].color, { roughness: 0.5 }), { radius: 0.01, cast: false });
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.42),
    new THREE.MeshBasicMaterial({ toneMapped: false, map: textTexture(plateText(room.name), { width: 640, height: 112, bg: "#ffffff", fg: "#1d2433", font: "700 52px Inter, system-ui, sans-serif", radius: 16 }) }),
  );
  plate.position.set(Math.max(-L / 2 + 1.25, Math.min(L / 2 - 1.25, doorX)), y0 + 2.5, room.depth + 0.04);
  g.add(plate);
  return g;
}

function shell(g, room, m, y0) {
  const L = room.length,
    D = room.depth;
  [-1, 1].forEach((s) => addBox(g, T, H, D, s * (L / 2 - T / 2), y0 + H / 2, D / 2, m.wall, { radius: 0.02 }));
  addBox(g, L, 0.2, D, 0, y0 + H + 0.1, D / 2, m.slab, { radius: 0.02 }); // teto/laje
  addBox(g, L, 0.06, D, 0, y0 + 0.03, D / 2, m.trim, { radius: 0.01, cast: false }); // piso
}

// Andar de cima: laje de piso; varanda com guarda-corpo (onde não passa a passarela das entradas),
// escada própria (se tiver) e colunas na frente onde não há sala do térreo embaixo.
function upper(g, room, m, { bounds, rooms, toLocal }) {
  const L = room.length,
    D = room.depth,
    Y = ROOM.storey;
  addBox(g, L, 0.25, D, 0, Y - 0.125, D / 2, m.slab, { radius: 0.02 });
  const corridor = upperCorridors([room, ...rooms], bounds).find((c) => c.wall === room.wall);
  if (corridor) {
    // a passarela cobre a frente da sala: o piso de cima vai até ela quando a sala é mais rasa
    if (corridor.depth > D) addBox(g, L, 0.25, corridor.depth - D, 0, Y - 0.125, (D + corridor.depth) / 2, m.slab, { radius: 0.02 });
    g.userData.columns = 0;
  }
  const stair = stairRect(room, bounds, rooms);
  const sx = stair ? toLocal(stair) : null;
  if (!corridor) {
    // varanda na frente da sala, indo até a escada
    const v = new THREE.Group();
    v.name = "balcony";
    const v0 = Math.min(-L / 2, sx ? sx.minX : -L / 2),
      v1 = Math.max(L / 2, sx ? sx.maxX : L / 2);
    addBox(v, v1 - v0, 0.15, BALCONY, (v0 + v1) / 2, Y - 0.075, D + BALCONY / 2, m.slab, { radius: 0.02 });
    addBox(v, v1 - v0, 0.05, 0.05, (v0 + v1) / 2, Y + 1.05, D + BALCONY - 0.03, m.rail, { radius: 0.02 });
    for (let x = v0; x <= v1 + 1e-6; x += Math.max(0.5, (v1 - v0) / Math.ceil((v1 - v0) / 1.2))) addBox(v, 0.05, 1.05, 0.05, x, Y + 0.525, D + BALCONY - 0.03, m.rail, { radius: 0.01, cast: false });
    g.add(v);
  }
  if (sx) {
    // escada própria: degraus da parede (chão) até a ponta de dentro (3,5 m), com corrimão
    const st = new THREE.Group();
    st.name = "stair";
    const steps = 14,
      w = sx.maxX - sx.minX,
      cx = (sx.minX + sx.maxX) / 2;
    for (let i = 0; i < steps; i++) addBox(st, w, 0.05, STAIR_RUN / steps + 0.02, cx, ((i + 1) * Y) / steps, ((i + 0.5) * STAIR_RUN) / steps, m.steel, { radius: 0.01, cast: false });
    const len = Math.hypot(STAIR_RUN, Y);
    const rail = addBox(st, 0.05, 0.05, len, sx.maxX - 0.03, Y / 2 + 0.95, STAIR_RUN / 2, m.rail, { radius: 0.02, cast: false });
    rail.rotation.x = -Math.atan2(Y, STAIR_RUN);
    g.add(st);
  }
  if (corridor) return; // as colunas da passarela seguram a frente
  // colunas na frente (cantos de fora) onde não há sala do térreo embaixo
  const below = rooms.filter((o) => o.floor === 0 && o.wall === room.wall).map((o) => roomRect(o, bounds));
  const front = roomRect(room, bounds);
  const columns = [];
  [front.minX + 0.15, front.maxX - 0.15].forEach((wx, i) => {
    if (below.some((b) => wx > b.minX && wx < b.maxX)) return;
    columns.push(addBox(g, 0.2, Y, 0.2, (i ? 1 : -1) * (L / 2 - 0.15), Y / 2, D + BALCONY - 0.15, m.steel, { radius: 0.02 }));
  });
  g.userData.columns = columns.length;
}

export function buildRoom(room, bounds, { rooms = [] } = {}) {
  if (isEntrance(room)) return buildEntrance(room, bounds, { rooms });
  const m = M();
  const g = new THREE.Group();
  const back = room.wall === "back";
  const wallZ = back ? bounds.minZ : bounds.maxZ;
  g.position.set(room.x, 0, wallZ);
  if (!back) g.rotation.y = Math.PI;
  // retângulo do mundo → coordenadas locais (x e z relativos à sala; na frente o giro inverte os dois)
  const toLocal = (r) => (back ? { minX: r.minX - room.x, maxX: r.maxX - room.x } : { minX: room.x - r.maxX, maxX: room.x - r.minX });
  const y0 = room.floor === 1 ? ROOM.storey : 0;
  shell(g, room, m, y0);
  const cut = facade(room, m, y0);
  g.add(cut);
  if (room.floor === 1) upper(g, room, m, { bounds, rooms: rooms.filter((o) => o.id !== room.id), toLocal });
  else g.userData.columns = 0;
  Object.assign(g.userData, { id: room.id, kind: "room", cut, wall: room.wall, halfX: room.length / 2, halfZ: room.depth / 2 });
  return g;
}
