import * as THREE from "three";
import { buildRoom } from "./buildRoom.js";
import { buildCorridor } from "./buildCorridor.js";
import { corridorColumns, upperCorridors } from "../../domain/rooms/corridor.js";
import { disposeTree } from "../core/theme.js";
import { isEntrance } from "../../domain/rooms/entrances.js";

// Salas e entradas na cena, iguais a layout.rooms, mais as passarelas do andar de cima. Cada peça é
// refeita só quando ela (ou o que muda o desenho dela: tamanho do hangar e as outras peças da mesma
// parede, que decidem escada, varanda, passarela e colunas) muda.
// sync(rooms, { bounds, skip }): skip = id da sala sendo arrastada (fica com o mouse/dedo).
// A fachada (porta, janelas e placa) fica sempre à vista: vista da nave do hangar ela está de frente.
// O que mais muda o desenho: entrada → se há sala de cima na parede (escada) e a profundidade da
// passarela (até onde vai o teto); sala de cima → salas
// do térreo da parede (escada e colunas) e a passarela dela; sala do térreo → nada.
function context(room, rooms, bounds) {
  const wall = rooms.filter((o) => o.id !== room.id && o.wall === room.wall);
  if (isEntrance(room)) return [wall.some((o) => o.floor === 1), upperCorridors(rooms, bounds).find((c) => c.wall === room.wall)?.depth ?? 0];
  if (room.floor !== 1) return 0;
  return [wall.filter((o) => o.floor === 0), upperCorridors(rooms, bounds).find((c) => c.wall === room.wall) ?? null];
}
const keyOf = (room, rooms, bounds) => JSON.stringify([room, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, context(room, rooms, bounds)]);

// coluna pertence à passarela da parede de que está mais perto
const sameWall = (col, c, b) => (col.rect.minZ < (b.minZ + b.maxZ) / 2) === (c.wall === "back");

export function createRoomLayer(stage) {
  const { scene, roomMeshes } = stage;
  let corridors = null; // grupo das passarelas (refeito quando elas mudam)
  const dropCorridors = () => {
    if (!corridors) return;
    scene.remove(corridors);
    disposeTree(corridors);
    corridors = null;
  };
  const remove = (id) => {
    const g = roomMeshes.get(id);
    scene.remove(g);
    disposeTree(g);
    roomMeshes.delete(id);
  };
  return {
    sync(rooms = [], { bounds, skip = null } = {}) {
      const ids = new Set(rooms.map((r) => r.id));
      [...roomMeshes.keys()].filter((id) => !ids.has(id)).forEach(remove);
      for (const room of rooms) {
        if (room.id === skip && roomMeshes.has(room.id)) continue;
        const key = keyOf(room, rooms, bounds);
        if (roomMeshes.get(room.id)?.userData.key === key) continue;
        if (roomMeshes.has(room.id)) remove(room.id);
        const g = buildRoom(room, bounds, { rooms });
        g.userData.key = key;
        roomMeshes.set(room.id, g);
        scene.add(g);
      }
      // passarelas: sem a peça arrastada (ela volta a valer quando é solta)
      const still = rooms.filter((r) => r.id !== skip);
      const list = upperCorridors(still, bounds);
      const cols = corridorColumns(still, bounds);
      const key = JSON.stringify([list, cols]);
      if (corridors?.userData.key === key) return;
      dropCorridors();
      if (!list.length) return;
      corridors = new THREE.Group();
      corridors.userData.key = key;
      for (const c of list) corridors.add(buildCorridor(c, cols.filter((o) => list.length === 1 || sameWall(o, c, bounds)), bounds));
      scene.add(corridors);
    },
    dispose() {
      [...roomMeshes.keys()].forEach(remove);
      dropCorridors();
    },
  };
}
