import * as THREE from "three";
import { ROOM } from "../../domain/rooms/room.js";
import { BALCONY, corridorBand } from "../../domain/rooms/corridor.js";
import { addBox, mat } from "../core/theme.js";

// Passarela do andar de cima (calculada em domain/rooms/corridor.js): laje de 1,2 m a 3,5 m, com
// guarda-corpo do lado do hangar e colunas até o chão. Coordenadas do mundo do hangar.
export function buildCorridor(corridor, columns, bounds) {
  const g = new THREE.Group();
  g.name = "corridor";
  const slabMat = mat("#d9dde3", { roughness: 0.8 });
  const steel = mat("#59616d", { roughness: 0.45, metalness: 0.5 });
  const rail = mat("#8a929e", { roughness: 0.4, metalness: 0.5 });
  const Y = ROOM.storey;
  const band = corridorBand(corridor, bounds);
  const w = corridor.maxX - corridor.minX,
    cx = (corridor.minX + corridor.maxX) / 2,
    cz = (band.minZ + band.maxZ) / 2;
  const slab = addBox(g, w, 0.15, BALCONY, cx, Y - 0.075, cz, slabMat, { radius: 0.02 });
  slab.name = "corridor-slab";
  // guarda-corpo na borda de dentro (a que olha para o meio do hangar)
  const edge = corridor.wall === "back" ? band.maxZ - 0.03 : band.minZ + 0.03;
  addBox(g, w, 0.05, 0.05, cx, Y + 1.05, edge, rail, { radius: 0.02 });
  const posts = Math.max(2, Math.ceil(w / 1.2));
  for (let i = 0; i <= posts; i++) addBox(g, 0.05, 1.05, 0.05, corridor.minX + (w * i) / posts, Y + 0.525, edge, rail, { radius: 0.01, cast: false });
  for (const { rect } of columns) {
    const c = addBox(g, rect.maxX - rect.minX, Y - 0.15, rect.maxZ - rect.minZ, (rect.minX + rect.maxX) / 2, (Y - 0.15) / 2, (rect.minZ + rect.maxZ) / 2, steel, { radius: 0.02 });
    c.name = "corridor-column";
  }
  return g;
}
