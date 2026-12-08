// Retângulos do chão do hangar ({ minX, maxX, minZ, maxZ }) das peças presas à parede comprida.
export const overlap = (a, b) => a.minX < b.maxX - 1e-9 && b.minX < a.maxX - 1e-9 && a.minZ < b.maxZ - 1e-9 && b.minZ < a.maxZ - 1e-9;

export function roomRect(room, b) {
  const [minX, maxX] = [room.x - room.length / 2, room.x + room.length / 2];
  return room.wall === "back" ? { minX, maxX, minZ: b.minZ, maxZ: b.minZ + room.depth } : { minX, maxX, minZ: b.maxZ - room.depth, maxZ: b.maxZ };
}
