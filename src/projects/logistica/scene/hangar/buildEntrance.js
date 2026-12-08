import * as THREE from "three";
import { ROOM } from "../../domain/rooms/room.js";
import { STAIR_RUN } from "../../domain/rooms/roomPlacement.js";
import { upperCorridors } from "../../domain/rooms/corridor.js";
import { addBox, mat } from "../core/theme.js";
import { drawPersonDoor } from "./personDoor.js";

// Entrada de pessoas: porta na parede do hangar (vista também de fora), corredor entre duas paredes
// baixas, linha de catracas na ponta de dentro e faixa de pedestres saindo dela. Com sala de cima
// na mesma parede, a escada sobe da porta até a ponta de dentro (3,5 m) e o corredor ganha teto.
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
  [-1, 1].forEach((s) => addBox(g, T, WALL_H, D, s * (L / 2 - T / 2), WALL_H / 2, D / 2, m.wall, { radius: 0.02 }));
  // catracas: poste com três braços, espalhadas na largura livre, perto da ponta de dentro
  const n = turnstileCount(L);
  for (let i = 0; i < n; i++) {
    const t = new THREE.Group();
    t.name = "turnstile";
    const x = free0 + ((L / 2 - free0) * (i + 0.5)) / n;
    addBox(t, 0.22, 1, 0.22, x, 0.5, D - 0.4, m.steel, { radius: 0.04 });
    // três braços girando em volta do poste (o pivô é o próprio poste)
    for (let k = 0; k < 3; k++) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.95, D - 0.4);
      pivot.rotation.y = (k * Math.PI * 2) / 3;
      addBox(pivot, 0.5, 0.04, 0.04, 0.25, 0, 0, m.arm, { radius: 0.01, cast: false });
      t.add(pivot);
    }
    g.add(t);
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
    // teto (piso do andar de cima) sobre o corredor, deixando o vão da escada; vai até a passarela
    // quando ela é mais funda que a entrada (a escada chega nela pelo teto)
    const corridor = upperCorridors(rooms.some((o) => o.id === room.id) ? rooms : [room, ...rooms], bounds).find((c) => c.wall === room.wall);
    const reach = Math.max(D, corridor?.depth ?? D);
    const ceiling = addBox(g, L - STAIR_W, 0.2, reach, (free0 + L / 2) / 2, ROOM.storey - 0.1, reach / 2, m.slab, { radius: 0.02 });
    ceiling.name = "entrance-ceiling";
    if (reach > D) addBox(g, STAIR_W, 0.2, reach - D, -L / 2 + STAIR_W / 2, ROOM.storey - 0.1, (D + reach) / 2, m.slab, { radius: 0.02 }); // patamar no topo da escada
  }
  Object.assign(g.userData, { id: room.id, kind: "room", wall: room.wall, halfX: L / 2, halfZ: D / 2, columns: 0, stair });
  return g;
}
