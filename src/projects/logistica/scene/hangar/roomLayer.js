import { buildRoom } from "./buildRoom.js";
import { buildAnnex } from "./buildAnnex.js";
import { upperCorridors } from "../../domain/rooms/corridor.js";
import { wallBlocks } from "../../domain/rooms/block.js";
import { disposeTree } from "../core/theme.js";
import { isEntrance } from "../../domain/rooms/entrances.js";

// Salas e entradas na cena, iguais a layout.rooms, mais o resto do bloco de cada parede (buildAnnex).
// Cada peça é refeita só quando ela (ou o que muda o desenho dela) muda.
// sync(rooms, { bounds, skip }): skip = id da sala sendo arrastada (fica com o mouse/dedo).
// A fachada (porta, janelas e placa) fica sempre à vista: vista da nave do hangar ela está de frente.
// O que mais muda o desenho de uma peça: entrada → se o bloco tem andar de cima (escada); sala de cima
// com escada própria → as salas do térreo da parede (lado da escada); o resto → nada.
function context(room, rooms) {
  const wall = rooms.filter((o) => o.id !== room.id && o.wall === room.wall);
  if (isEntrance(room)) return wall.some((o) => o.floor === 1);
  if (room.floor === 1 && room.ownStair !== false) return wall.filter((o) => o.floor === 0);
  return 0;
}
const keyOf = (room, rooms, bounds) => JSON.stringify([room, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, context(room, rooms)]);

export function createRoomLayer(stage) {
  const { scene, roomMeshes } = stage;
  const annexes = new Map(); // parede → { group, key }: o resto do bloco (refeito quando ele muda)
  const dropAnnex = (wall) => {
    const a = annexes.get(wall);
    if (!a) return;
    scene.remove(a.group);
    disposeTree(a.group);
    annexes.delete(wall);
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
      // bloco de cada parede: sem a peça arrastada (ela volta a contar quando é solta)
      const still = rooms.filter((r) => r.id !== skip);
      const blocks = wallBlocks(still, bounds);
      for (const wall of ["back", "front"]) {
        const blk = blocks.find((k) => k.wall === wall);
        if (!blk) {
          dropAnnex(wall);
          continue;
        }
        const on = still.filter((r) => r.wall === wall).map((r) => [r.x, r.length, r.floor, r.type === "entrada", r.separate === true]);
        const key = JSON.stringify([blk, on, upperCorridors(still).filter((c) => c.wall === wall), bounds.minZ, bounds.maxZ]);
        if (annexes.get(wall)?.key === key) continue;
        dropAnnex(wall);
        const group = buildAnnex(blk, still, bounds);
        annexes.set(wall, { group, key });
        scene.add(group);
      }
    },
    dispose() {
      [...roomMeshes.keys()].forEach(remove);
      ["back", "front"].forEach(dropAnnex);
    },
  };
}
