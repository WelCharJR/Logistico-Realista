import { buildRoom } from "./buildRoom.js";
import { disposeTree } from "../core/theme.js";
import { wallCutaway } from "../../domain/hangar/hallSize.js";

// Salas na cena, iguais a layout.rooms. Cada sala é refeita só quando ela (ou o que muda o desenho
// dela: tamanho do hangar e as salas do térreo da mesma parede, que decidem escada e colunas) muda.
// sync(rooms, { bounds, skip }): skip = id da sala sendo arrastada (fica com o mouse/dedo).
// setCut(dx, dz): esconde a fachada que fica entre a câmera e o interior da sala.
const keyOf = (room, rooms, bounds) =>
  JSON.stringify([room, bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, room.floor === 1 ? rooms.filter((o) => o.floor === 0 && o.wall === room.wall) : 0]);

export function createRoomLayer(stage) {
  const { scene, roomMeshes } = stage;
  const remove = (id) => {
    const g = roomMeshes.get(id);
    scene.remove(g);
    disposeTree(g);
    roomMeshes.delete(id);
  };
  let lastDir = null;
  const cut = (g, dx, dz) => (g.userData.cut.visible = wallCutaway(g.userData.wall === "back" ? "front" : "back", dx, dz) > 0.5);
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
        if (lastDir) cut(g, ...lastDir);
      }
    },
    setCut(dx, dz) {
      lastDir = [dx, dz];
      roomMeshes.forEach((g) => cut(g, dx, dz));
    },
    dispose() {
      [...roomMeshes.keys()].forEach(remove);
    },
  };
}
