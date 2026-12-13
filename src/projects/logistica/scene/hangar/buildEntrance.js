import * as THREE from "three";
import { ROOM } from "../../domain/rooms/room.js";
import { STAIR_RUN } from "../../domain/rooms/roomPlacement.js";
import { addBox, mat } from "../core/theme.js";
import { drawPersonDoor } from "./personDoor.js";
import { dressProp } from "./propModels.js";
import { plate } from "./blockKit.js";

// Entrada de pessoas, dentro do bloco da parede: porta na parede de fora (vista também de fora),
// divisórias nas pontas, catracas na linha da parede de dentro e faixa de pedestres saindo para o
// hangar. Com andar de cima no bloco, a escada sobe da porta até o corredor de cima (3,5 m); a laje e
// o teto são do bloco (buildAnnex.js).
// Coordenadas locais iguais às das salas: a parede do hangar em z = 0 e a entrada para +z.

const WALL_H = ROOM.storey - 0.2;
const T = 0.12;
const STAIR_W = ROOM.stairWidth;

// 2 catracas numa entrada de 3 m, até 4 nas largas.
export const turnstileCount = (length) => Math.min(4, Math.max(2, Math.floor(length / 2)));

export function buildEntrance(room, bounds, { rooms = [] } = {}) {
  const g = new THREE.Group();
  const back = room.wall === "back";
  g.position.set(room.x, 0, back ? bounds.minZ : bounds.maxZ);
  if (!back) g.rotation.y = Math.PI;
  const L = room.length,
    D = room.depth;
  const m = {
    wall: mat("#eef0f3", { roughness: 0.85 }),
    slab: mat("#d9dde3", { roughness: 0.8 }),
    steel: mat("#59616d", { roughness: 0.45, metalness: 0.5 }),
    rail: mat("#8a929e", { roughness: 0.4, metalness: 0.5 }),
    arm: mat("#c9ced6", { roughness: 0.35, metalness: 0.6 }),
    white: mat("#ffffff", { roughness: 0.9 }),
  };
  const stair = rooms.some((o) => o.id !== room.id && o.wall === room.wall && o.floor === 1);
  const free0 = stair ? -L / 2 + STAIR_W : -L / 2; // a escada ocupa o lado de menor x
  // porta por dentro e por fora da parede (a parede do hangar tem 0,4 m e fica em z −0,4…0), no
  // meio da faixa livre (fora da escada)
  const doorX = (free0 + L / 2) / 2;
  drawPersonDoor(g, doorX, 0.06, 1, "door-inside");
  drawPersonDoor(g, doorX, -0.45, -1, "door-outside");
  // divisórias nas pontas e a verga sobre o vão das catracas (na linha da parede de dentro)
  [-1, 1].forEach((s) => addBox(g, T, WALL_H, D, s * (L / 2 - T / 2), WALL_H / 2, D / 2, m.wall, { radius: 0.02 }));
  addBox(g, L, ROOM.storey - 2.5, T, 0, 2.5 + (ROOM.storey - 2.5) / 2, D - T / 2, m.wall, { radius: 0.02 });
  plate(g, room.name, 0, 2.95, D + 0.06, Math.min(2.4, L - 0.4));
  // catracas: poste com três braços, espalhadas na largura livre, perto da ponta de dentro
  const n = turnstileCount(L);
  for (let i = 0; i < n; i++) {
    const t = new THREE.Group();
    t.name = "turnstile";
    const x = free0 + ((L / 2 - free0) * (i + 0.5)) / n;
    // desenho em código no subgrupo "codigo" (no pé do poste), trocado pela catraca do Blender
    const code = new THREE.Group();
    code.name = "codigo";
    code.position.set(x, 0, D - 0.5);
    t.add(code);
    addBox(code, 0.22, 1, 0.22, 0, 0.5, 0, m.steel, { radius: 0.04 });
    // três braços girando em volta do poste (o pivô é o próprio poste)
    for (let k = 0; k < 3; k++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.95, 0);
      pivot.rotation.y = (k * Math.PI * 2) / 3;
      addBox(pivot, 0.5, 0.04, 0.04, 0.25, 0, 0, m.arm, { radius: 0.01, cast: false });
      code.add(pivot);
    }
    g.add(t);
    dressProp(t, "catraca");
  }
  // faixa de pedestres saindo da catraca para o hangar
  for (let i = 0; i < 4; i++) addBox(g, L - 0.6, 0.02, 0.34, 0, 0.012, D + 0.4 + i * 0.7, m.white, { radius: 0.01, cast: false });

  if (stair) {
    const s = new THREE.Group();
    s.name = "stair";
    const steps = 14,
      cx = -L / 2 + STAIR_W / 2;
    for (let i = 0; i < steps; i++) addBox(s, STAIR_W - 0.1, 0.05, STAIR_RUN / steps + 0.02, cx, ((i + 1) * ROOM.storey) / steps, ((i + 0.5) * STAIR_RUN) / steps, m.steel, { radius: 0.01, cast: false });
    const len = Math.hypot(STAIR_RUN, ROOM.storey);
    const rail = addBox(s, 0.05, 0.05, len, cx + STAIR_W / 2 - 0.05, ROOM.storey / 2 + 0.95, STAIR_RUN / 2, m.rail, { radius: 0.02, cast: false });
    rail.rotation.x = -Math.atan2(ROOM.storey, STAIR_RUN);
    g.add(s);
  }
  Object.assign(g.userData, { id: room.id, kind: "room", wall: room.wall, halfX: L / 2, halfZ: D / 2, columns: 0, stair });
  return g;
}
