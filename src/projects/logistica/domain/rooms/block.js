// Bloco da parede: as salas e entradas de uma parede comprida formam um bloco dentro da parede, da
// primeira à última peça, com uma só profundidade (a de todas as peças da parede). Dois andares se a
// parede tem sala de cima.
import { isEntrance } from "./entrances.js";
import { overlap } from "./rect.js";

export const BLOCK = { minDepth: 4, entranceMinDepth: 5, maxDepth: 8, corridor: 1.5, defaultDepth: 6 };
const snap = (v) => Math.round(v / 0.5) * 0.5;

// Profundidade do bloco da parede (a maior das peças; sem `exceptId`), ou null sem peça.
export function wallDepth(rooms = [], wall, exceptId = null) {
  const ds = rooms.filter((r) => r.wall === wall && r.id !== exceptId).map((r) => r.depth);
  return ds.length ? Math.max(...ds) : null;
}

// A peça com a profundidade do bloco da parede dela (peça nova ou que mudou de parede); entrada
// pede pelo menos 5 m (a escada), e o bloco inteiro aprofunda junto (fitWalls).
export function placeOnWall(room, rooms = []) {
  let d = wallDepth(rooms, room.wall, room.id) ?? room.depth;
  if (isEntrance(room)) d = Math.min(BLOCK.maxDepth, Math.max(d, BLOCK.entranceMinDepth));
  return d === room.depth ? room : { ...room, depth: d };
}

// Depois de mudar o lugar de uma peça: cada parede com uma só profundidade, dentro dos limites
// (5 m com entrada). Peças de parede que já estava certa saem iguais (mesmo objeto).
export function fitWalls(rooms = []) {
  const want = {};
  for (const wall of ["back", "front"]) {
    const d = wallDepth(rooms, wall);
    if (d === null) continue;
    const [lo, hi] = depthRange(rooms, wall);
    want[wall] = Math.min(hi, Math.max(lo, d));
  }
  return rooms.map((r) => (want[r.wall] === undefined || want[r.wall] === r.depth ? r : { ...r, depth: want[r.wall] }));
}

// Cada peça com a profundidade do bloco da sua parede (layout salvo antes do bloco).
export function unifyDepths(rooms = []) {
  return rooms.map((r) => {
    const d = wallDepth(rooms, r.wall);
    return d === r.depth ? r : { ...r, depth: d };
  });
}

const blockRect = (wall, minX, maxX, depth, b) => (wall === "back" ? { minX, maxX, minZ: b.minZ, maxZ: b.minZ + depth } : { minX, maxX, minZ: b.maxZ - depth, maxZ: b.maxZ });

// Um bloco por parede com peças: { wall, minX, maxX, depth, storeys, rect }.
export function wallBlocks(rooms = [], b) {
  const out = [];
  for (const wall of ["back", "front"]) {
    const on = rooms.filter((r) => r.wall === wall);
    if (!on.length) continue;
    const minX = Math.min(...on.map((r) => r.x - r.length / 2));
    const maxX = Math.max(...on.map((r) => r.x + r.length / 2));
    const depth = wallDepth(rooms, wall);
    out.push({ wall, minX, maxX, depth, storeys: on.some((r) => r.floor === 1) ? 2 : 1, rect: blockRect(wall, minX, maxX, depth, b) });
  }
  return out;
}

// Faixas de chão que o bloco passa a cobrir quando muda de `before` para `after` (mesma parede).
export function blockGrowth(before, after) {
  if (!after) return [];
  if (!before) return [after.rect];
  const r = after.rect,
    o = before.rect;
  const out = [];
  if (r.minX < o.minX - 1e-9) out.push({ ...r, maxX: o.minX });
  if (r.maxX > o.maxX + 1e-9) out.push({ ...r, minX: o.maxX });
  const deeper = after.depth > before.depth + 1e-9;
  if (deeper) out.push(after.wall === "back" ? { ...r, minZ: o.maxZ } : { ...r, maxZ: o.minZ });
  return out;
}

// Limites da profundidade do bloco da parede (com entrada: a escada precisa de 5 m).
export const depthRange = (rooms, wall) => [rooms.some((r) => r.wall === wall && isEntrance(r)) ? BLOCK.entranceMinDepth : BLOCK.minDepth, BLOCK.maxDepth];

// Muda a profundidade do bloco inteiro; recusa (sem mudar nada) se o chão novo cobre algum item.
// `blocked(rect)` diz se um retângulo de chão está ocupado (móvel, estação, faixa livre).
export function setWallDepthWith(layout, wall, depth, b, blocked) {
  const rooms = layout.rooms || [];
  const [lo, hi] = depthRange(rooms, wall);
  const d = Math.min(hi, Math.max(lo, snap(Number(depth))));
  const next = rooms.map((r) => (r.wall === wall ? { ...r, depth: d } : r));
  const before = wallBlocks(rooms, b).find((k) => k.wall === wall);
  const after = wallBlocks(next, b).find((k) => k.wall === wall);
  if (after && d > b.depth / 2 - 1) return { error: "Não cabe aqui" };
  if (blockGrowth(before, after).some((g) => blocked(g))) return { error: "Não cabe aqui" };
  return { layout: { ...layout, rooms: next } };
}

export { overlap };
